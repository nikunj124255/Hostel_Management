import React, { useState, useMemo, useEffect } from 'react';
import { api } from '../services/api';
import { useLanguage } from '../i18n/LanguageContext';
import { Utensils, Coffee, Sun, Cookie, Moon, Search, Pencil, RotateCcw, Check, X, Clock, Calendar } from 'lucide-react';

export interface MessDayMenu {
  dayNumber: number;
  dayLabel: string;
  breakfast: string;
  lunch: string;
  eveningSnacks: string;
  dinner: string;
}

const DEFAULT_MESS_MENU: MessDayMenu[] = [
  {
    dayNumber: 1,
    dayLabel: 'Monday Day 1',
    breakfast: 'Dal Paratha, Tea & Milk, Achar, Chutney, Corn Flakes',
    lunch: 'Kadi Pakoda, Hing Jeera Aloo, Jeera Rice, Roti, Salad',
    eveningSnacks: 'Cole Slaw Sandwich',
    dinner: 'Dal Panchmel, Baigan Bharta, Corn Peas Pulao',
  },
  {
    dayNumber: 2,
    dayLabel: 'Tuesday Day 2',
    breakfast: 'Wada, Two Chutneys, Tea, Milk, Bread, Butter, Corn Flakes',
    lunch: 'Rajma Raseela, Corn, Aloo Badi, Raita, Plain Rice, Roti',
    eveningSnacks: 'Aloo Patties, Ketchup, Tea',
    dinner: 'Masoor Dal, Mix Veg, Jeera Rice, Roti, Salad, Gulab Jamun',
  },
  {
    dayNumber: 3,
    dayLabel: 'Wednesday Day 3',
    breakfast: 'Aloo Paratha, Curd, Tea, Milk, Achar, Corn Flakes',
    lunch: 'Moong Dal Tadka, Arbi Aloo Masala, Jeera Pulao, Raita',
    eveningSnacks: 'Veg Cutlets',
    dinner: 'Urad Chilka, Paneer Butter Masala, Murg Makhani, Rice, Roti',
  },
  {
    dayNumber: 4,
    dayLabel: 'Thursday Day 4',
    breakfast: 'Idli with Sambhar, Tea, Milk, Tomato Chutney, Corn Flakes',
    lunch: 'Poori, Chole, Khata Meetha Kadu, Rice, Salad, Chanch',
    eveningSnacks: 'Samosa',
    dinner: 'Masoor Dal, Palak Makai, Plain Rice, Roti, Salad, Suji Halwa',
  },
  {
    dayNumber: 5,
    dayLabel: 'Friday Day 5',
    breakfast: 'Methi Paratha, Tea, Milk, Achar, Chutney, Corn Flakes',
    lunch: 'Mix Dal Tadka, Dum Aloo, Hing Jeera Pulao, Raita',
    eveningSnacks: 'French Fries',
    dinner: 'Egg Curry, Paneer Bhurji, Chana Malka Dal, Plain Rice, Roti',
  },
  {
    dayNumber: 6,
    dayLabel: 'Saturday Day 6',
    breakfast: 'Pav Bhaji, Tea, Milk, Onion, Butter, Corn Flakes',
    lunch: 'Veg Biryani, Raita, Punjabi Dal, Roti, Salad',
    eveningSnacks: 'Macaroni, Tea',
    dinner: 'Mix Dal, Lauki Kofta, Jeera Rice, Roti, Jalebi',
  },
  {
    dayNumber: 7,
    dayLabel: 'Sunday Day 7',
    breakfast: 'Seviyan Upma, Bread Butter, Chutney, Tea, Milk, Corn Flakes',
    lunch: 'Chole, Bhature, Rice, Raita, Ring Onion, Masala Chanch',
    eveningSnacks: 'Aloo Tikki Chat',
    dinner: 'Chicken Lababdaar, Paneer Do Piyaza, Plain Rice, Roti, Salad',
  },
  {
    dayNumber: 8,
    dayLabel: 'Monday Day 8',
    breakfast: 'Bread Omelette, Aloo Sandwich, Tomato Ketchup, Corn Flakes',
    lunch: 'Tadka Moong Dal, Mattar Aloo, Plain Rice, Roti, Raita',
    eveningSnacks: 'Mix Veg Pakoda',
    dinner: 'Dal Makhanni, Mattar Aloo, Plain Rice, Roti',
  },
  {
    dayNumber: 9,
    dayLabel: 'Tuesday Day 9',
    breakfast: 'Lobiyan Dal Paratha, Curd, Chutney, Tea, Milk, Corn Flakes',
    lunch: 'Kale Chana, Aloo Capsicum Masala, Plain Rice, Roti, Raita, Salad',
    eveningSnacks: 'Aloo Papdi Chaat, Tea',
    dinner: 'Chilly Mushroom, Fried Rice, Lauki Chana Dal, Roti, Kesari Kheer',
  },
  {
    dayNumber: 10,
    dayLabel: 'Wednesday Day 10',
    breakfast: 'Uttapam with Sambhar, Tea, Milk, Tomato Chutney, Corn Flakes',
    lunch: 'Tor Dal, Chatpate Aloo Dhaniya, Plain Rice, Missi Roti',
    eveningSnacks: 'Maggi, Tea',
    dinner: 'Chicken Curry, Paneer Tawa Khurchan Do Piyaza, Plain Rice, Roti, Salad',
  },
  {
    dayNumber: 11,
    dayLabel: 'Thursday Day 11',
    breakfast: 'Poha Masala, Tomato Ketchup, Tea, Milk, Achar, Curd, Corn Flakes',
    lunch: 'Methi Aloo, Hing Dal Tadka, Plain Rice, Roti, Salad',
    eveningSnacks: 'Veg Noodles, Tea',
    dinner: 'Veg Kofta, Dal Mix, Plain Rice, Roti, Salad, Shahi Tukda',
  },
  {
    dayNumber: 12,
    dayLabel: 'Friday Day 12',
    breakfast: 'Chole Kulche, Onion, Achar, Tea, Milk, Corn Flakes',
    lunch: 'Subz Soya Biryani, Raita, Dal Tadka, Roti, Salad',
    eveningSnacks: 'Ragda Patties, Tea',
    dinner: 'Egg Bhurji, Paneer Kadhai, Plain Rice, Roti, Salad',
  },
  {
    dayNumber: 13,
    dayLabel: 'Saturday Day 13',
    breakfast: 'Poori Bhaji, Tea, Milk, Achar, Corn Flakes',
    lunch: 'Methi Mattar Corn, Lasooni Dal, Plain Rice, Roti, Raita, Salad',
    eveningSnacks: 'Bread Pakoda, Chutney, Tea',
    dinner: 'Sarso Ka Saag, Dal Dhaba, Plain Rice, Besan Roti, Fruit Custard',
  },
  {
    dayNumber: 14,
    dayLabel: 'Sunday Day 14',
    breakfast: 'Mix Paratha, Achar, Tea, Milk, Corn Flakes',
    lunch: 'Yellow Dal, Kathal Masala, Tadka, Rice, Roti, Raita',
    eveningSnacks: 'Vada Pav, Tea',
    dinner: 'Chicken Dumpukht, Paneer Handi, Masoor Malka Dal, Rice, Roti',
  },
  {
    dayNumber: 15,
    dayLabel: 'Monday Day 15',
    breakfast: 'Sev Bhaji with Plain Paratha, Tea, Milk, Achar, Corn Flakes',
    lunch: 'Chole, Bhature, Rice, Raita, Ring Onion, Masala Chanch',
    eveningSnacks: 'Burger, Tea',
    dinner: 'Palak Kofta, Mix Dal, Veg Pulao, Roti',
  },
];

const STORAGE_KEY = 'greenview_mess_menu_v1';

export const MessMenuPage: React.FC<{ readOnly?: boolean }> = ({ readOnly = false }) => {
  const { t } = useLanguage();
  const tAdmin = (key: Parameters<typeof t>[0], enFallback: string) => (readOnly ? enFallback : t(key, enFallback));
  const [menu, setMenu] = useState<MessDayMenu[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_MESS_MENU;
  });

  const [weekFilter, setWeekFilter] = useState<'ALL' | 'WEEK1' | 'WEEK2'>('ALL');
  const [dishQuery, setDishQuery] = useState('');
  const [editingDay, setEditingDay] = useState<MessDayMenu | null>(null);
  const [scheduleInfo, setScheduleInfo] = useState<{
    serverDateTimeFormatted: string;
    currentDayNumber: number;
    currentDayLabel: string;
    upcomingMeal: {
      dayLabel: string;
      date: string;
      mealType: string;
      timeRange: string;
      items: string;
      isServingNow: boolean;
      isTomorrow: boolean;
    };
  } | null>(null);

  const loadSchedule = async () => {
    try {
      const res = await api.get('/mess/schedule');
      if (res.data?.fullMenu?.length) {
        setMenu(res.data.fullMenu);
      }
      setScheduleInfo({
        serverDateTimeFormatted: res.data.serverDateTimeFormatted,
        currentDayNumber: res.data.currentDayNumber,
        currentDayLabel: res.data.currentDayLabel,
        upcomingMeal: res.data.upcomingMeal,
      });
    } catch (err) {
      console.error('Failed to load mess schedule from backend:', err);
    }
  };

  useEffect(() => {
    loadSchedule();
  }, []);

  const filteredMenu = useMemo(() => {
    return menu.filter((item) => {
      if (weekFilter === 'WEEK1' && item.dayNumber > 7) return false;
      if (weekFilter === 'WEEK2' && item.dayNumber < 8) return false;
      const q = dishQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        item.dayLabel.toLowerCase().includes(q) ||
        item.breakfast.toLowerCase().includes(q) ||
        item.lunch.toLowerCase().includes(q) ||
        item.eveningSnacks.toLowerCase().includes(q) ||
        item.dinner.toLowerCase().includes(q)
      );
    });
  }, [menu, weekFilter, dishQuery]);

  const handleSaveDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDay) return;
    try {
      await api.put(`/mess/menu/${editingDay.dayNumber}`, {
        breakfast: editingDay.breakfast,
        lunch: editingDay.lunch,
        eveningSnacks: editingDay.eveningSnacks,
        dinner: editingDay.dinner,
      });
    } catch (err) {
      console.error('Failed to sync menu edit to backend:', err);
    }
    const updated = menu.map((d) => (d.dayNumber === editingDay.dayNumber ? editingDay : d));
    setMenu(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setEditingDay(null);
    loadSchedule();
  };

  const handleResetMenu = () => {
    setMenu(DEFAULT_MESS_MENU);
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px', color: '#111827' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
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
            <Utensils size={22} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.65rem', fontWeight: 700, color: '#111827', lineHeight: 1.2 }}>
              {tAdmin('mess.title', 'Mess Menu')}
            </h2>
            <p style={{ fontSize: '0.875rem', color: '#6b7280', marginTop: '2px' }}>
              15-Day Rotational Mess Proposal Menu • Effective Date: 12/10/2026
            </p>
          </div>
        </div>

        {!readOnly && (
          <button
            type="button"
            onClick={handleResetMenu}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '9px 16px',
              borderRadius: '10px',
              border: '1px solid #d1d5db',
              background: '#ffffff',
              color: '#374151',
              fontWeight: 600,
              fontSize: '0.84rem',
              cursor: 'pointer',
            }}
          >
            <RotateCcw size={15} /> Reset Proposal Menu
          </button>
        )}
      </div>

      {/* Upcoming Food & Backend Calendar Banner */}
      {scheduleInfo && (
        <div
          style={{
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            borderRadius: '14px',
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span
                style={{
                  padding: '3px 10px',
                  borderRadius: '9999px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  background: scheduleInfo.upcomingMeal.isServingNow ? '#10b981' : '#1d4ed8',
                  color: '#ffffff',
                }}
              >
                {scheduleInfo.upcomingMeal.isServingNow
                  ? 'SERVING NOW'
                  : scheduleInfo.upcomingMeal.isTomorrow
                  ? 'UPCOMING TOMORROW'
                  : 'UPCOMING MEAL'}
              </span>
              <span style={{ fontSize: '1rem', fontWeight: 700, color: '#111827' }}>
                {scheduleInfo.upcomingMeal.mealType}
              </span>
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#1d4ed8', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Clock size={14} /> {scheduleInfo.upcomingMeal.timeRange}
              </span>
            </div>
            <div style={{ fontSize: '0.88rem', color: '#1e293b', fontWeight: 500 }}>
              {scheduleInfo.upcomingMeal.items}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3px', fontSize: '0.78rem', color: '#334155' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 700 }}>
              <Calendar size={14} color="#1d4ed8" /> {scheduleInfo.serverDateTimeFormatted}
            </span>
            <span style={{ color: '#1d4ed8', fontWeight: 600 }}>
              Active Cycle: {scheduleInfo.currentDayLabel}
            </span>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '14px',
          border: '1px solid #e5e7eb',
          padding: '14px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
        }}
      >
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {(
            [
              { id: 'ALL', label: 'All 15 Days' },
              { id: 'WEEK1', label: 'Days 1 – 7' },
              { id: 'WEEK2', label: 'Days 8 – 15' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setWeekFilter(tab.id)}
              style={{
                padding: '7px 14px',
                borderRadius: '8px',
                border: `1px solid ${weekFilter === tab.id ? '#1d4ed8' : '#e5e7eb'}`,
                background: weekFilter === tab.id ? '#1d4ed8' : '#f9fafb',
                color: weekFilter === tab.id ? '#ffffff' : '#374151',
                fontWeight: 600,
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: '#f3f4f6',
            border: '1px solid #e5e7eb',
            borderRadius: '10px',
            padding: '7px 12px',
            width: '100%',
            maxWidth: '300px',
          }}
        >
          <Search size={16} color="#6b7280" />
          <input
            type="text"
            value={dishQuery}
            onChange={(e) => setDishQuery(e.target.value)}
            placeholder="Search dish or day..."
            style={{
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: '#111827',
              fontSize: '0.84rem',
              width: '100%',
            }}
          />
        </div>
      </div>

      {/* 15-Day Mess Menu Table */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '14px',
          border: '1px solid #e5e7eb',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
          overflowX: 'auto',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '880px' }}>
          <thead>
            <tr style={{ background: '#eff6ff', borderBottom: '1px solid #dbeafe' }}>
              <th style={thStyle}>Day</th>
              <th style={thStyle}>
                <span style={thIconStyle}><Coffee size={14} color="#1d4ed8" /> Breakfast</span>
                <div style={mealTimeSubStyle}>07:30 AM – 09:30 AM</div>
              </th>
              <th style={thStyle}>
                <span style={thIconStyle}><Sun size={14} color="#d97706" /> Lunch</span>
                <div style={mealTimeSubStyle}>12:30 PM – 02:30 PM</div>
              </th>
              <th style={thStyle}>
                <span style={thIconStyle}><Cookie size={14} color="#059669" /> Evening Snacks</span>
                <div style={mealTimeSubStyle}>05:00 PM – 06:00 PM</div>
              </th>
              <th style={thStyle}>
                <span style={thIconStyle}><Moon size={14} color="#4f46e5" /> Dinner</span>
                <div style={mealTimeSubStyle}>07:30 PM – 09:30 PM</div>
              </th>
              {!readOnly && <th style={{ ...thStyle, textAlign: 'right' }}>Edit</th>}
            </tr>
          </thead>
          <tbody>
            {filteredMenu.map((row, idx) => {
              const isToday = scheduleInfo?.currentDayNumber === row.dayNumber;
              return (
              <tr
                key={row.dayNumber}
                style={{
                  borderBottom: idx === filteredMenu.length - 1 ? 'none' : '1px solid #f1f5f9',
                  background: isToday ? '#f0fdf4' : 'transparent',
                }}
              >
                <td style={{ ...tdStyle, whiteSpace: 'nowrap', fontWeight: 700, color: '#1d4ed8' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                    <span
                      style={{
                        display: 'inline-block',
                        padding: '4px 10px',
                        borderRadius: '8px',
                        background: isToday ? '#10b981' : '#eff6ff',
                        border: `1px solid ${isToday ? '#10b981' : '#dbeafe'}`,
                        color: isToday ? '#ffffff' : '#1d4ed8',
                        fontSize: '0.8rem',
                      }}
                    >
                      {row.dayLabel}
                    </span>
                    {isToday && (
                      <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#059669' }}>
                        ● TODAY
                      </span>
                    )}
                  </div>
                </td>
                <td style={tdStyle}>{row.breakfast}</td>
                <td style={tdStyle}>{row.lunch}</td>
                <td style={tdStyle}>{row.eveningSnacks}</td>
                <td style={tdStyle}>{row.dinner}</td>
                {!readOnly && (
                  <td style={{ ...tdStyle, textAlign: 'right' }}>
                    <button
                      type="button"
                      title={`Edit ${row.dayLabel}`}
                      onClick={() => setEditingDay({ ...row })}
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '8px',
                        border: '1px solid #dbeafe',
                        background: '#eff6ff',
                        color: '#1d4ed8',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <Pencil size={14} />
                    </button>
                  </td>
                )}
              </tr>
            );
            })}
          </tbody>
        </table>
      </div>

      {/* Edit Day Modal */}
      {!readOnly && editingDay && (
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
            onSubmit={handleSaveDay}
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '520px',
              padding: '24px',
              boxShadow: '0 20px 45px rgba(15, 23, 42, 0.22)',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e5e7eb', paddingBottom: '12px' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Edit {editingDay.dayLabel}</h3>
              <button
                type="button"
                onClick={() => setEditingDay(null)}
                style={{ background: '#f3f4f6', border: 'none', borderRadius: '8px', padding: '6px', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            {(
              [
                { key: 'breakfast', label: 'Breakfast' },
                { key: 'lunch', label: 'Lunch' },
                { key: 'eveningSnacks', label: 'Evening Snacks' },
                { key: 'dinner', label: 'Dinner' },
              ] as const
            ).map((field) => (
              <div key={field.key} style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#374151' }}>{field.label}</label>
                <textarea
                  rows={2}
                  required
                  value={editingDay[field.key]}
                  onChange={(e) => setEditingDay({ ...editingDay, [field.key]: e.target.value })}
                  style={{
                    padding: '9px 12px',
                    borderRadius: '8px',
                    border: '1px solid #d1d5db',
                    background: '#f9fafb',
                    color: '#111827',
                    fontSize: '0.85rem',
                    fontFamily: 'inherit',
                  }}
                />
              </div>
            ))}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '6px' }}>
              <button
                type="button"
                onClick={() => setEditingDay(null)}
                style={{
                  padding: '9px 16px',
                  borderRadius: '8px',
                  border: '1px solid #d1d5db',
                  background: '#ffffff',
                  color: '#374151',
                  fontWeight: 600,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 18px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#1d4ed8',
                  color: '#ffffff',
                  fontWeight: 600,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                }}
              >
                <Check size={15} /> Save Menu
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

const thStyle: React.CSSProperties = {
  padding: '14px 16px',
  fontSize: '0.8rem',
  fontWeight: 700,
  color: '#1e3a8a',
  letterSpacing: '0.01em',
};

const thIconStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
};

const mealTimeSubStyle: React.CSSProperties = {
  fontSize: '0.7rem',
  fontWeight: 600,
  color: '#2563eb',
  marginTop: '3px',
};

const tdStyle: React.CSSProperties = {
  padding: '14px 16px',
  fontSize: '0.84rem',
  color: '#334155',
  verticalAlign: 'top',
  lineHeight: 1.45,
};
