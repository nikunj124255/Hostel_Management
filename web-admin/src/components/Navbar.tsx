import React, { useState, useEffect, useRef } from 'react';
import { UserProfile, Building } from '../types';
import { Search, Bell, LogOut, Clock, ChevronDown, ShieldCheck, Building2, X } from 'lucide-react';
import { LanguageTogglePill, useLanguage } from '../i18n/LanguageContext';

interface NavbarProps {
  user: UserProfile | null;
  activeTab: string;
  buildings: Building[];
  selectedBuildingId: string;
  onSelectBuilding: (id: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onLogout: () => void;
  pendingPortalCount?: number;
  onOpenStudentPortal?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  activeTab,
  buildings,
  searchQuery,
  onSearchChange,
  onLogout,
  pendingPortalCount = 0,
  onOpenStudentPortal,
}) => {
  const { t } = useLanguage();
  const [now, setNow] = useState(() => new Date());
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showPredictions, setShowPredictions] = useState(false);
  const controlsRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (controlsRef.current && !controlsRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
        setShowProfileMenu(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowPredictions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const showBuildingSearch = activeTab === 'buildings';
  const predictions = showBuildingSearch
    ? buildings
        .filter((b) => {
          const q = searchQuery.trim().toLowerCase();
          if (!q) return true;
          return (
            b.name.toLowerCase().includes(q) ||
            b.code.toLowerCase().includes(q) ||
            (b.buildingType || '').toLowerCase().includes(q)
          );
        })
        .slice(0, 6)
    : [];

  const formattedDate = now.toLocaleDateString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const formattedTime = now.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const initials = user
    ? `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || 'SA'
    : 'SA';

  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() : 'System Admin';

  const hour = now.getHours();
  const timeGreeting = hour < 12 ? t('greeting.morning') : hour < 17 ? t('greeting.afternoon') : t('greeting.evening');
  const displayName = `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'User';

  return (
    <header
      style={{
        height: '72px',
        background: '#ffffff',
        borderBottom: '1px solid #e5e7eb',
        padding: '0 28px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px',
        flexShrink: 0,
      }}
    >
      {/* Search Bar on Buildings tab; Greeting to User Name on all other tabs */}
      {showBuildingSearch ? (
        <div
          ref={searchRef}
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: '430px',
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setShowPredictions(false);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: '#f8fafc',
              border: '1px solid #cbd5e1',
              borderRadius: '10px',
              padding: '4px 4px 4px 12px',
              width: '100%',
            }}
          >
            <Search size={16} color="#64748b" style={{ flexShrink: 0 }} />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setShowPredictions(true)}
              onChange={(e) => {
                onSearchChange(e.target.value);
                setShowPredictions(true);
              }}
              placeholder="Search buildings..."
              style={{
                background: 'transparent',
                border: 'none',
                outline: 'none',
                color: '#111827',
                fontSize: '0.875rem',
                width: '100%',
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  setShowPredictions(true);
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#64748b',
                  display: 'flex',
                  alignItems: 'center',
                  padding: '2px',
                }}
              >
                <X size={14} />
              </button>
            )}
            <button
              type="submit"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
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
              <Search size={13} /> {t('common.search')}
            </button>
          </form>

          {/* Prediction Pop-Down with Building Icons */}
          {showPredictions && predictions.length > 0 && (
            <div
              style={{
                position: 'absolute',
                top: '46px',
                left: 0,
                right: 0,
                background: '#ffffff',
                border: '1px solid #e5e7eb',
                borderRadius: '12px',
                boxShadow: '0 14px 36px rgba(15, 23, 42, 0.14)',
                padding: '6px',
                zIndex: 70,
                display: 'flex',
                flexDirection: 'column',
                gap: '2px',
                maxHeight: '280px',
                overflowY: 'auto',
              }}
            >
              {predictions.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    onSearchChange(b.name);
                    setShowPredictions(false);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    textAlign: 'left',
                    width: '100%',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#eff6ff';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  {b.photoUrl ? (
                    <img
                      src={b.photoUrl}
                      alt={b.name}
                      style={{
                        width: '32px',
                        height: '26px',
                        borderRadius: '6px',
                        objectFit: 'cover',
                        border: '1px solid #d1d5db',
                        flexShrink: 0,
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '32px',
                        height: '26px',
                        borderRadius: '6px',
                        background: '#eff6ff',
                        border: '1px solid #bfdbfe',
                        color: '#1d4ed8',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Building2 size={15} />
                    </div>
                  )}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {b.name}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: '#6b7280' }}>
                      {b.code} • {b.totalRooms} Rooms • {b.availableBeds} Free Beds
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '7px 14px',
              borderRadius: '12px',
              background: '#eff6ff',
              border: '1px solid #dbeafe',
              color: '#1e3a8a',
              fontSize: '0.9rem',
              fontWeight: 600,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            <span>{timeGreeting},</span>
            <span style={{ fontWeight: 800, color: '#1d4ed8' }}>{displayName}</span>
          </div>
        </div>
      )}

      {/* Redesigned Top-Right Controls */}
      <div
        ref={controlsRef}
        style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '10px' }}
      >
        <LanguageTogglePill compact />

        {/* Live Date & Time Pill */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '7px 14px',
            borderRadius: '9999px',
            background: '#eff6ff',
            border: '1px solid #dbeafe',
            color: '#1e3a8a',
            fontSize: '0.78rem',
            fontWeight: 600,
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
          }}
        >
          <Clock size={14} color="#1d4ed8" />
          <span>{formattedDate}</span>
          <span style={{ color: '#93c5fd' }}>|</span>
          <span style={{ color: '#1d4ed8', fontWeight: 700 }}>{formattedTime}</span>
        </div>

        {/* Notification Bell Toggle */}
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            title="Notifications"
            onClick={() => {
              setShowNotifications((prev) => !prev);
              setShowProfileMenu(false);
            }}
            style={{
              position: 'relative',
              width: '38px',
              height: '38px',
              borderRadius: '9999px',
              background: showNotifications ? '#eff6ff' : '#f8fafc',
              border: `1px solid ${showNotifications ? '#bfdbfe' : '#e2e8f0'}`,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: showNotifications ? '#1d4ed8' : '#334155',
              transition: 'all 0.15s ease',
            }}
          >
            <Bell size={18} strokeWidth={2} />
            <span
              style={{
                position: 'absolute',
                top: '7px',
                right: '8px',
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: '#ef4444',
                border: '1.5px solid #ffffff',
              }}
            />
          </button>

          {showNotifications && (
            <div
              style={{
                position: 'absolute',
                top: '46px',
                right: 0,
                width: '280px',
                background: '#ffffff',
                border: '1px solid #e5e7eb',
                borderRadius: '14px',
                boxShadow: '0 14px 36px rgba(15, 23, 42, 0.14)',
                padding: '14px',
                zIndex: 60,
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#111827', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' }}>
                Notifications &amp; Status
              </div>
              {pendingPortalCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setShowNotifications(false);
                    onOpenStudentPortal?.();
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '9px 10px',
                    borderRadius: '10px',
                    border: '1px solid #93c5fd',
                    background: '#eff6ff',
                    color: '#1e3a8a',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  🔔 {pendingPortalCount} new student portal request{pendingPortalCount > 1 ? 's' : ''} awaiting approval →
                </button>
              )}
              <div style={{ fontSize: '0.78rem', color: '#475569', lineHeight: 1.45 }}>
                • Auto-save persistence is active. All student &amp; bed assignments are saved to disk.
              </div>
              <div style={{ fontSize: '0.78rem', color: '#475569', lineHeight: 1.45 }}>
                • Write access is locked to <strong>ADMIN</strong> only.
              </div>
            </div>
          )}
        </div>

        {/* Unified User Profile & Logout Toggle */}
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => {
              setShowProfileMenu((prev) => !prev);
              setShowNotifications(false);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '9px',
              padding: '4px 12px 4px 5px',
              borderRadius: '9999px',
              background: showProfileMenu ? '#eff6ff' : '#ffffff',
              border: `1px solid ${showProfileMenu ? '#bfdbfe' : '#e2e8f0'}`,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <div
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '50%',
                background: '#1d4ed8',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '0.74rem',
                letterSpacing: '0.03em',
              }}
            >
              {initials}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.1 }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#111827' }}>
                {fullName}
              </span>
              <span style={{ fontSize: '0.64rem', fontWeight: 600, color: '#1d4ed8' }}>
                {user?.role || 'ADMIN'}
              </span>
            </div>
            <ChevronDown size={15} color="#64748b" />
          </button>

          {showProfileMenu && (
            <div
              style={{
                position: 'absolute',
                top: '46px',
                right: 0,
                width: '230px',
                background: '#ffffff',
                border: '1px solid #e5e7eb',
                borderRadius: '14px',
                boxShadow: '0 14px 36px rgba(15, 23, 42, 0.14)',
                padding: '10px',
                zIndex: 60,
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#111827' }}>{fullName}</div>
                <div style={{ fontSize: '0.74rem', color: '#6b7280', marginTop: '1px' }}>
                  {user?.email || 'admin@greenview.com'}
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '5px', padding: '2px 8px', borderRadius: '9999px', background: '#eff6ff', color: '#1d4ed8', fontSize: '0.68rem', fontWeight: 700 }}>
                  <ShieldCheck size={11} /> {user?.role || 'ADMIN'}
                </div>
              </div>

              <button
                type="button"
                onClick={onLogout}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  width: '100%',
                  padding: '9px 10px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#fef2f2',
                  color: '#dc2626',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <LogOut size={15} /> Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
