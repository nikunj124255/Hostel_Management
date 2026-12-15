import React from 'react';
import {
  LayoutGrid,
  Building2,
  BedDouble,
  Users,
  Wallet,
  Utensils,
  ClipboardList,
  UserCheck,
  CalendarCheck,
  BarChart3,
  Settings,
  Home,
  KeyRound,
  Shirt,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface SidebarProps {
  activeTab: string;
  userRole?: string;
  onSelectTab: (tab: string) => void;
  pendingPortalCount?: number;
  pendingLaundryCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  userRole = 'ADMIN',
  onSelectTab,
  pendingPortalCount = 0,
  pendingLaundryCount = 0,
}) => {
  const { t } = useLanguage();
  const allNavItems = [
    { id: 'dashboard', label: t('nav.dashboard'), icon: LayoutGrid, roles: ['ADMIN', 'SUPERVISOR', 'WARDEN', 'MESS_INCHARGE'] },
    { id: 'buildings', label: t('nav.buildings'), icon: Building2, roles: ['ADMIN', 'SUPERVISOR', 'WARDEN'] },
    { id: 'allocations', label: t('nav.allocations'), icon: BedDouble, roles: ['ADMIN'] },
    { id: 'students', label: t('nav.students'), icon: Users, roles: ['ADMIN', 'SUPERVISOR', 'WARDEN'] },
    { id: 'student-portal', label: t('nav.studentPortal'), icon: KeyRound, roles: ['ADMIN'] },
    { id: 'billing', label: t('nav.billing'), icon: Wallet, roles: ['ADMIN'] },
    { id: 'mess', label: t('nav.mess'), icon: Utensils, roles: ['ADMIN', 'SUPERVISOR', 'WARDEN', 'MESS_INCHARGE'] },
    { id: 'laundry', label: t('nav.laundry'), icon: Shirt, roles: ['ADMIN', 'SUPERVISOR', 'WARDEN'] },
    { id: 'complaints', label: t('nav.complaints'), icon: ClipboardList, roles: ['ADMIN', 'SUPERVISOR', 'WARDEN'] },
    { id: 'visitors', label: t('nav.visitors'), icon: UserCheck, roles: ['ADMIN', 'SUPERVISOR', 'WARDEN'] },
    { id: 'leaves', label: t('nav.leaves'), icon: CalendarCheck, roles: ['ADMIN', 'SUPERVISOR', 'WARDEN'] },
    { id: 'reports', label: t('nav.reports'), icon: BarChart3, roles: ['ADMIN', 'SUPERVISOR', 'WARDEN'] },
    { id: 'settings', label: t('nav.settings'), icon: Settings, roles: ['ADMIN'] },
  ];

  const navItems = allNavItems.filter((item) => item.roles.includes(userRole));

  return (
    <aside
      style={{
        width: '256px',
        height: '100vh',
        background: '#ffffff',
        borderRight: '1px solid #e5e7eb',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
        overflow: 'hidden',
      }}
    >
      {/* Brand Header */}
      <div
        style={{
          height: '72px',
          padding: '0 20px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          borderBottom: '1px solid #f1f5f9',
        }}
      >
        <div
          style={{
            width: '38px',
            height: '38px',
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
          <Home size={20} strokeWidth={2.2} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
          <span style={{ color: '#111827', fontWeight: 700, fontSize: '0.98rem' }}>
            {t('brand.hostel')}
          </span>
          <span style={{ color: '#1d4ed8', fontWeight: 600, fontSize: '0.85rem' }}>
            {t('brand.manager')}
          </span>
        </div>
      </div>

      {/* Navigation List */}
      <nav
        style={{
          display: 'flex',
          flexDirection: 'column',
          padding: '8px 12px',
          overflowY: 'auto',
        }}
      >
        {navItems.map((item, idx) => {
          const Icon = item.icon;
          const isActive =
            activeTab === item.id || (item.id === 'buildings' && activeTab === 'map');

          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '13px 12px',
                border: 'none',
                borderBottom: idx === navItems.length - 1 ? 'none' : '1px solid #f1f5f9',
                borderRadius: isActive ? '10px' : '0px',
                background: isActive ? '#eff6ff' : 'transparent',
                color: isActive ? '#1d4ed8' : '#1f2937',
                fontWeight: isActive ? 700 : 500,
                fontSize: '0.88rem',
                cursor: 'pointer',
                textAlign: 'left',
                transition: 'background 0.15s ease, color 0.15s ease',
              }}
              onMouseEnter={(e) => {
                if (!isActive) e.currentTarget.style.background = '#f8fafc';
              }}
              onMouseLeave={(e) => {
                if (!isActive) e.currentTarget.style.background = 'transparent';
              }}
            >
              <Icon
                size={18}
                color={isActive ? '#1d4ed8' : '#2563eb'}
                strokeWidth={isActive ? 2.3 : 1.9}
                style={{ flexShrink: 0 }}
              />
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }}>
                {item.label}
              </span>
              {item.id === 'student-portal' && pendingPortalCount > 0 && (
                <span
                  style={{
                    minWidth: '20px',
                    height: '20px',
                    padding: '0 6px',
                    borderRadius: '9999px',
                    background: '#ef4444',
                    color: '#ffffff',
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {pendingPortalCount}
                </span>
              )}
              {item.id === 'laundry' && pendingLaundryCount > 0 && (
                <span
                  title="Active Student Laundry Pickup Requests"
                  style={{
                    minWidth: '20px',
                    height: '20px',
                    padding: '0 6px',
                    borderRadius: '9999px',
                    background: '#2563eb',
                    color: '#ffffff',
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {pendingLaundryCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </aside>
  );
};
