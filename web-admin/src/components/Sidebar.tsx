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
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  onSelectTab: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onSelectTab }) => {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
    { id: 'buildings', label: 'Buildings & Rooms', icon: Building2 },
    { id: 'allocations', label: 'Bed Allocation', icon: BedDouble },
    { id: 'students', label: 'Students', icon: Users },
    { id: 'billing', label: 'Billing & Payments', icon: Wallet },
    { id: 'mess', label: 'Mess Facility', icon: Utensils },
    { id: 'complaints', label: 'Complaints & Maintenance', icon: ClipboardList },
    { id: 'visitors', label: 'Visitor Management', icon: UserCheck },
    { id: 'leaves', label: 'Leave Management', icon: CalendarCheck },
    { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings & Roles', icon: Settings },
  ];

  return (
    <aside
      style={{
        width: '256px',
        minHeight: '100vh',
        background: '#ffffff',
        borderRight: '1px solid #e5e7eb',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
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
            Hostel
          </span>
          <span style={{ color: '#1d4ed8', fontWeight: 600, fontSize: '0.85rem' }}>
            Manager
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
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
};
