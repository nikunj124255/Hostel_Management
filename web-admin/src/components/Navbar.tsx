import React, { useState, useEffect, useRef } from 'react';
import { UserProfile, Building } from '../types';
import { Search, Bell, LogOut, Clock, ChevronDown, ShieldCheck } from 'lucide-react';

interface NavbarProps {
  user: UserProfile | null;
  buildings: Building[];
  selectedBuildingId: string;
  onSelectBuilding: (id: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  searchQuery,
  onSearchChange,
  onLogout,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const controlsRef = useRef<HTMLDivElement>(null);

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
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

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
      {/* Search Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '10px',
          padding: '9px 14px',
          width: '100%',
          maxWidth: '360px',
        }}
      >
        <Search size={17} color="#64748b" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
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
      </div>

      {/* Redesigned Top-Right Controls */}
      <div
        ref={controlsRef}
        style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '10px' }}
      >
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
                System Status
              </div>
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
