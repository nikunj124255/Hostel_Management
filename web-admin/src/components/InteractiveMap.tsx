import React, { useState, useRef } from 'react';
import { BuildingMap, Bed, Building } from '../types';
import { Layers, UserCheck, Wrench, Ban, CheckCircle2, Building2, Utensils, Dumbbell, Compass, ArrowDown } from 'lucide-react';

interface InteractiveMapProps {
  buildings: Building[];
  selectedBuildingId: string;
  onSelectBuilding: (buildingId: string) => void;
  mapData: BuildingMap | null;
  onUpdateBedStatus: (bedId: string, status: string) => void;
}

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  buildings,
  selectedBuildingId,
  onSelectBuilding,
  mapData,
  onUpdateBedStatus,
}) => {
  const [selectedFloorId, setSelectedFloorId] = useState<string | null>(null);
  const [selectedBed, setSelectedBed] = useState<Bed | null>(null);
  const [selectedRoomNumber, setSelectedRoomNumber] = useState<string>('');
  
  const roomGridRef = useRef<HTMLDivElement>(null);

  const activeFloor = mapData && mapData.floors.length > 0
    ? (selectedFloorId ? mapData.floors.find((f) => f.floorId === selectedFloorId) || mapData.floors[0] : mapData.floors[0])
    : null;

  const getRoomBadgeClass = (status: string) => {
    switch (status) {
      case 'AVAILABLE': return 'available';
      case 'PARTIALLY_OCCUPIED': return 'partially_occupied';
      case 'FULLY_OCCUPIED': return 'fully_occupied';
      case 'MAINTENANCE': return 'maintenance';
      default: return 'available';
    }
  };

  const getBedColor = (status: string) => {
    switch (status) {
      case 'AVAILABLE': return '#10b981';
      case 'OCCUPIED': return '#ef4444';
      case 'MAINTENANCE': return '#f59e0b';
      case 'BLOCKED': return '#6b7280';
      default: return '#10b981';
    }
  };

  const getBuildingByCode = (code: string) => buildings.find((b) => b.code === code);

  const blockA = getBuildingByCode('BLD-A');
  const blockB = getBuildingByCode('BLD-B');
  const blockC = getBuildingByCode('BLD-C');
  const blockD = getBuildingByCode('BLD-D');
  const mainOffice = getBuildingByCode('MAIN-OFFICE');

  const blocks = [
    { name: 'Block A', code: 'BLD-A', building: blockA, theme: { border: '#818cf8', bg: 'rgba(129, 140, 248, 0.08)', badge: '#a5b4fc', text: '#c7d2fe' } },
    { name: 'Block B', code: 'BLD-B', building: blockB, theme: { border: '#34d399', bg: 'rgba(52, 211, 153, 0.08)', badge: '#6ee7b7', text: '#a7f3d0' } },
    { name: 'Block C', code: 'BLD-C', building: blockC, theme: { border: '#fb923c', bg: 'rgba(251, 146, 60, 0.08)', badge: '#fdba74', text: '#ffedd5' } },
    { name: 'Block D', code: 'BLD-D', building: blockD, theme: { border: '#f472b6', bg: 'rgba(244, 114, 182, 0.08)', badge: '#fbcfe8', text: '#fce7f3' } },
  ];

  const handleFloorClick = (buildingId: string, floorNumber: number) => {
    if (selectedBuildingId !== buildingId) {
      onSelectBuilding(buildingId);
    }
    
    // Find matching floor in mapData if currently loaded building, or auto-set after load
    if (mapData && mapData.buildingId === buildingId) {
      const match = mapData.floors.find((f) => f.floorNumber === floorNumber);
      if (match) {
        setSelectedFloorId(match.floorId);
      }
    }
    
    // Scroll down to room canvas
    setTimeout(() => {
      roomGridRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

      {/* 1. VISUAL CAMPUS BUILDING OVERVIEW SCHEMATIC (Interactive Block & Floor Buttons) */}
      <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '14px' }}>
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Compass size={22} color="var(--primary-color)" /> Campus Architectural Layout Overview
            </h2>
            <span style={{ fontSize: '0.825rem', color: 'var(--text-secondary)' }}>
              Click any <strong>Floor button</strong> below (Floor 1-4) to immediately view floor-wise rooms (101-106, 201-206, 301-306, 401-406).
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '0.8rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#10b981' }}></span>
              <span>Available</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#f59e0b' }}></span>
              <span>Partial / Maint.</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#ef4444' }}></span>
              <span>Occupied</span>
            </div>
          </div>
        </div>

        {/* 4 Block Towers Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
          {blocks.map((blk) => {
            const isBlockSelected = mapData?.buildingCode === blk.code;
            return (
              <div
                key={blk.code}
                style={{
                  border: `2px solid ${isBlockSelected ? 'var(--primary-color)' : blk.theme.border}`,
                  borderRadius: '16px',
                  background: isBlockSelected ? 'rgba(59, 130, 246, 0.15)' : blk.theme.bg,
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  boxShadow: isBlockSelected ? '0 0 16px rgba(59, 130, 246, 0.4)' : 'none',
                }}
              >
                {/* Block Header */}
                <button
                  onClick={() => blk.building && onSelectBuilding(blk.building.id)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    textAlign: 'center',
                    cursor: 'pointer',
                    width: '100%',
                  }}
                >
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: blk.theme.badge }}>{blk.name}</h3>
                  <span style={{ fontSize: '0.75rem', color: blk.theme.text, fontWeight: 600 }}>
                    4 floors · own lift
                  </span>
                </button>

                {/* 4 Clickable Floor Buttons (Floor 4 down to Floor 1) */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {[4, 3, 2, 1].map((floorNum) => {
                    const isFloorActive = isBlockSelected && activeFloor?.floorNumber === floorNum;
                    const roomRange = `${floorNum}01 - ${floorNum}06`;

                    return (
                      <button
                        key={floorNum}
                        onClick={() => blk.building && handleFloorClick(blk.building.id, floorNum)}
                        style={{
                          padding: '12px 8px',
                          borderRadius: '10px',
                          background: isFloorActive ? 'var(--primary-color)' : 'var(--bg-primary)',
                          border: isFloorActive ? '1px solid #ffffff' : '1px solid var(--border-color)',
                          color: isFloorActive ? '#ffffff' : 'var(--text-primary)',
                          cursor: 'pointer',
                          textAlign: 'center',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transition: 'transform 0.15s ease, background 0.2s ease',
                          boxShadow: isFloorActive ? '0 4px 12px rgba(59, 130, 246, 0.5)' : 'none',
                        }}
                        onMouseEnter={(e) => {
                          if (!isFloorActive) e.currentTarget.style.background = 'var(--bg-hover)';
                          e.currentTarget.style.transform = 'translateY(-2px)';
                        }}
                        onMouseLeave={(e) => {
                          if (!isFloorActive) e.currentTarget.style.background = 'var(--bg-primary)';
                          e.currentTarget.style.transform = 'translateY(0)';
                        }}
                      >
                        <span style={{ fontSize: '0.95rem', fontWeight: 800 }}>
                          Floor {floorNum}
                        </span>
                        <span style={{ fontSize: '0.725rem', opacity: 0.9, fontWeight: 600 }}>
                          Rooms {roomRange} (6 rooms)
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Ground Floor Bar (Shared Amenities & Main Office) */}
        <button
          onClick={() => mainOffice && onSelectBuilding(mainOffice.id)}
          style={{
            background: mapData?.buildingCode === 'MAIN-OFFICE' ? 'rgba(245, 158, 11, 0.3)' : 'rgba(245, 158, 11, 0.12)',
            border: '2px solid #f59e0b',
            borderRadius: '14px',
            padding: '16px 24px',
            textAlign: 'center',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            transition: 'all 0.2s ease',
            width: '100%',
          }}
        >
          <Building2 size={22} color="#fbbf24" />
          <div>
            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#fef3c7' }}>
              Ground Floor — Main Office Building & Campus Amenities
            </div>
            <div style={{ fontSize: '0.8rem', color: '#fde68a', marginTop: '2px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '16px' }}>
              <span><Dumbbell size={14} style={{ display: 'inline', verticalAlign: 'middle' }} /> Campus Fitness Gym</span>
              <span>•</span>
              <span><Utensils size={14} style={{ display: 'inline', verticalAlign: 'middle' }} /> Central Mess & Kitchen</span>
              <span>•</span>
              <span>Shared by all blocks</span>
            </div>
          </div>
        </button>
      </div>

      {/* 2. DYNAMIC ROOM & BED GRID DRILLDOWN */}
      <div ref={roomGridRef}>
        {mapData ? (
          <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px', borderBottom: '1px solid var(--border-color)', paddingBottom: '14px' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {mapData.buildingName} ({mapData.buildingCode}) — {activeFloor?.floorName || 'Floor Details'}
                </h2>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  Occupancy: {mapData.stats.occupancyPercentage}% ({mapData.stats.occupiedBeds} / {mapData.stats.totalBeds} Beds Occupied)
                </span>
              </div>

              {/* Floor Filter Tabs */}
              <div style={{ display: 'flex', gap: '8px', overflowX: 'auto' }}>
                {mapData.floors.map((floor) => {
                  const isSelected = activeFloor?.floorId === floor.floorId;
                  const roomRange = floor.floorNumber > 0 ? `Rooms ${floor.floorNumber}01 - ${floor.floorNumber}06` : 'Main Office';
                  return (
                    <button
                      key={floor.floorId}
                      onClick={() => setSelectedFloorId(floor.floorId)}
                      className="btn"
                      style={{
                        background: isSelected ? 'var(--primary-color)' : 'var(--bg-hover)',
                        color: '#ffffff',
                        fontSize: '0.8rem',
                        padding: '8px 14px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                      }}
                    >
                      <span><Layers size={14} style={{ display: 'inline', verticalAlign: 'middle' }} /> {floor.floorName}</span>
                      <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>{roomRange}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Floor Rooms Grid */}
            {activeFloor && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px', marginTop: '10px' }}>
                {activeFloor.rooms.map((room) => (
                  <div key={room.roomId} className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px', background: 'var(--bg-primary)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--primary-color)' }}>Room {room.roomNumber}</span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>({room.roomType})</span>
                      </div>
                      <span className={`status-badge ${getRoomBadgeClass(room.status)}`}>
                        {room.status.replace('_', ' ')}
                      </span>
                    </div>

                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                      <span>Monthly Rent: <strong>₹{room.monthlyRent.toLocaleString()}</strong></span>
                      <span>Capacity: {room.capacity} Beds</span>
                    </div>

                    {/* Bed Items */}
                    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(room.capacity, 2)}, 1fr)`, gap: '10px' }}>
                      {room.beds.map((bed) => {
                        const bedBg = getBedColor(bed.status);
                        return (
                          <div
                            key={bed.id}
                            onClick={() => {
                              setSelectedBed(bed);
                              setSelectedRoomNumber(room.roomNumber);
                            }}
                            style={{
                              padding: '12px',
                              borderRadius: '8px',
                              background: 'var(--bg-secondary)',
                              border: `1.5px solid ${bedBg}`,
                              cursor: 'pointer',
                              transition: 'transform 0.2s ease',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '6px',
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.03)')}
                            onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>{bed.bedNumber}</span>
                              <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: bedBg }}></span>
                            </div>

                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                              {bed.status === 'OCCUPIED' ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#f87171', fontWeight: 600 }}>
                                  <UserCheck size={14} /> {bed.currentStudentRollNumber || 'Occupied'}
                                </div>
                              ) : (
                                <div style={{ color: '#34d399', fontWeight: 500 }}>
                                  {bed.status}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </div>

      {/* Bed Status Action Modal */}
      {selectedBed && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div className="glass-panel" style={{ width: '420px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Bed {selectedBed.bedCode}</h3>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Room {selectedRoomNumber}</span>
              </div>
              <button onClick={() => setSelectedBed(null)} className="btn btn-secondary" style={{ padding: '4px 8px' }}>✕</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.875rem' }}>
              <div><strong>Status:</strong> <span className={`status-badge ${selectedBed.status.toLowerCase()}`}>{selectedBed.status}</span></div>
              {selectedBed.currentStudentRollNumber && (
                <div><strong>Current Resident:</strong> Roll #{selectedBed.currentStudentRollNumber}</div>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>Update Bed Status:</span>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  disabled={selectedBed.status === 'OCCUPIED'}
                  onClick={() => {
                    onUpdateBedStatus(selectedBed.id, 'AVAILABLE');
                    setSelectedBed(null);
                  }}
                  className="btn btn-secondary"
                  style={{ flex: 1, fontSize: '0.75rem' }}
                >
                  <CheckCircle2 size={14} color="#34d399" /> Available
                </button>
                <button
                  disabled={selectedBed.status === 'OCCUPIED'}
                  onClick={() => {
                    onUpdateBedStatus(selectedBed.id, 'MAINTENANCE');
                    setSelectedBed(null);
                  }}
                  className="btn btn-secondary"
                  style={{ flex: 1, fontSize: '0.75rem' }}
                >
                  <Wrench size={14} color="#fbbf24" /> Maintenance
                </button>
                <button
                  disabled={selectedBed.status === 'OCCUPIED'}
                  onClick={() => {
                    onUpdateBedStatus(selectedBed.id, 'BLOCKED');
                    setSelectedBed(null);
                  }}
                  className="btn btn-secondary"
                  style={{ flex: 1, fontSize: '0.75rem' }}
                >
                  <Ban size={14} color="#9ca3af" /> Blocked
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
