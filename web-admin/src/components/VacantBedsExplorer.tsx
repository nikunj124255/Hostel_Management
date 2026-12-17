import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Bed, Building, BuildingMap, FloorMap, RoomMap } from '../types';
import {
  ArrowLeft,
  BedDouble,
  Building2,
  ChevronRight,
  DoorOpen,
  Layers,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';

interface VacantBedsExplorerProps {
  onBackToDashboard: () => void;
  onRefreshDashboard?: () => void;
  onNavigateToAllocation: (buildingId: string) => void;
}

const getBuildingGenderType = (b: Building): 'BOYS' | 'GIRLS' | 'OTHER' => {
  const combined = `${b.code || ''} ${b.name || ''}`.toUpperCase();
  if (combined.includes('BOYS') || combined.startsWith('B0') || combined.includes('BLK-')) return 'BOYS';
  if (combined.includes('GIRLS') || combined.startsWith('G0')) return 'GIRLS';
  return 'OTHER';
};

const getBedColors = (status: Bed['status']) => {
  switch (status) {
    case 'AVAILABLE':
      return {
        bg: '#ecfdf5',
        border: '#10b981',
        text: '#047857',
        badge: '#10b981',
        label: 'Vacant',
      };
    case 'OCCUPIED':
      return {
        bg: '#fef2f2',
        border: '#f87171',
        text: '#b91c1c',
        badge: '#ef4444',
        label: 'Occupied',
      };
    case 'MAINTENANCE':
      return {
        bg: '#fffbeb',
        border: '#fbbf24',
        text: '#b45309',
        badge: '#f59e0b',
        label: 'Maintenance',
      };
    default:
      return {
        bg: '#f3f4f6',
        border: '#9ca3af',
        text: '#4b5563',
        badge: '#6b7280',
        label: 'Inactive',
      };
  }
};

export const VacantBedsExplorer: React.FC<VacantBedsExplorerProps> = ({
  onBackToDashboard,
  onRefreshDashboard,
  onNavigateToAllocation,
}) => {
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [loadingBuildings, setLoadingBuildings] = useState(true);
  const [buildingsError, setBuildingsError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<'ALL' | 'BOYS' | 'GIRLS'>('ALL');
  const [vacancySort, setVacancySort] = useState<'DEFAULT' | 'MAX_VACANCY' | 'MIN_VACANCY'>('DEFAULT');
  const [minVacantInput, setMinVacantInput] = useState('');
  const [maxVacantInput, setMaxVacantInput] = useState('');
  const [consecutiveCount, setConsecutiveCount] = useState<number>(0);
  const [consecutiveMode, setConsecutiveMode] = useState<'ANY_VACANT' | 'FULL_ROOM'>('ANY_VACANT');
  const [buildingMapsCache, setBuildingMapsCache] = useState<Record<string, BuildingMap>>({});
  const [loadingSequences, setLoadingSequences] = useState(false);

  const [selectedBuilding, setSelectedBuilding] = useState<Building | null>(null);
  const [buildingMap, setBuildingMap] = useState<BuildingMap | null>(null);
  const [loadingMap, setLoadingMap] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const [selectedFloor, setSelectedFloor] = useState<FloorMap | null>(null);
  const [selectedBedModal, setSelectedBedModal] = useState<{
    bed: Bed;
    room: RoomMap;
    floor: FloorMap;
  } | null>(null);

  const fetchBuildings = async () => {
    setLoadingBuildings(true);
    setBuildingsError(null);
    try {
      const res = await api.get<Building[]>('/infrastructure/buildings');
      const list = (res.data || []).filter((b) => b.isActive !== false);
      setBuildings(list);
      if (selectedBuilding) {
        const updated = list.find((b) => b.id === selectedBuilding.id) || null;
        setSelectedBuilding(updated);
      }
    } catch (err: any) {
      setBuildingsError(err?.response?.data?.message || 'Failed to load buildings from database.');
    } finally {
      setLoadingBuildings(false);
    }
  };

  const fetchBuildingMap = async (buildingId: string, preserveFloorNumber?: number) => {
    setLoadingMap(true);
    setMapError(null);
    try {
      const res = await api.get<BuildingMap>(`/infrastructure/buildings/${buildingId}/map`);
      setBuildingMap(res.data);
      setBuildingMapsCache((prev) => ({ ...prev, [buildingId]: res.data }));
      if (preserveFloorNumber !== undefined) {
        const matchedFloor = res.data.floors.find((f) => f.floorNumber === preserveFloorNumber) || null;
        setSelectedFloor(matchedFloor);
      }
    } catch (err: any) {
      setMapError(err?.response?.data?.message || 'Failed to load building floor & room layout.');
      setBuildingMap(null);
    } finally {
      setLoadingMap(false);
    }
  };

  useEffect(() => {
    fetchBuildings();
  }, []);

  const handleSelectBuilding = (b: Building) => {
    setSelectedBuilding(b);
    setSelectedFloor(null);
    setSelectedBedModal(null);
    fetchBuildingMap(b.id);
  };

  const handleRefreshAll = async () => {
    setBuildingMapsCache({});
    await fetchBuildings();
    if (selectedBuilding) {
      await fetchBuildingMap(selectedBuilding.id, selectedFloor?.floorNumber);
    }
    onRefreshDashboard?.();
  };

  useEffect(() => {
    if (consecutiveCount < 2 || buildings.length === 0) return;
    const missingIds = buildings
      .filter((b) => b.code !== 'MAIN-OFFICE' && !buildingMapsCache[b.id])
      .map((b) => b.id);
    if (missingIds.length === 0) return;

    let cancelled = false;
    const loadMissingMaps = async () => {
      setLoadingSequences(true);
      try {
        const results = await Promise.all(
          missingIds.map((id) =>
            api
              .get<BuildingMap>(`/infrastructure/buildings/${id}/map`)
              .then((res) => ({ id, map: res.data }))
              .catch(() => null)
          )
        );
        if (!cancelled) {
          setBuildingMapsCache((prev) => {
            const next = { ...prev };
            for (const item of results) {
              if (item) next[item.id] = item.map;
            }
            return next;
          });
        }
      } finally {
        if (!cancelled) setLoadingSequences(false);
      }
    };
    loadMissingMaps();
    return () => {
      cancelled = true;
    };
  }, [consecutiveCount, buildings]);

  const findConsecutiveSequences = (map: BuildingMap | undefined, needed: number, fullRoomOnly: boolean) => {
    if (!map || needed < 2) return [];
    const sequences: Array<{
      floorNumber: number;
      floorName: string;
      roomNumbers: string[];
      rangeLabel: string;
    }> = [];

    for (const floor of map.floors || []) {
      const parsed = (floor.rooms || [])
        .map((r) => {
          const digits = (r.roomNumber || '').replace(/\D/g, '');
          const num = digits ? parseInt(digits, 10) : NaN;
          const total = (r.beds || []).length;
          const vacant = (r.beds || []).filter((bd) => bd.status === 'AVAILABLE').length;
          const eligible = fullRoomOnly ? total > 0 && vacant === total : vacant > 0;
          return { room: r, num, eligible };
        })
        .filter((x) => !Number.isNaN(x.num))
        .sort((a, b) => a.num - b.num);

      let run: typeof parsed = [];
      for (const item of parsed) {
        if (!item.eligible) {
          if (run.length >= needed) {
            sequences.push({
              floorNumber: floor.floorNumber,
              floorName: floor.floorName || `Floor ${floor.floorNumber}`,
              roomNumbers: run.map((x) => x.room.roomNumber),
              rangeLabel: `${run[0].room.roomNumber}–${run[run.length - 1].room.roomNumber}`,
            });
          }
          run = [];
          continue;
        }
        if (run.length === 0 || item.num === run[run.length - 1].num + 1) {
          run.push(item);
        } else {
          if (run.length >= needed) {
            sequences.push({
              floorNumber: floor.floorNumber,
              floorName: floor.floorName || `Floor ${floor.floorNumber}`,
              roomNumbers: run.map((x) => x.room.roomNumber),
              rangeLabel: `${run[0].room.roomNumber}–${run[run.length - 1].room.roomNumber}`,
            });
          }
          run = [item];
        }
      }
      if (run.length >= needed) {
        sequences.push({
          floorNumber: floor.floorNumber,
          floorName: floor.floorName || `Floor ${floor.floorNumber}`,
          roomNumbers: run.map((x) => x.room.roomNumber),
          rangeLabel: `${run[0].room.roomNumber}–${run[run.length - 1].room.roomNumber}`,
        });
      }
    }
    return sequences;
  };

  const handleBack = () => {
    if (selectedBedModal) {
      setSelectedBedModal(null);
      return;
    }
    if (selectedFloor) {
      setSelectedFloor(null);
      return;
    }
    if (selectedBuilding) {
      setSelectedBuilding(null);
      setBuildingMap(null);
      return;
    }
    onBackToDashboard();
  };

  const buildingSequences = useMemo(() => {
    const map: Record<string, ReturnType<typeof findConsecutiveSequences>> = {};
    if (consecutiveCount < 2) return map;
    for (const b of buildings) {
      map[b.id] = findConsecutiveSequences(
        buildingMapsCache[b.id],
        consecutiveCount,
        consecutiveMode === 'FULL_ROOM'
      );
    }
    return map;
  }, [buildings, buildingMapsCache, consecutiveCount, consecutiveMode]);

  const filteredBuildings = useMemo(() => {
    const minV = minVacantInput.trim() !== '' ? parseInt(minVacantInput, 10) : null;
    const maxV = maxVacantInput.trim() !== '' ? parseInt(maxVacantInput, 10) : null;

    const list = buildings.filter((b) => {
      const g = getBuildingGenderType(b);
      if (genderFilter === 'BOYS' && g !== 'BOYS') return false;
      if (genderFilter === 'GIRLS' && g !== 'GIRLS') return false;
      if (minV !== null && !Number.isNaN(minV) && b.availableBeds < minV) return false;
      if (maxV !== null && !Number.isNaN(maxV) && b.availableBeds > maxV) return false;
      if (consecutiveCount >= 2 && buildingMapsCache[b.id]) {
        if ((buildingSequences[b.id] || []).length === 0) return false;
      }
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q);
    });

    if (vacancySort === 'MAX_VACANCY') {
      return [...list].sort((a, b) => (b.availableBeds || 0) - (a.availableBeds || 0));
    }
    if (vacancySort === 'MIN_VACANCY') {
      return [...list].sort((a, b) => {
        const av = a.availableBeds > 0 ? a.availableBeds : Number.MAX_SAFE_INTEGER;
        const bv = b.availableBeds > 0 ? b.availableBeds : Number.MAX_SAFE_INTEGER;
        return av - bv;
      });
    }
    return list;
  }, [
    buildings,
    genderFilter,
    searchQuery,
    vacancySort,
    minVacantInput,
    maxVacantInput,
    consecutiveCount,
    buildingMapsCache,
    buildingSequences,
  ]);

  const totalVacantAcrossBuildings = useMemo(
    () => buildings.reduce((sum, b) => sum + (b.availableBeds || 0), 0),
    [buildings]
  );

  const getFloorStats = (floor: FloorMap) => {
    const rooms = floor.rooms || [];
    let totalBeds = 0;
    let occupiedBeds = 0;
    let vacantBeds = 0;
    for (const r of rooms) {
      for (const bed of r.beds || []) {
        totalBeds++;
        if (bed.status === 'OCCUPIED') occupiedBeds++;
        if (bed.status === 'AVAILABLE') vacantBeds++;
      }
    }
    return {
      totalRooms: rooms.length,
      totalBeds,
      occupiedBeds,
      vacantBeds,
    };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Top Explorer Header + Breadcrumbs + Back + Refresh */}
      <div
        className="glass-panel"
        style={{
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          background: '#ffffff',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleBack}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              background: '#f8fafc',
              color: '#1e293b',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={15} /> Back
          </button>

          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#111827', margin: 0 }}>
              Vacant Beds Explorer
            </h2>
            {/* Breadcrumbs: Dashboard > Vacant Beds > Building > Floor */}
            <nav
              aria-label="Breadcrumb"
              style={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '4px',
                fontSize: '0.78rem',
                color: '#64748b',
                marginTop: '3px',
              }}
            >
              <button
                type="button"
                onClick={onBackToDashboard}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: '#1d4ed8',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontSize: '0.78rem',
                }}
              >
                Dashboard
              </button>
              <ChevronRight size={13} />
              <button
                type="button"
                onClick={() => {
                  setSelectedBuilding(null);
                  setBuildingMap(null);
                  setSelectedFloor(null);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: selectedBuilding ? '#1d4ed8' : '#111827',
                  fontWeight: selectedBuilding ? 600 : 700,
                  cursor: 'pointer',
                  fontSize: '0.78rem',
                }}
              >
                Vacant Beds
              </button>

              {selectedBuilding && (
                <>
                  <ChevronRight size={13} />
                  <button
                    type="button"
                    onClick={() => setSelectedFloor(null)}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: selectedFloor ? '#1d4ed8' : '#111827',
                      fontWeight: selectedFloor ? 600 : 700,
                      cursor: 'pointer',
                      fontSize: '0.78rem',
                    }}
                  >
                    {selectedBuilding.name}
                  </button>
                </>
              )}

              {selectedFloor && (
                <>
                  <ChevronRight size={13} />
                  <span style={{ color: '#111827', fontWeight: 700 }}>
                    {selectedFloor.floorName || `Floor ${selectedFloor.floorNumber}`}
                  </span>
                </>
              )}
            </nav>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span
            style={{
              padding: '6px 12px',
              borderRadius: '9999px',
              background: '#ecfdf5',
              border: '1px solid #a7f3d0',
              color: '#047857',
              fontSize: '0.8rem',
              fontWeight: 700,
            }}
          >
            Total Vacant Beds: {totalVacantAcrossBuildings}
          </span>
          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={loadingBuildings || loadingMap}
            className="btn btn-secondary"
            style={{ padding: '8px 14px', fontSize: '0.82rem' }}
          >
            <RefreshCw size={14} className={loadingBuildings || loadingMap ? 'animate-spin' : ''} />
            Refresh Live Data
          </button>
        </div>
      </div>

      {/* STEP 1: ALL BUILDINGS */}
      {!selectedBuilding && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Search, Category, Max/Min Vacancy & Custom Consecutive Rooms Filter */}
          <div
            className="glass-panel"
            style={{
              padding: '14px 18px',
              background: '#ffffff',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '8px 12px',
                  flex: '1 1 240px',
                  maxWidth: '340px',
                }}
              >
                <Search size={16} color="#64748b" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search building name or code..."
                  style={{
                    border: 'none',
                    outline: 'none',
                    background: 'transparent',
                    width: '100%',
                    fontSize: '0.85rem',
                    color: '#111827',
                  }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: 0 }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {(
                  [
                    { id: 'ALL', label: 'All Buildings' },
                    { id: 'BOYS', label: 'Boys Buildings' },
                    { id: 'GIRLS', label: 'Girls Buildings' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setGenderFilter(tab.id)}
                    style={{
                      padding: '7px 14px',
                      borderRadius: '8px',
                      border: `1px solid ${genderFilter === tab.id ? '#1d4ed8' : '#d1d5db'}`,
                      background: genderFilter === tab.id ? '#1d4ed8' : '#ffffff',
                      color: genderFilter === tab.id ? '#ffffff' : '#374151',
                      fontWeight: 600,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Row 2: Max/Min Vacancy Sort + Min/Max Range + Consecutive Rooms Finder */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', paddingTop: '10px', borderTop: '1px solid #f1f5f9' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#475569' }}>Vacancy Filter:</span>
                {(
                  [
                    { id: 'DEFAULT', label: 'Default' },
                    { id: 'MAX_VACANCY', label: 'Max Vacancy' },
                    { id: 'MIN_VACANCY', label: 'Min Vacancy' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setVacancySort(s.id)}
                    style={{
                      padding: '5px 11px',
                      borderRadius: '7px',
                      border: `1px solid ${vacancySort === s.id ? '#059669' : '#cbd5e1'}`,
                      background: vacancySort === s.id ? '#ecfdf5' : '#ffffff',
                      color: vacancySort === s.id ? '#047857' : '#475569',
                      fontWeight: 700,
                      fontSize: '0.76rem',
                      cursor: 'pointer',
                    }}
                  >
                    {s.label}
                  </button>
                ))}
                <input
                  type="number"
                  min={0}
                  value={minVacantInput}
                  onChange={(e) => setMinVacantInput(e.target.value)}
                  placeholder="Min Vacant"
                  style={{ width: '98px', padding: '5px 9px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '0.76rem' }}
                />
                <input
                  type="number"
                  min={0}
                  value={maxVacantInput}
                  onChange={(e) => setMaxVacantInput(e.target.value)}
                  placeholder="Max Vacant"
                  style={{ width: '98px', padding: '5px 9px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '0.76rem' }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#1e3a8a' }}>
                  Consecutive Rooms (e.g. 101–104):
                </span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={consecutiveCount === 0 ? '' : consecutiveCount}
                  onChange={(e) => setConsecutiveCount(Math.max(0, parseInt(e.target.value || '0', 10) || 0))}
                  placeholder="Rooms (e.g. 4)"
                  style={{ width: '115px', padding: '5px 9px', borderRadius: '7px', border: '1px solid #93c5fd', background: '#eff6ff', color: '#1e3a8a', fontWeight: 700, fontSize: '0.76rem' }}
                />
                {consecutiveCount >= 2 && (
                  <select
                    value={consecutiveMode}
                    onChange={(e) => setConsecutiveMode(e.target.value as 'ANY_VACANT' | 'FULL_ROOM')}
                    style={{ padding: '5px 9px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '0.76rem', fontWeight: 600 }}
                  >
                    <option value="ANY_VACANT">Any Vacant Bed</option>
                    <option value="FULL_ROOM">Fully Vacant Rooms</option>
                  </select>
                )}
                {(searchQuery || genderFilter !== 'ALL' || vacancySort !== 'DEFAULT' || minVacantInput || maxVacantInput || consecutiveCount > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setGenderFilter('ALL');
                      setVacancySort('DEFAULT');
                      setMinVacantInput('');
                      setMaxVacantInput('');
                      setConsecutiveCount(0);
                    }}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '7px',
                      border: '1px solid #fecaca',
                      background: '#fef2f2',
                      color: '#dc2626',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            </div>

            {loadingSequences && (
              <div style={{ fontSize: '0.76rem', color: '#1d4ed8', fontWeight: 600 }}>
                Scanning floors across buildings for {consecutiveCount} consecutive vacant rooms...
              </div>
            )}
          </div>

          {buildingsError && (
            <div style={{ padding: '14px 16px', borderRadius: '10px', background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: '0.86rem', fontWeight: 600 }}>
              {buildingsError}
            </div>
          )}

          {loadingBuildings ? (
            <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: '#64748b', background: '#ffffff' }}>
              Loading buildings and live bed availability...
            </div>
          ) : filteredBuildings.length === 0 ? (
            <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: '#64748b', background: '#ffffff' }}>
              No buildings match your search or filter.
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
                gap: '16px',
              }}
            >
              {filteredBuildings.map((b) => {
                const gender = getBuildingGenderType(b);
                const vacancyPct = b.totalBeds > 0 ? Math.round((b.availableBeds / b.totalBeds) * 100) : 0;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleSelectBuilding(b)}
                    className="glass-panel"
                    style={{
                      padding: 0,
                      overflow: 'hidden',
                      background: '#ffffff',
                      textAlign: 'left',
                      cursor: 'pointer',
                      border: '1px solid #e2e8f0',
                      display: 'flex',
                      flexDirection: 'column',
                      transition: 'transform 0.15s ease, border-color 0.15s ease',
                    }}
                  >
                    <div style={{ position: 'relative', width: '100%', height: '140px', background: '#eff6ff' }}>
                      {b.photoUrl ? (
                        <img
                          src={b.photoUrl}
                          alt={b.name}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1d4ed8' }}>
                          <Building2 size={42} />
                        </div>
                      )}
                      <span
                        style={{
                          position: 'absolute',
                          top: '10px',
                          right: '10px',
                          padding: '4px 10px',
                          borderRadius: '9999px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          background: gender === 'GIRLS' ? '#fdf2f8' : '#eff6ff',
                          color: gender === 'GIRLS' ? '#be185d' : '#1d4ed8',
                          border: `1px solid ${gender === 'GIRLS' ? '#fbcfe8' : '#bfdbfe'}`,
                        }}
                      >
                        {gender === 'GIRLS' ? 'Girls' : gender === 'BOYS' ? 'Boys' : 'Hostel'}
                      </span>
                    </div>

                    <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div>
                          <div style={{ fontSize: '1rem', fontWeight: 800, color: '#111827' }}>{b.name}</div>
                          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#1d4ed8' }}>
                            {b.code} • {b.totalFloors} Floors
                          </div>
                        </div>
                        <span
                          style={{
                            padding: '4px 9px',
                            borderRadius: '9999px',
                            background: b.availableBeds > 0 ? '#ecfdf5' : '#fef2f2',
                            color: b.availableBeds > 0 ? '#047857' : '#dc2626',
                            fontSize: '0.74rem',
                            fontWeight: 800,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {vacancyPct}% Vacant
                        </span>
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(3, 1fr)',
                          gap: '8px',
                          paddingTop: '8px',
                          borderTop: '1px solid #f1f5f9',
                          fontSize: '0.76rem',
                        }}
                      >
                        <div>
                          <div style={{ color: '#64748b' }}>Total Beds</div>
                          <strong style={{ fontSize: '0.92rem', color: '#111827' }}>{b.totalBeds}</strong>
                        </div>
                        <div>
                          <div style={{ color: '#64748b' }}>Occupied</div>
                          <strong style={{ fontSize: '0.92rem', color: '#dc2626' }}>{b.occupiedBeds}</strong>
                        </div>
                        <div>
                          <div style={{ color: '#64748b' }}>Vacant</div>
                          <strong style={{ fontSize: '0.92rem', color: '#059669' }}>{b.availableBeds}</strong>
                        </div>
                      </div>

                      {consecutiveCount >= 2 && (buildingSequences[b.id] || []).length > 0 && (
                        <div style={{ padding: '6px 9px', borderRadius: '8px', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#047857', fontSize: '0.72rem', fontWeight: 700 }}>
                          ✓ Sequence: {(buildingSequences[b.id] || []).slice(0, 2).map((seq) => `${seq.rangeLabel} (${seq.floorName})`).join(' • ')}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* STEP 2 & STEP 3: SELECTED BUILDING + FLOOR-WISE VIEW */}
      {selectedBuilding && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Selected Building Details Card */}
          <div
            className="glass-panel"
            style={{
              padding: '18px 20px',
              background: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              {selectedBuilding.photoUrl ? (
                <img
                  src={selectedBuilding.photoUrl}
                  alt={selectedBuilding.name}
                  style={{ width: '64px', height: '64px', borderRadius: '12px', objectFit: 'cover', border: '1px solid #e2e8f0' }}
                />
              ) : (
                <div style={{ width: '64px', height: '64px', borderRadius: '12px', background: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Building2 size={28} />
                </div>
              )}
              <div>
                <div style={{ fontSize: '1.18rem', fontWeight: 800, color: '#111827' }}>{selectedBuilding.name}</div>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>
                  {selectedBuilding.code} • {getBuildingGenderType(selectedBuilding) === 'GIRLS' ? 'Girls Hostel' : 'Boys Hostel'} • {selectedBuilding.totalFloors} Floors
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <div style={{ padding: '8px 14px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700 }}>TOTAL BEDS</div>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#111827' }}>
                  {buildingMap?.stats?.totalBeds ?? selectedBuilding.totalBeds}
                </div>
              </div>
              <div style={{ padding: '8px 14px', borderRadius: '10px', background: '#fef2f2', border: '1px solid #fecaca', textAlign: 'center' }}>
                <div style={{ fontSize: '0.7rem', color: '#b91c1c', fontWeight: 700 }}>OCCUPIED</div>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#dc2626' }}>
                  {buildingMap?.stats?.occupiedBeds ?? selectedBuilding.occupiedBeds}
                </div>
              </div>
              <div style={{ padding: '8px 14px', borderRadius: '10px', background: '#ecfdf5', border: '1px solid #a7f3d0', textAlign: 'center' }}>
                <div style={{ fontSize: '0.7rem', color: '#047857', fontWeight: 700 }}>VACANT</div>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#059669' }}>
                  {buildingMap?.stats?.availableBeds ?? selectedBuilding.availableBeds}
                </div>
              </div>
            </div>
          </div>

          {mapError && (
            <div style={{ padding: '14px 16px', borderRadius: '10px', background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: '0.86rem', fontWeight: 600 }}>
              {mapError}
            </div>
          )}

          {loadingMap ? (
            <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: '#64748b', background: '#ffffff' }}>
              Loading floors and rooms for {selectedBuilding.name}...
            </div>
          ) : !buildingMap || buildingMap.floors.length === 0 ? (
            <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: '#64748b', background: '#ffffff' }}>
              No floors or rooms configured for {selectedBuilding.name}.
            </div>
          ) : !selectedFloor ? (
            /* STEP 3: FLOOR-WISE VIEW */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Layers size={18} color="#1d4ed8" /> Select a Floor in {selectedBuilding.name} ({buildingMap.floors.length} Floors)
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
                  gap: '14px',
                }}
              >
                {buildingMap.floors.map((floor) => {
                  const fStats = getFloorStats(floor);
                  return (
                    <button
                      key={floor.floorId || floor.floorNumber}
                      type="button"
                      onClick={() => setSelectedFloor(floor)}
                      className="glass-panel"
                      style={{
                        padding: '18px',
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        textAlign: 'left',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Layers size={17} />
                          </div>
                          <div>
                            <div style={{ fontSize: '0.98rem', fontWeight: 800, color: '#111827' }}>
                              {floor.floorName || `Floor ${floor.floorNumber}`}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                              {fStats.totalRooms} Rooms
                            </div>
                          </div>
                        </div>
                        <span
                          style={{
                            padding: '4px 10px',
                            borderRadius: '9999px',
                            background: fStats.vacantBeds > 0 ? '#ecfdf5' : '#fef2f2',
                            color: fStats.vacantBeds > 0 ? '#047857' : '#dc2626',
                            fontSize: '0.74rem',
                            fontWeight: 800,
                          }}
                        >
                          {fStats.vacantBeds} Vacant
                        </span>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', paddingTop: '8px', borderTop: '1px solid #f1f5f9', fontSize: '0.75rem' }}>
                        <div>
                          <div style={{ color: '#64748b' }}>Total</div>
                          <strong style={{ color: '#111827' }}>{fStats.totalBeds}</strong>
                        </div>
                        <div>
                          <div style={{ color: '#64748b' }}>Occupied</div>
                          <strong style={{ color: '#dc2626' }}>{fStats.occupiedBeds}</strong>
                        </div>
                        <div>
                          <div style={{ color: '#64748b' }}>Vacant</div>
                          <strong style={{ color: '#059669' }}>{fStats.vacantBeds}</strong>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* STEP 4: ROOM-WISE BED VISUALIZATION */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                className="glass-panel"
                style={{
                  padding: '12px 16px',
                  background: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <DoorOpen size={18} color="#1d4ed8" />
                  {selectedFloor.floorName || `Floor ${selectedFloor.floorNumber}`} — Rooms ({selectedFloor.rooms.length})
                </div>

                {/* Color Legend */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', fontSize: '0.75rem', fontWeight: 700 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#047857' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10b981' }} /> Vacant
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#b91c1c' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#ef4444' }} /> Occupied
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#b45309' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#f59e0b' }} /> Maintenance
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#4b5563' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#6b7280' }} /> Inactive
                  </span>
                </div>
              </div>

              {selectedFloor.rooms.length === 0 ? (
                <div className="glass-panel" style={{ padding: '32px', textAlign: 'center', color: '#64748b', background: '#ffffff' }}>
                  No rooms found on this floor.
                </div>
              ) : (() => {
                const floorSeqRooms = new Set<string>();
                if (consecutiveCount >= 2 && buildingMap) {
                  const seqs = findConsecutiveSequences(
                    buildingMap,
                    consecutiveCount,
                    consecutiveMode === 'FULL_ROOM'
                  ).filter((s) => s.floorNumber === selectedFloor.floorNumber);
                  for (const s of seqs) {
                    s.roomNumbers.forEach((rn) => floorSeqRooms.add(rn));
                  }
                }
                return (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                    gap: '14px',
                  }}
                >
                  {selectedFloor.rooms.map((room) => {
                    const isInSequence = floorSeqRooms.has(room.roomNumber);
                    return (
                    <div
                      key={room.roomId || room.roomNumber}
                      className="glass-panel"
                      style={{
                        padding: '16px',
                        background: isInSequence ? '#f0fdf4' : '#ffffff',
                        border: isInSequence ? '1.5px solid #10b981' : '1px solid #e2e8f0',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontSize: '0.98rem', fontWeight: 800, color: '#111827', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            Room {room.roomNumber}
                            {isInSequence && (
                              <span style={{ fontSize: '0.65rem', fontWeight: 800, padding: '2px 7px', borderRadius: '9999px', background: '#10b981', color: '#ffffff' }}>
                                In Sequence
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                            {room.roomType} • ₹{(room.monthlyRent || 180000).toLocaleString()}
                          </div>
                        </div>
                        <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1d4ed8' }}>
                          {(room.beds || []).filter((bd) => bd.status === 'AVAILABLE').length}/{room.beds?.length || 0} Free
                        </span>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(105px, 1fr))', gap: '8px' }}>
                        {(room.beds || []).map((bed) => {
                          const colors = getBedColors(bed.status);
                          const isVacant = bed.status === 'AVAILABLE';
                          return (
                            <button
                              key={bed.id}
                              type="button"
                              disabled={!isVacant}
                              onClick={() => {
                                if (isVacant) {
                                  setSelectedBedModal({ bed, room, floor: selectedFloor });
                                }
                              }}
                              title={
                                isVacant
                                  ? `Vacant Bed ${bed.bedNumber} — Click for details & allocation`
                                  : `${colors.label}: ${bed.currentStudentName || bed.bedCode} (Not selectable)`
                              }
                              style={{
                                padding: '10px',
                                borderRadius: '10px',
                                border: `1.5px solid ${colors.border}`,
                                background: colors.bg,
                                color: colors.text,
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: '4px',
                                cursor: isVacant ? 'pointer' : 'not-allowed',
                                opacity: isVacant ? 1 : 0.85,
                              }}
                            >
                              <BedDouble size={18} />
                              <span style={{ fontSize: '0.82rem', fontWeight: 800 }}>
                                {bed.bedNumber}
                              </span>
                              <span style={{ fontSize: '0.68rem', fontWeight: 700 }}>
                                {colors.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );})}
                </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* Vacant Bed Details & Navigate to Bed Allocation Modal */}
      {selectedBedModal && selectedBuilding && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 90,
          }}
        >
          <div
            style={{
              width: '440px',
              maxWidth: '100%',
              background: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.2)',
              padding: '22px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <BedDouble size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: '#111827' }}>
                    Vacant Bed Details
                  </h3>
                  <span style={{ fontSize: '0.76rem', color: '#059669', fontWeight: 700 }}>
                    AVAILABLE FOR ALLOCATION
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBedModal(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '14px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.82rem' }}>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.72rem' }}>Building</div>
                <strong>{selectedBuilding.name}</strong>
              </div>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.72rem' }}>Floor</div>
                <strong>{selectedBedModal.floor.floorName || `Floor ${selectedBedModal.floor.floorNumber}`}</strong>
              </div>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.72rem' }}>Room</div>
                <strong>Room {selectedBedModal.room.roomNumber} ({selectedBedModal.room.roomType})</strong>
              </div>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.72rem' }}>Bed Number / Code</div>
                <strong style={{ color: '#059669' }}>{selectedBedModal.bed.bedNumber} ({selectedBedModal.bed.bedCode})</strong>
              </div>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.72rem' }}>Standard Package</div>
                <strong>₹{(selectedBedModal.room.monthlyRent || 180000).toLocaleString()}</strong>
              </div>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.72rem' }}>Status</div>
                <strong style={{ color: '#059669' }}>Vacant</strong>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setSelectedBedModal(null)}
                className="btn btn-secondary"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedBedModal(null);
                  onNavigateToAllocation(selectedBuilding.id);
                }}
                className="btn btn-primary"
              >
                Allocate This Bed →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
