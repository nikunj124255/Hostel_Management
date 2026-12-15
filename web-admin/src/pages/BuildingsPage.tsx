import React, { useState, useMemo, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { Building, BuildingMap } from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import {
  Building2,
  Eye,
  Pencil,
  Trash2,
  X,
  Utensils,
  Layers,
  DoorOpen,
  MapPin,
  Upload,
  Image as ImageIcon,
  BedDouble,
  UserCheck,
  ArrowRightLeft,
  LogOut,
  Users,
  ShieldCheck,
  Phone,
  Mail,
} from 'lucide-react';

interface BuildingsPageProps {
  buildings: Building[];
  searchQuery?: string;
  onRefreshData: () => void;
  onOpenBuildingMap: (buildingId: string) => void;
  onRunBuildingCommand?: (buildingId: string, action: 'assign' | 'transfer' | 'vacate') => void;
}

const modalInputStyle: React.CSSProperties = {
  padding: '10px 12px',
  borderRadius: '8px',
  background: '#f9fafb',
  border: '1px solid #d1d5db',
  color: '#111827',
  width: '100%',
  fontSize: '0.875rem',
  outline: 'none',
};

const BuildingCardBanner: React.FC<{
  building: Building;
  isActive: boolean;
  accentPalette: { sky: string; wall: string; accent: string; wing: string };
  onOpenDetails: () => void;
}> = ({ building, isActive, accentPalette, onOpenDetails }) => {
  const slides = useMemo(() => {
    const list: Array<{ url: string; label: string }> = [];
    if (building.photoUrl) {
      list.push({ url: building.photoUrl, label: 'Cover' });
    }
    (building.roomPhotos || []).forEach((url, idx) => {
      list.push({ url, label: `Room ${idx + 1}` });
    });
    return list;
  }, [building.photoUrl, building.roomPhotos]);

  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setSlideIdx(0);
  }, [slides.length]);

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 3000);
    return () => clearInterval(timer);
  }, [slides.length, paused]);

  return (
    <div
      onClick={onOpenDetails}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      title="Click to open building details & commands"
      style={{
        position: 'relative',
        height: '156px',
        width: '100%',
        overflow: 'hidden',
        background: '#eff6ff',
        cursor: 'pointer',
      }}
    >
      {slides.length > 0 ? (
        <>
          <div
            style={{
              display: 'flex',
              height: '100%',
              width: '100%',
              transform: `translateX(-${slideIdx * 100}%)`,
              transition: 'transform 0.55s cubic-bezier(0.4, 0, 0.2, 1)',
            }}
          >
            {slides.map((s, i) => (
              <img
                key={i}
                src={s.url}
                alt={`${building.name} - ${s.label}`}
                style={{
                  minWidth: '100%',
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  display: 'block',
                  flexShrink: 0,
                }}
              />
            ))}
          </div>

          {/* Slide label + indicator dots when multiple photos exist */}
          {slides.length > 1 && (
            <>
              <span
                style={{
                  position: 'absolute',
                  top: '10px',
                  left: '10px',
                  padding: '3px 9px',
                  borderRadius: '9999px',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  background: 'rgba(15, 23, 42, 0.65)',
                  color: '#ffffff',
                  backdropFilter: 'blur(4px)',
                }}
              >
                {slides[slideIdx]?.label} ({slideIdx + 1}/{slides.length})
              </span>

              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  bottom: '8px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  display: 'flex',
                  gap: '5px',
                  padding: '4px 8px',
                  borderRadius: '9999px',
                  background: 'rgba(15, 23, 42, 0.45)',
                  backdropFilter: 'blur(4px)',
                }}
              >
                {slides.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Slide ${i + 1}`}
                    onClick={() => setSlideIdx(i)}
                    style={{
                      width: i === slideIdx ? '16px' : '6px',
                      height: '6px',
                      borderRadius: '9999px',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      background: i === slideIdx ? '#ffffff' : 'rgba(255, 255, 255, 0.55)',
                      transition: 'width 0.25s ease',
                    }}
                  />
                ))}
              </div>
            </>
          )}
        </>
      ) : (
        <svg
          viewBox="0 0 360 150"
          width="100%"
          height="100%"
          preserveAspectRatio="xMidYMid slice"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id={`sky-${building.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#93c5fd" />
              <stop offset="100%" stopColor={accentPalette.sky} />
            </linearGradient>
          </defs>
          <rect width="360" height="122" fill={`url(#sky-${building.id})`} />
          <circle cx="52" cy="30" r="14" fill="#ffffff" opacity="0.6" />
          <ellipse cx="290" cy="32" rx="28" ry="10" fill="#ffffff" opacity="0.7" />
          <ellipse cx="310" cy="34" rx="18" ry="8" fill="#ffffff" opacity="0.7" />
          <rect y="122" width="360" height="28" fill="#86efac" />
          <rect y="122" width="360" height="6" fill="#cbd5e1" />
          <rect x="44" y="48" width="66" height="74" rx="3" fill={accentPalette.wing} />
          {[0, 1, 2].map((row) =>
            [0, 1, 2].map((col) => (
              <rect
                key={`lw-${row}-${col}`}
                x={54 + col * 18}
                y={58 + row * 19}
                width="10"
                height="11"
                rx="1.5"
                fill="#ffffff"
                opacity="0.92"
              />
            ))
          )}
          <rect x="250" y="52" width="66" height="70" rx="3" fill={accentPalette.wing} />
          {[0, 1, 2].map((row) =>
            [0, 1, 2].map((col) => (
              <rect
                key={`rw-${row}-${col}`}
                x={260 + col * 18}
                y={61 + row * 19}
                width="10"
                height="11"
                rx="1.5"
                fill="#ffffff"
                opacity="0.92"
              />
            ))
          )}
          <rect x="104" y="26" width="152" height="96" rx="4" fill={accentPalette.wall} stroke="#cbd5e1" strokeWidth="1" />
          <rect x="98" y="21" width="164" height="7" rx="2" fill={accentPalette.accent} />
          <rect x="150" y="34" width="60" height="88" fill="#bfdbfe" />
          {[0, 1, 2].map((row) =>
            [0, 1, 2, 3, 4, 5].map((col) => (
              <rect
                key={`mb-${row}-${col}`}
                x={114 + col * 22}
                y={38 + row * 22}
                width="14"
                height="14"
                rx="2"
                fill={col >= 2 && col <= 3 ? '#1d4ed8' : '#334155'}
                opacity={col >= 2 && col <= 3 ? 0.85 : 0.78}
              />
            ))
          )}
          <rect x="156" y="100" width="48" height="22" rx="2" fill="#1e3a8a" />
          <rect x="166" y="104" width="12" height="18" rx="1" fill="#93c5fd" />
          <rect x="182" y="104" width="12" height="18" rx="1" fill="#93c5fd" />
          <circle cx="26" cy="112" r="16" fill="#22c55e" />
          <circle cx="38" cy="116" r="12" fill="#16a34a" />
          <circle cx="334" cy="112" r="16" fill="#22c55e" />
          <circle cx="322" cy="116" r="12" fill="#16a34a" />
        </svg>
      )}

      {/* Top-Right Status Badge */}
      <span
        style={{
          position: 'absolute',
          top: '10px',
          right: '10px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          padding: '4px 11px',
          borderRadius: '9999px',
          fontSize: '0.75rem',
          fontWeight: 600,
          background: isActive ? '#ecfdf5' : '#fffbeb',
          color: isActive ? '#059669' : '#b45309',
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.14)',
        }}
      >
        <span
          style={{
            width: '7px',
            height: '7px',
            borderRadius: '50%',
            background: isActive ? '#10b981' : '#f59e0b',
          }}
        />
        {isActive ? 'Active' : 'Maintenance'}
      </span>
    </div>
  );
};

export const BuildingsPage: React.FC<BuildingsPageProps> = ({
  buildings,
  searchQuery = '',
  onRefreshData,
  onOpenBuildingMap,
  onRunBuildingCommand,
}) => {
  const { t } = useLanguage();
  const [showAddModal, setShowAddModal] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'BOYS' | 'GIRLS'>('ALL');
  const [detailsBuilding, setDetailsBuilding] = useState<Building | null>(null);
  const [detailsMap, setDetailsMap] = useState<BuildingMap | null>(null);
  const [loadingDetailsMap, setLoadingDetailsMap] = useState(false);
  const [editingWarden, setEditingWarden] = useState(false);
  const [wardenName, setWardenName] = useState('');
  const [wardenPhone, setWardenPhone] = useState('');
  const [wardenEmail, setWardenEmail] = useState('');
  const [savingWarden, setSavingWarden] = useState(false);
  const [detailsBlockFilter, setDetailsBlockFilter] = useState<'ALL' | 'A' | 'B' | 'C' | 'D'>('ALL');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [inspectBuilding, setInspectBuilding] = useState<Building | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhotoUrl, setEditPhotoUrl] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Building | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ building: Building; secondsLeft: number } | null>(null);
  const deleteTimerRef = useRef<number | null>(null);
  const deleteCountdownRef = useRef<number | null>(null);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  // Add building form state
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [buildingType, setBuildingType] = useState<'HOSTEL' | 'PG' | 'FLAT'>('HOSTEL');
  const [hasMess, setHasMess] = useState(true);
  const [totalFloors, setTotalFloors] = useState(4);
  const [roomsPerFloor, setRoomsPerFloor] = useState(6);
  const [bedsPerRoom, setBedsPerRoom] = useState(2);
  const [monthlyRent, setMonthlyRent] = useState(180000);
  const [newPhotoUrl, setNewPhotoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [formMessage, setFormMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [createdBuildingId, setCreatedBuildingId] = useState<string | null>(null);

  useEffect(() => {
    if (!detailsBuilding) {
      setDetailsMap(null);
      setEditingWarden(false);
      return;
    }
    setEditingWarden(false);
    setWardenName(detailsBuilding.wardenName || '');
    setWardenPhone(detailsBuilding.wardenPhone || '');
    setWardenEmail(detailsBuilding.wardenEmail || '');
    setDetailsBlockFilter('ALL');
    let cancelled = false;
    const loadMap = async () => {
      setLoadingDetailsMap(true);
      try {
        const res = await api.get<BuildingMap>(`/infrastructure/buildings/${detailsBuilding.id}/map`);
        if (!cancelled) setDetailsMap(res.data);
      } catch (err) {
        console.error('Failed to load building residents:', err);
      } finally {
        if (!cancelled) setLoadingDetailsMap(false);
      }
    };
    loadMap();
    return () => {
      cancelled = true;
    };
  }, [detailsBuilding?.id]);

  const assignedStudentsInBuilding = useMemo(() => {
    if (!detailsMap) return [];
    const list: Array<{
      bedId: string;
      floorName: string;
      roomNumber: string;
      bedNumber: string;
      bedCode: string;
      studentName: string;
      studentCode: string;
    }> = [];
    for (const floor of detailsMap.floors) {
      for (const room of floor.rooms) {
        if (detailsBlockFilter !== 'ALL' && !room.roomNumber.toUpperCase().startsWith(`${detailsBlockFilter}-`)) {
          continue;
        }
        for (const bed of room.beds) {
          if (bed.status === 'OCCUPIED' || bed.currentStudentName || bed.currentStudentRollNumber) {
            list.push({
              bedId: bed.id,
              floorName: floor.floorName,
              roomNumber: room.roomNumber,
              bedNumber: bed.bedNumber,
              bedCode: bed.bedCode,
              studentName: bed.currentStudentName || 'Assigned Student',
              studentCode: bed.currentStudentRollNumber || '—',
            });
          }
        }
      }
    }
    return list;
  }, [detailsMap, detailsBlockFilter]);

  const blockBreakdown = useMemo(() => {
    if (!detailsMap) return [];
    const blockKeys = ['A', 'B', 'C', 'D'] as const;
    return blockKeys
      .map((blk) => {
        const rooms = detailsMap.floors.flatMap((f) =>
          f.rooms.filter((r) => r.roomNumber.toUpperCase().startsWith(`${blk}-`))
        );
        const beds = rooms.flatMap((r) => r.beds);
        const totalBeds = beds.length;
        const availableBeds = beds.filter((b) => b.status === 'AVAILABLE').length;
        const occupiedBeds = beds.filter((b) => b.status === 'OCCUPIED').length;
        const occPct = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 1000) / 10 : 0;
        return {
          block: blk,
          rooms: rooms.length,
          floors: detailsMap.floors.length,
          totalBeds,
          availableBeds,
          occupiedBeds,
          occupancyPercentage: occPct,
        };
      })
      .filter((b) => b.rooms > 0);
  }, [detailsMap]);

  const isBoysBuilding = (b: Building) =>
    b.code.toUpperCase().startsWith('BOYS-') || b.name.toLowerCase().includes('boys');

  const isGirlsBuilding = (b: Building) =>
    b.code.toUpperCase().startsWith('GIRLS-') || b.name.toLowerCase().includes('girls');

  const boysCount = useMemo(() => buildings.filter(isBoysBuilding).length, [buildings]);
  const girlsCount = useMemo(() => buildings.filter(isGirlsBuilding).length, [buildings]);

  const filteredBuildings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return buildings.filter((b) => {
      if (pendingDelete?.building.id === b.id) return false;
      if (categoryFilter === 'BOYS' && !isBoysBuilding(b)) return false;
      if (categoryFilter === 'GIRLS' && !isGirlsBuilding(b)) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        (b.buildingType || '').toLowerCase().includes(q)
      );
    });
  }, [buildings, searchQuery, categoryFilter, pendingDelete]);

  const totalRooms = totalFloors * roomsPerFloor;
  const totalBeds = totalRooms * bedsPerRoom;

  const previewFloors = useMemo(() => {
    const floors = [];
    const safeFloors = Math.min(Math.max(totalFloors, 1), 10);
    const safeRooms = Math.min(Math.max(roomsPerFloor, 1), 12);
    const safeBeds = Math.min(Math.max(bedsPerRoom, 1), 6);

    for (let f = safeFloors; f >= 1; f--) {
      const rooms = [];
      for (let r = 1; r <= safeRooms; r++) {
        const roomNumber = `${f}${String(r).padStart(2, '0')}`;
        const beds = Array.from({ length: safeBeds }, (_, idx) => String.fromCharCode(65 + idx));
        rooms.push({ roomNumber, beds });
      }
      floors.push({ floorNumber: f, rooms });
    }
    return floors;
  }, [totalFloors, roomsPerFloor, bedsPerRoom]);

  const handleCreateBuilding = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setFormMessage(null);
    setCreatedBuildingId(null);

    try {
      const res = await api.post<Building>('/infrastructure/buildings', {
        hostelId: buildings[0]?.hostelId || null,
        name,
        code: code.toUpperCase(),
        totalFloors,
        buildingType,
        hasMess,
        roomsPerFloor,
        bedsPerRoom,
        monthlyRent,
        photoUrl: newPhotoUrl,
      });

      setCreatedBuildingId(res.data.id);
      setFormMessage({
        text: `Building "${res.data.name}" created with ${res.data.totalFloors} floors, ${res.data.totalRooms} rooms & ${res.data.totalBeds} beds!`,
      });
      setName('');
      setCode('');
      setNewPhotoUrl(null);
      onRefreshData();
    } catch (err: any) {
      setFormMessage({
        text: err.response?.data?.message || 'Failed to create building. Check if the code already exists.',
        isError: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveWardenDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailsBuilding) return;
    setSavingWarden(true);
    try {
      const res = await api.put<Building>(`/infrastructure/buildings/${detailsBuilding.id}`, {
        name: detailsBuilding.name,
        wardenName: wardenName.trim(),
        wardenPhone: wardenPhone.trim(),
        wardenEmail: wardenEmail.trim(),
      });
      setDetailsBuilding(res.data);
      setEditingWarden(false);
      setToast({ text: 'Warden contact details saved.' });
      onRefreshData();
    } catch (err: any) {
      setToast({ text: err.response?.data?.message || 'Failed to save warden details.', isError: true });
    } finally {
      setSavingWarden(false);
    }
  };

  const openEditModal = (b: Building) => {
    setInspectBuilding(b);
    setEditName(b.name);
    setEditPhotoUrl(b.photoUrl || null);
  };

  const handlePhotoFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    onLoaded: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onLoaded(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveBuildingEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectBuilding) return;
    setEditSaving(true);
    setEditError(null);
    try {
      const photoUnchanged = editPhotoUrl === (inspectBuilding.photoUrl || null);
      const res = await api.put<Building>(`/infrastructure/buildings/${inspectBuilding.id}`, {
        name: editName.trim() || inspectBuilding.name,
        ...(photoUnchanged
          ? {}
          : {
              photoUrl: editPhotoUrl,
              removePhoto: editPhotoUrl === null,
            }),
      });
      setToast({ text: `Updated "${res.data.name}" successfully.` });
      if (detailsBuilding?.id === inspectBuilding.id) {
        setDetailsBuilding(res.data);
      }
      setInspectBuilding(null);
      onRefreshData();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to update building.';
      setEditError(msg);
      setToast({
        text: msg,
        isError: true,
      });
    } finally {
      setEditSaving(false);
    }
  };

  const handleUpdateCoverInDetails = async (b: Building, nextPhotoUrl: string | null) => {
    try {
      const res = await api.put<Building>(`/infrastructure/buildings/${b.id}`, {
        name: b.name,
        photoUrl: nextPhotoUrl,
        removePhoto: nextPhotoUrl === null,
      });
      setDetailsBuilding(res.data);
      onRefreshData();
    } catch (err: any) {
      setToast({
        text: err.response?.data?.message || 'Failed to update cover photo.',
        isError: true,
      });
    }
  };

  const handleAddRoomPhotos = async (e: React.ChangeEvent<HTMLInputElement>, b: Building) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const readFile = (file: File) =>
      new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.readAsDataURL(file);
      });

    const loaded = (await Promise.all(files.map(readFile))).filter(Boolean);
    const nextPhotos = [...(b.roomPhotos || []), ...loaded];

    try {
      const res = await api.put<Building>(`/infrastructure/buildings/${b.id}`, {
        name: b.name,
        roomPhotos: nextPhotos,
      });
      setDetailsBuilding(res.data);
      onRefreshData();
    } catch (err: any) {
      setToast({
        text: err.response?.data?.message || 'Failed to save room pictures.',
        isError: true,
      });
    }
  };

  const handleRemoveRoomPhoto = async (b: Building, indexToRemove: number) => {
    const nextPhotos = (b.roomPhotos || []).filter((_, idx) => idx !== indexToRemove);
    try {
      const res = await api.put<Building>(`/infrastructure/buildings/${b.id}`, {
        name: b.name,
        roomPhotos: nextPhotos,
      });
      setDetailsBuilding(res.data);
      onRefreshData();
    } catch (err: any) {
      setToast({
        text: err.response?.data?.message || 'Failed to remove room picture.',
        isError: true,
      });
    }
  };

  const clearDeleteTimers = () => {
    if (deleteTimerRef.current !== null) {
      window.clearTimeout(deleteTimerRef.current);
      deleteTimerRef.current = null;
    }
    if (deleteCountdownRef.current !== null) {
      window.clearInterval(deleteCountdownRef.current);
      deleteCountdownRef.current = null;
    }
  };

  const commitPermanentDelete = async (building: Building) => {
    clearDeleteTimers();
    setPendingDelete(null);
    try {
      await api.delete(`/infrastructure/buildings/${building.id}`);
      setToast({ text: `Building "${building.name}" permanently deleted.` });
      onRefreshData();
    } catch (err: any) {
      setToast({
        text: err.response?.data?.message || `Could not delete "${building.name}".`,
        isError: true,
      });
    }
  };

  const handleUndoDelete = () => {
    if (!pendingDelete) return;
    const restoredName = pendingDelete.building.name;
    clearDeleteTimers();
    setPendingDelete(null);
    setToast({ text: `Delete cancelled — "${restoredName}" restored.` });
  };

  const handleDeleteBuilding = async (building: Building) => {
    setDeleteTarget(null);
    if (building.occupiedBeds > 0) {
      setToast({
        text: `Cannot delete "${building.name}" while ${building.occupiedBeds} bed(s) are occupied. Vacate students first.`,
        isError: true,
      });
      return;
    }

    // If another deletion is waiting in its undo window, commit it first
    if (pendingDelete) {
      await commitPermanentDelete(pendingDelete.building);
    }

    setPendingDelete({ building, secondsLeft: 4 });
    deleteCountdownRef.current = window.setInterval(() => {
      setPendingDelete((prev) =>
        prev && prev.secondsLeft > 1 ? { ...prev, secondsLeft: prev.secondsLeft - 1 } : prev
      );
    }, 1000);

    deleteTimerRef.current = window.setTimeout(() => {
      commitPermanentDelete(building);
    }, 4000);
  };

  useEffect(() => {
    return () => clearDeleteTimers();
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', color: '#111827' }}>
      {/* Page Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '10px',
              background: '#e5e7eb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#374151',
              flexShrink: 0,
            }}
          >
            <Building2 size={24} strokeWidth={2} />
          </div>
          <div>
            <h2
              style={{
                fontSize: '1.65rem',
                fontWeight: 700,
                color: '#111827',
                lineHeight: 1.2,
                letterSpacing: '-0.02em',
              }}
            >
              {t('bld.title')}
            </h2>
            <p style={{ fontSize: '0.875rem', color: '#6b7280', marginTop: '2px' }}>
              {t('bld.subtitle')}
            </p>
          </div>
        </div>

        {/* Add Building Button with Building Icon */}
        <button
          type="button"
          onClick={() => {
            setFormMessage(null);
            setCreatedBuildingId(null);
            setShowAddModal(true);
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '9px',
            padding: '11px 22px',
            borderRadius: '9999px',
            border: 'none',
            background: '#1d4ed8',
            color: '#ffffff',
            fontWeight: 600,
            fontSize: '0.9rem',
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(29, 78, 216, 0.28)',
            transition: 'transform 0.15s ease, background 0.15s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = '#1e40af';
            e.currentTarget.style.transform = 'translateY(-1px)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = '#1d4ed8';
            e.currentTarget.style.transform = 'translateY(0)';
          }}
        >
          <Building2 size={18} strokeWidth={2.2} />
          <span>Add Building</span>
        </button>
      </div>

      {/* Building Filter Tabs: All / Boys / Girls */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap',
          background: '#ffffff',
          padding: '6px',
          borderRadius: '12px',
          border: '1px solid #e5e7eb',
          alignSelf: 'flex-start',
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
        }}
      >
        {(
          [
            { id: 'ALL', label: `All Buildings (${buildings.length})` },
            { id: 'BOYS', label: `Boys Buildings (${boysCount})` },
            { id: 'GIRLS', label: `Girls Buildings (${girlsCount})` },
          ] as const
        ).map((tab) => {
          const active = categoryFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              style={{
                padding: '8px 16px',
                borderRadius: '9px',
                border: 'none',
                background: active ? '#1d4ed8' : 'transparent',
                color: active ? '#ffffff' : '#4b5563',
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Feedback Toast */}
      {toast && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '10px',
            background: toast.isError ? '#fef2f2' : '#ecfdf5',
            border: `1px solid ${toast.isError ? '#fecaca' : '#a7f3d0'}`,
            color: toast.isError ? '#b91c1c' : '#047857',
            fontSize: '0.875rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'inherit' }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Buildings 3-Column Card Grid */}
      {filteredBuildings.length === 0 ? (
        <div
          style={{
            background: '#ffffff',
            borderRadius: '14px',
            border: '1px solid #e5e7eb',
            padding: '48px 24px',
            textAlign: 'center',
            color: '#6b7280',
            fontSize: '0.92rem',
          }}
        >
          {buildings.length === 0
            ? 'No buildings added yet. Click "Add Building" to create your first hostel building.'
            : `No buildings matching "${searchQuery}".`}
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
            gap: '20px',
          }}
        >
          {filteredBuildings.map((b, idx) => {
            const isActive = b.isActive !== false;
            const accentPalette = [
              { sky: '#dbeafe', wall: '#e2e8f0', accent: '#1d4ed8', wing: '#93c5fd' },
              { sky: '#e0f2fe', wall: '#f1e5dc', accent: '#2563eb', wing: '#cbd5e1' },
              { sky: '#dbeafe', wall: '#e5e7eb', accent: '#1e40af', wing: '#bfdbfe' },
            ][idx % 3];

            return (
              <div
                key={b.id}
                style={{
                  background: '#ffffff',
                  borderRadius: '16px',
                  border: '1px solid #e5e7eb',
                  boxShadow: '0 2px 12px rgba(15, 23, 42, 0.05)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  transition: 'transform 0.18s ease, box-shadow 0.18s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-2px)';
                  e.currentTarget.style.boxShadow = '0 10px 24px rgba(15, 23, 42, 0.09)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = '0 2px 12px rgba(15, 23, 42, 0.05)';
                }}
              >
                {/* Top Photo / Auto-Sliding Cover + Room Photos Banner */}
                <BuildingCardBanner
                  building={b}
                  isActive={isActive}
                  accentPalette={accentPalette}
                  onOpenDetails={() => setDetailsBuilding(b)}
                />

                {/* Card Body */}
                <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>
                  {/* Building Icon + Name + Code */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div
                      style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '10px',
                        background: '#eff6ff',
                        border: '1px solid #dbeafe',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#1d4ed8',
                        flexShrink: 0,
                      }}
                    >
                      <Building2 size={20} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: '1.02rem',
                          color: '#111827',
                          lineHeight: 1.25,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {b.name}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: '#6b7280', marginTop: '2px' }}>
                        {b.code} • {b.buildingType || 'HOSTEL'}
                      </div>
                    </div>
                  </div>

                  {/* Stats Row: Rooms | Floors | Total Beds */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: '8px',
                      paddingTop: '10px',
                      borderTop: '1px solid #f1f5f9',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                      <DoorOpen size={16} color="#1e3a8a" />
                      <div>
                        <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#111827', lineHeight: 1.1 }}>
                          {b.totalRooms}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#6b7280' }}>Rooms</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                      <Layers size={16} color="#1e3a8a" />
                      <div>
                        <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#111827', lineHeight: 1.1 }}>
                          {b.totalFloors}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#6b7280' }}>Floors</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                      <BedDouble size={16} color={b.availableBeds > 0 ? '#059669' : '#dc2626'} />
                      <div>
                        <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#111827', lineHeight: 1.1 }}>
                          <span style={{ color: b.availableBeds > 0 ? '#059669' : '#dc2626' }}>{b.availableBeds}</span>
                          <span style={{ color: '#9ca3af', fontWeight: 500 }}> / </span>
                          <span>{b.totalBeds}</span>
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#6b7280' }}>Vacant / Total Beds</div>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: 'auto', paddingTop: '4px' }}>
                    <button
                      type="button"
                      onClick={() => setDetailsBuilding(b)}
                      style={{
                        flex: 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '7px',
                        padding: '9px 14px',
                        borderRadius: '9999px',
                        border: '1px solid #bfdbfe',
                        background: '#ffffff',
                        color: '#1d4ed8',
                        fontWeight: 600,
                        fontSize: '0.84rem',
                        cursor: 'pointer',
                      }}
                    >
                      <Eye size={15} /> View Details
                    </button>
                    <button
                      type="button"
                      title="Edit Building Name & Photo"
                      onClick={() => openEditModal(b)}
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '50%',
                        border: '1px solid #dbeafe',
                        background: '#eff6ff',
                        color: '#1d4ed8',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      title="Delete Building"
                      onClick={() => setDeleteTarget(b)}
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '50%',
                        border: '1px solid #fee2e2',
                        background: '#fef2f2',
                        color: '#ef4444',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Building Modal */}
      {showAddModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            zIndex: 50,
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '920px',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '24px',
              boxShadow: '0 20px 50px rgba(15, 23, 42, 0.25)',
              color: '#111827',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderBottom: '1px solid #e5e7eb',
                paddingBottom: '14px',
                marginBottom: '20px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '10px',
                    background: '#eff6ff',
                    color: '#1d4ed8',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Building2 size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Add New Building</h3>
                  <p style={{ fontSize: '0.8rem', color: '#6b7280' }}>
                    Configure floors, rooms, beds, and mess availability
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                style={{
                  background: '#f3f4f6',
                  border: 'none',
                  borderRadius: '8px',
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#4b5563',
                }}
              >
                <X size={18} />
              </button>
            </div>

            {formMessage && (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  marginBottom: '16px',
                  background: formMessage.isError ? '#fef2f2' : '#ecfdf5',
                  border: `1px solid ${formMessage.isError ? '#fecaca' : '#a7f3d0'}`,
                  color: formMessage.isError ? '#b91c1c' : '#047857',
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <span>{formMessage.text}</span>
                {createdBuildingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddModal(false);
                      onOpenBuildingMap(createdBuildingId);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 12px',
                      borderRadius: '8px',
                      border: 'none',
                      background: '#1d4ed8',
                      color: '#ffffff',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    <MapPin size={14} /> Open Map
                  </button>
                )}
              </div>
            )}

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
                gap: '20px',
                alignItems: 'start',
              }}
            >
              <form
                onSubmit={handleCreateBuilding}
                style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Building Name *</label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Block A"
                      style={modalInputStyle}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Code *</label>
                    <input
                      required
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      placeholder="e.g. BLK-A"
                      style={modalInputStyle}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Building Type</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                    {(['HOSTEL', 'PG', 'FLAT'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setBuildingType(type)}
                        style={{
                          padding: '9px',
                          borderRadius: '8px',
                          border: `1px solid ${buildingType === type ? '#1d4ed8' : '#d1d5db'}`,
                          background: buildingType === type ? '#eff6ff' : '#f9fafb',
                          color: buildingType === type ? '#1d4ed8' : '#374151',
                          fontWeight: 600,
                          fontSize: '0.83rem',
                          cursor: 'pointer',
                        }}
                      >
                        {type === 'HOSTEL' ? 'Hostel' : type === 'PG' ? 'PG' : 'Flat'}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Mess Facility</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => setHasMess(true)}
                      style={{
                        padding: '9px',
                        borderRadius: '8px',
                        border: `1px solid ${hasMess ? '#10b981' : '#d1d5db'}`,
                        background: hasMess ? '#ecfdf5' : '#f9fafb',
                        color: hasMess ? '#047857' : '#374151',
                        fontWeight: 600,
                        fontSize: '0.83rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                      }}
                    >
                      <Utensils size={14} /> With Mess
                    </button>
                    <button
                      type="button"
                      onClick={() => setHasMess(false)}
                      style={{
                        padding: '9px',
                        borderRadius: '8px',
                        border: `1px solid ${!hasMess ? '#f59e0b' : '#d1d5db'}`,
                        background: !hasMess ? '#fffbeb' : '#f9fafb',
                        color: !hasMess ? '#b45309' : '#374151',
                        fontWeight: 600,
                        fontSize: '0.83rem',
                        cursor: 'pointer',
                      }}
                    >
                      Without Mess
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Floors</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      required
                      value={totalFloors}
                      onChange={(e) => setTotalFloors(Math.max(1, parseInt(e.target.value || '1', 10)))}
                      style={modalInputStyle}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Rooms / Floor</label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      required
                      value={roomsPerFloor}
                      onChange={(e) => setRoomsPerFloor(Math.max(1, parseInt(e.target.value || '1', 10)))}
                      style={modalInputStyle}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Beds / Room</label>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      required
                      value={bedsPerRoom}
                      onChange={(e) => setBedsPerRoom(Math.max(1, parseInt(e.target.value || '1', 10)))}
                      style={modalInputStyle}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Monthly Rent (₹)</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={monthlyRent}
                      onChange={(e) => setMonthlyRent(Math.max(0, parseInt(e.target.value || '0', 10)))}
                      style={modalInputStyle}
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: '8px',
                    padding: '10px',
                    borderRadius: '10px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    textAlign: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Floors</div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#1d4ed8' }}>{totalFloors}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Total Rooms</div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#6d28d9' }}>{totalRooms}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Total Beds</div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#059669' }}>{totalBeds}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Building Photo (optional)</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        border: '1px solid #d1d5db',
                        background: '#f9fafb',
                        color: '#374151',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <Upload size={14} /> Upload Photo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handlePhotoFileChange(e, (url) => setNewPhotoUrl(url))}
                        style={{ display: 'none' }}
                      />
                    </label>
                    {newPhotoUrl && (
                      <>
                        <img
                          src={newPhotoUrl}
                          alt="Building preview"
                          style={{ width: '44px', height: '36px', borderRadius: '6px', objectFit: 'cover', border: '1px solid #d1d5db' }}
                        />
                        <button
                          type="button"
                          onClick={() => setNewPhotoUrl(null)}
                          style={{ padding: '6px 10px', borderRadius: '6px', border: 'none', background: '#fef2f2', color: '#ef4444', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
                        >
                          Remove
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    padding: '11px 18px',
                    borderRadius: '9999px',
                    border: 'none',
                    background: '#1d4ed8',
                    color: '#ffffff',
                    fontWeight: 600,
                    fontSize: '0.9rem',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    opacity: loading ? 0.7 : 1,
                  }}
                >
                  <Building2 size={17} />
                  <span>{loading ? 'Creating Building...' : 'Add Building'}</span>
                </button>
              </form>

              {/* Live Floor Map Preview */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '0.9rem' }}>
                    <Layers size={16} color="#1d4ed8" /> Floor Map Preview
                  </div>
                  <span style={{ fontSize: '0.72rem', color: '#1d4ed8', fontWeight: 600 }}>
                    {buildingType} • {hasMess ? 'With Mess' : 'No Mess'}
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '340px', overflowY: 'auto' }}>
                  {previewFloors.map((floor) => (
                    <div
                      key={floor.floorNumber}
                      style={{
                        padding: '10px',
                        borderRadius: '8px',
                        background: '#ffffff',
                        border: '1px solid #e5e7eb',
                      }}
                    >
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#4b5563', marginBottom: '6px' }}>
                        Floor {floor.floorNumber}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(86px, 1fr))', gap: '6px' }}>
                        {floor.rooms.map((room) => (
                          <div
                            key={room.roomNumber}
                            style={{
                              padding: '6px',
                              borderRadius: '6px',
                              background: '#f9fafb',
                              border: '1px solid #e5e7eb',
                            }}
                          >
                            <div style={{ fontSize: '0.72rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '4px' }}>
                              <DoorOpen size={11} color="#1d4ed8" /> {room.roomNumber}
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px' }}>
                              {room.beds.map((bedLetter) => (
                                <span
                                  key={bedLetter}
                                  style={{
                                    fontSize: '0.65rem',
                                    padding: '1px 5px',
                                    borderRadius: '4px',
                                    background: '#ecfdf5',
                                    color: '#059669',
                                    fontWeight: 600,
                                  }}
                                >
                                  {bedLetter}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Building View Details & Working Pop-up Commands Modal */}
      {detailsBuilding && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            zIndex: 50,
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '18px',
              width: '100%',
              maxWidth: '780px',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '26px',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              gap: '20px',
              color: '#111827',
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e5e7eb', paddingBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Building2 size={22} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#111827' }}>{detailsBuilding.name}</h3>
                  <p style={{ fontSize: '0.8rem', color: '#6b7280' }}>
                    {detailsBuilding.code} • {detailsBuilding.buildingType || 'HOSTEL'} • {detailsBuilding.hasMess !== false ? 'With Mess' : 'Without Mess'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailsBuilding(null)}
                style={{ background: '#f3f4f6', border: 'none', borderRadius: '8px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#4b5563' }}
              >
                <X size={17} />
              </button>
            </div>

            {/* Live Building Stats */}
            {detailsBuilding.code.toUpperCase() === 'BOYS-B01' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>Building Blocks:</span>
                <span style={{ padding: '2px 10px', borderRadius: '9999px', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', fontSize: '0.72rem', fontWeight: 700 }}>
                  {(detailsBuilding.totalBlocks || 1) === 4 ? '4 Blocks (A, B, C, D)' : `${detailsBuilding.totalBlocks || 1} Block`}
                </span>
              </div>
            )}

            {blockBreakdown.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {(['ALL', 'A', 'B', 'C', 'D'] as const).map((blk) => {
                    if (blk !== 'ALL' && !blockBreakdown.some((x) => x.block === blk)) return null;
                    const active = detailsBlockFilter === blk;
                    return (
                      <button
                        key={blk}
                        type="button"
                        onClick={() => setDetailsBlockFilter(blk)}
                        style={{
                          padding: '6px 14px',
                          borderRadius: '9999px',
                          border: active ? 'none' : '1px solid #dbeafe',
                          background: active ? '#1d4ed8' : '#ffffff',
                          color: active ? '#ffffff' : '#1e40af',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {blk === 'ALL' ? 'All Blocks' : `Block ${blk}`}
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '10px' }}>
                  {blockBreakdown.map((blk) => {
                    const isSelected = detailsBlockFilter === blk.block;
                    return (
                      <button
                        key={blk.block}
                        type="button"
                        onClick={() => setDetailsBlockFilter(isSelected ? 'ALL' : blk.block)}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: '10px',
                          border: `1.5px solid ${isSelected ? '#2563eb' : '#e2e8f0'}`,
                          background: isSelected ? '#eff6ff' : '#f8fafc',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '3px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 800, fontSize: '0.84rem', color: '#1d4ed8' }}>Block {blk.block}</span>
                          <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#059669' }}>{blk.availableBeds}/{blk.totalBeds} free</span>
                        </div>
                        <div style={{ fontSize: '0.74rem', color: '#475569' }}>
                          {blk.floors} Floors • {blk.rooms} Rooms
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {(() => {
              const activeBlk = detailsBlockFilter !== 'ALL'
                ? blockBreakdown.find((b) => b.block === detailsBlockFilter)
                : null;
              const shownRooms = activeBlk ? activeBlk.rooms : detailsBuilding.totalRooms;
              const shownFloors = activeBlk ? activeBlk.floors : detailsBuilding.totalFloors;
              const shownAvail = activeBlk ? activeBlk.availableBeds : detailsBuilding.availableBeds;
              const shownTotal = activeBlk ? activeBlk.totalBeds : detailsBuilding.totalBeds;
              const shownOcc = activeBlk ? activeBlk.occupancyPercentage : detailsBuilding.occupancyPercentage;

              return (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '12px' }}>
                  <div style={{ padding: '12px 14px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>
                      {activeBlk ? `BLOCK ${activeBlk.block} ROOMS` : 'TOTAL ROOMS'}
                    </div>
                    <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#111827', marginTop: '2px' }}>{shownRooms}</div>
                  </div>
                  <div style={{ padding: '12px 14px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>FLOORS</div>
                    <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#111827', marginTop: '2px' }}>{shownFloors}</div>
                  </div>
                  <div style={{ padding: '12px 14px', borderRadius: '12px', background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
                    <div style={{ fontSize: '0.72rem', color: '#047857', fontWeight: 600 }}>AVAILABLE BEDS</div>
                    <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#059669', marginTop: '2px' }}>
                      {shownAvail} / {shownTotal}
                    </div>
                  </div>
                  <div style={{ padding: '12px 14px', borderRadius: '12px', background: '#eff6ff', border: '1px solid #bfdbfe' }}>
                    <div style={{ fontSize: '0.72rem', color: '#1d4ed8', fontWeight: 600 }}>OCCUPANCY</div>
                    <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#1d4ed8', marginTop: '2px' }}>
                      {shownOcc}%
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 2-Column Media Section: Building Cover Photo | Room Pictures */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
              {/* Column 1: Building Cover Photo */}
              <div style={{ padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#111827', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Building2 size={15} color="#1d4ed8" /> Building Cover Photo
                  </span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <label style={{ padding: '4px 9px', borderRadius: '6px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1d4ed8', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Upload size={12} /> {detailsBuilding.photoUrl ? 'Change' : 'Upload'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handlePhotoFileChange(e, (url) => handleUpdateCoverInDetails(detailsBuilding, url))
                        }
                        style={{ display: 'none' }}
                      />
                    </label>
                    {detailsBuilding.photoUrl && (
                      <button
                        type="button"
                        onClick={() => handleUpdateCoverInDetails(detailsBuilding, null)}
                        style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer' }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
                {detailsBuilding.photoUrl ? (
                  <img
                    src={detailsBuilding.photoUrl}
                    alt={`${detailsBuilding.name} cover`}
                    onClick={() => setLightboxUrl(detailsBuilding.photoUrl || null)}
                    title="Click to enlarge"
                    style={{ width: '100%', height: '130px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #cbd5e1', cursor: 'pointer' }}
                  />
                ) : (
                  <div style={{ height: '130px', borderRadius: '8px', border: '1px dashed #cbd5e1', background: '#ffffff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '6px', color: '#64748b', fontSize: '0.78rem' }}>
                    <ImageIcon size={24} color="#94a3b8" />
                    <span>No cover photo uploaded</span>
                  </div>
                )}
              </div>

              {/* Column 2: Room Pictures */}
              <div style={{ padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#111827', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ImageIcon size={15} color="#1d4ed8" /> Room Pictures ({(detailsBuilding.roomPhotos || []).length})
                  </span>
                  <label style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1d4ed8', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Upload size={12} /> + Add Room Photos
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => handleAddRoomPhotos(e, detailsBuilding)}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>

                {(detailsBuilding.roomPhotos || []).length === 0 ? (
                  <div style={{ height: '130px', borderRadius: '8px', border: '1px dashed #cbd5e1', background: '#ffffff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '6px', color: '#64748b', fontSize: '0.78rem', textAlign: 'center', padding: '10px' }}>
                    <BedDouble size={22} color="#94a3b8" />
                    <span>No room pictures yet. Click &quot;+ Add Room Photos&quot; to upload.</span>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', maxHeight: '130px', overflowY: 'auto' }}>
                    {(detailsBuilding.roomPhotos || []).map((pic, i) => (
                      <div key={i} style={{ position: 'relative', height: '60px', borderRadius: '7px', overflow: 'hidden', border: '1px solid #cbd5e1' }}>
                        <img
                          src={pic}
                          alt={`Room ${i + 1}`}
                          onClick={() => setLightboxUrl(pic)}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'pointer', display: 'block' }}
                        />
                        <button
                          type="button"
                          title="Remove picture"
                          onClick={() => handleRemoveRoomPhoto(detailsBuilding, i)}
                          style={{
                            position: 'absolute',
                            top: '3px',
                            right: '3px',
                            width: '18px',
                            height: '18px',
                            borderRadius: '50%',
                            border: 'none',
                            background: 'rgba(15, 23, 42, 0.72)',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            fontSize: '0.68rem',
                          }}
                        >
                          <X size={11} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Assigned Warden & Contact Details */}
            <div style={{ padding: '14px 16px', borderRadius: '12px', border: '1px solid #bfdbfe', background: '#eff6ff', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <ShieldCheck size={16} color="#1d4ed8" /> Assigned Warden &amp; Contact Details
                </span>
                <button
                  type="button"
                  onClick={() => setEditingWarden((prev) => !prev)}
                  style={{
                    padding: '4px 11px',
                    borderRadius: '8px',
                    border: '1px solid #93c5fd',
                    background: '#ffffff',
                    color: '#1d4ed8',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {editingWarden
                    ? 'Cancel'
                    : detailsBuilding.wardenName || detailsBuilding.wardenPhone || detailsBuilding.wardenEmail
                    ? 'Edit Contact Details'
                    : '+ Add Warden Contact'}
                </button>
              </div>

              {editingWarden ? (
                <form onSubmit={handleSaveWardenDetails} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', alignItems: 'end' }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1e3a8a', display: 'block', marginBottom: '4px' }}>
                      Warden Name
                    </label>
                    <input
                      value={wardenName}
                      onChange={(e) => setWardenName(e.target.value)}
                      placeholder="e.g. Rajesh Sharma"
                      style={modalInputStyle}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1e3a8a', display: 'block', marginBottom: '4px' }}>
                      Contact Number
                    </label>
                    <input
                      value={wardenPhone}
                      onChange={(e) => setWardenPhone(e.target.value)}
                      placeholder="+91 98XXXXXXXX"
                      style={modalInputStyle}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1e3a8a', display: 'block', marginBottom: '4px' }}>
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={wardenEmail}
                      onChange={(e) => setWardenEmail(e.target.value)}
                      placeholder="warden@greenview.com"
                      style={modalInputStyle}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="submit"
                      disabled={savingWarden}
                      style={{
                        padding: '10px 16px',
                        borderRadius: '8px',
                        border: 'none',
                        background: '#1d4ed8',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        cursor: savingWarden ? 'not-allowed' : 'pointer',
                        width: '100%',
                      }}
                    >
                      {savingWarden ? 'Saving...' : 'Save Contact'}
                    </button>
                  </div>
                </form>
              ) : detailsBuilding.wardenName || detailsBuilding.wardenPhone || detailsBuilding.wardenEmail ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', background: '#ffffff', padding: '10px 12px', borderRadius: '10px', border: '1px solid #dbeafe', fontSize: '0.82rem' }}>
                  <div>
                    <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700 }}>WARDEN NAME</div>
                    <div style={{ fontWeight: 700, color: '#111827', marginTop: '2px' }}>{detailsBuilding.wardenName || 'Not specified'}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700 }}>CONTACT NUMBER</div>
                    <div style={{ fontWeight: 600, color: '#111827', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <Phone size={13} color="#1d4ed8" /> {detailsBuilding.wardenPhone || 'Not added'}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700 }}>EMAIL</div>
                    <div style={{ fontWeight: 600, color: '#111827', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <Mail size={13} color="#1d4ed8" /> {detailsBuilding.wardenEmail || 'Not added'}
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                  No warden contact details assigned yet. Click <strong>+ Add Warden Contact</strong> to add their name, phone, and email.
                </div>
              )}
            </div>

            {/* Students Assigned in This Building */}
            <div style={{ padding: '14px 16px', borderRadius: '12px', border: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#111827', display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <Users size={16} color="#1d4ed8" /> Students Assigned in {detailsBuilding.name}
                </span>
                <span style={{ padding: '2px 10px', borderRadius: '9999px', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', fontSize: '0.74rem', fontWeight: 700 }}>
                  {assignedStudentsInBuilding.length} Assigned
                </span>
              </div>

              {loadingDetailsMap ? (
                <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>Loading assigned students...</div>
              ) : assignedStudentsInBuilding.length === 0 ? (
                <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>No students assigned to this building yet.</div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '8px', maxHeight: '160px', overflowY: 'auto' }}>
                  {assignedStudentsInBuilding.map((st) => (
                    <div
                      key={st.bedId}
                      style={{
                        padding: '9px 12px',
                        borderRadius: '9px',
                        background: '#ffffff',
                        border: '1px solid #e5e7eb',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.84rem', color: '#111827' }}>{st.studentName}</span>
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#1d4ed8' }}>{st.studentCode}</span>
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                        {st.floorName} • Room {st.roomNumber} • {st.bedNumber}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Working Pop-up Commands (Assign / Transfer / Vacate) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#111827' }}>
                Bed Allocation Commands for {detailsBuilding.name}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
                <div style={{ padding: '16px', borderRadius: '14px', border: '1px solid #e5e7eb', background: '#ffffff', display: 'flex', flexDirection: 'column', gap: '12px', boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ padding: '9px', borderRadius: '10px', background: '#ecfdf5', color: '#059669' }}>
                      <UserCheck size={20} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Assign Bed</div>
                      <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>Choose bed &amp; generate GV ID</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const id = detailsBuilding.id;
                      setDetailsBuilding(null);
                      onRunBuildingCommand?.(id, 'assign');
                    }}
                    className="btn btn-primary"
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    Assign Student Bed
                  </button>
                </div>

                <div style={{ padding: '16px', borderRadius: '14px', border: '1px solid #e5e7eb', background: '#ffffff', display: 'flex', flexDirection: 'column', gap: '12px', boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ padding: '9px', borderRadius: '10px', background: '#eff6ff', color: '#1d4ed8' }}>
                      <ArrowRightLeft size={20} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Transfer Room</div>
                      <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>Move resident to a new bed</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const id = detailsBuilding.id;
                      setDetailsBuilding(null);
                      onRunBuildingCommand?.(id, 'transfer');
                    }}
                    className="btn btn-secondary"
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    Transfer Student Bed
                  </button>
                </div>

                <div style={{ padding: '16px', borderRadius: '14px', border: '1px solid #e5e7eb', background: '#ffffff', display: 'flex', flexDirection: 'column', gap: '12px', boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ padding: '9px', borderRadius: '10px', background: '#fef2f2', color: '#dc2626' }}>
                      <LogOut size={20} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Vacate Bed</div>
                      <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>Check out resident &amp; free bed</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const id = detailsBuilding.id;
                      setDetailsBuilding(null);
                      onRunBuildingCommand?.(id, 'vacate');
                    }}
                    className="btn btn-danger"
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    Vacate &amp; Check Out
                  </button>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', borderTop: '1px solid #e5e7eb', paddingTop: '14px' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => {
                    const b = detailsBuilding;
                    setDetailsBuilding(null);
                    openEditModal(b);
                  }}
                  className="btn btn-secondary"
                >
                  <Pencil size={15} /> Edit Name &amp; Photo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = detailsBuilding.id;
                    setDetailsBuilding(null);
                    onOpenBuildingMap(id);
                  }}
                  className="btn btn-secondary"
                >
                  <MapPin size={15} /> Open Room Map
                </button>
              </div>
              <button
                type="button"
                onClick={() => setDetailsBuilding(null)}
                style={{
                  padding: '9px 18px',
                  borderRadius: '10px',
                  border: '1px solid #d1d5db',
                  background: '#ffffff',
                  color: '#374151',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Lightbox Preview */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            zIndex: 80,
          }}
        >
          <img
            src={lightboxUrl}
            alt="Full preview"
            style={{ maxWidth: '90vw', maxHeight: '85vh', borderRadius: '12px', boxShadow: '0 24px 60px rgba(0,0,0,0.4)' }}
          />
        </div>
      )}

      {/* Edit Building Name & Photo Modal */}
      {inspectBuilding && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.5)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            zIndex: 50,
          }}
        >
          <form
            onSubmit={handleSaveBuildingEdit}
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '460px',
              padding: '24px',
              boxShadow: '0 20px 45px rgba(15, 23, 42, 0.22)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              color: '#111827',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e5e7eb', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Edit Building</h3>
                <p style={{ fontSize: '0.76rem', color: '#6b7280' }}>{inspectBuilding.code} • {inspectBuilding.buildingType || 'HOSTEL'}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setInspectBuilding(null);
                  setEditError(null);
                }}
                style={{ background: '#f3f4f6', border: 'none', borderRadius: '8px', padding: '6px', cursor: 'pointer', color: '#4b5563' }}
              >
                <X size={16} />
              </button>
            </div>

            {editError && (
              <div style={{ padding: '9px 12px', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: '0.8rem', fontWeight: 600 }}>
                {editError}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#374151' }}>Building Name *</label>
              <input
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Enter building name"
                style={modalInputStyle}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#374151' }}>Building Photo</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '12px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                {editPhotoUrl ? (
                  <img
                    src={editPhotoUrl}
                    alt={editName}
                    style={{ width: '72px', height: '56px', borderRadius: '8px', objectFit: 'cover', border: '1px solid #cbd5e1', flexShrink: 0 }}
                  />
                ) : (
                  <div style={{ width: '72px', height: '56px', borderRadius: '8px', background: '#eff6ff', border: '1px dashed #93c5fd', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1d4ed8', flexShrink: 0 }}>
                    <ImageIcon size={22} />
                  </div>
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '7px 12px',
                        borderRadius: '8px',
                        border: '1px solid #bfdbfe',
                        background: '#eff6ff',
                        color: '#1d4ed8',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <Upload size={14} /> {editPhotoUrl ? 'Change Photo' : 'Add Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handlePhotoFileChange(e, (url) => setEditPhotoUrl(url))}
                        style={{ display: 'none' }}
                      />
                    </label>
                    {editPhotoUrl && (
                      <button
                        type="button"
                        onClick={() => setEditPhotoUrl(null)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '7px 12px',
                          borderRadius: '8px',
                          border: '1px solid #fecaca',
                          background: '#fef2f2',
                          color: '#dc2626',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        <Trash2 size={13} /> Remove Photo
                      </button>
                    )}
                  </div>
                  <input
                    type="url"
                    value={editPhotoUrl && !editPhotoUrl.startsWith('data:') ? editPhotoUrl : ''}
                    onChange={(e) => setEditPhotoUrl(e.target.value || null)}
                    placeholder="Or paste image URL..."
                    style={{ ...modalInputStyle, padding: '7px 10px', fontSize: '0.78rem' }}
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', paddingTop: '6px' }}>
              <button
                type="button"
                onClick={() => {
                  const id = inspectBuilding.id;
                  setInspectBuilding(null);
                  onOpenBuildingMap(id);
                }}
                style={{
                  padding: '9px 14px',
                  borderRadius: '8px',
                  border: '1px solid #d1d5db',
                  background: '#ffffff',
                  color: '#374151',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                }}
              >
                Open Room Map
              </button>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setInspectBuilding(null)}
                  style={{
                    padding: '9px 14px',
                    borderRadius: '8px',
                    border: '1px solid #d1d5db',
                    background: '#ffffff',
                    color: '#374151',
                    fontWeight: 600,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  style={{
                    padding: '9px 18px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#1d4ed8',
                    color: '#ffffff',
                    fontWeight: 600,
                    fontSize: '0.82rem',
                    cursor: editSaving ? 'not-allowed' : 'pointer',
                    opacity: editSaving ? 0.65 : 1,
                  }}
                >
                  {editSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* 4-Second Undo Popup for Permanent Building Deletion */}
      {pendingDelete && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            zIndex: 1100,
            background: '#0f172a',
            color: '#ffffff',
            padding: '14px 18px',
            borderRadius: '14px',
            boxShadow: '0 18px 40px rgba(15, 23, 42, 0.35)',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            border: '1px solid #334155',
            maxWidth: '420px',
          }}
        >
          <div style={{ flex: 1, fontSize: '0.86rem', lineHeight: 1.35 }}>
            <div>
              Deleted <strong>{pendingDelete.building.name}</strong>
            </div>
            <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
              Permanent delete in {pendingDelete.secondsLeft}s...
            </div>
          </div>
          <button
            type="button"
            onClick={handleUndoDelete}
            style={{
              padding: '7px 14px',
              borderRadius: '8px',
              border: 'none',
              background: '#3b82f6',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.82rem',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            Undo ({pendingDelete.secondsLeft}s)
          </button>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            zIndex: 50,
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '14px',
              width: '100%',
              maxWidth: '400px',
              padding: '22px',
              boxShadow: '0 20px 40px rgba(15, 23, 42, 0.2)',
            }}
          >
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '8px' }}>
              Delete Building
            </h3>
            <p style={{ fontSize: '0.875rem', color: '#4b5563', marginBottom: '18px' }}>
              Are you sure you want to remove <strong>{deleteTarget.name}</strong>?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  border: '1px solid #d1d5db',
                  background: '#ffffff',
                  color: '#374151',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteBuilding(deleteTarget)}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#ef4444',
                  color: '#ffffff',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const thStyle: React.CSSProperties = {
  padding: '15px 20px',
  fontSize: '0.8rem',
  fontWeight: 600,
  color: '#374151',
  letterSpacing: '0.01em',
};

const tdStyle: React.CSSProperties = {
  padding: '16px 20px',
  fontSize: '0.9rem',
  verticalAlign: 'middle',
};
