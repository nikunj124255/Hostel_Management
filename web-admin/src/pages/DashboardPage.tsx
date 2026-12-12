import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { OccupancyStats, BillingSummary } from '../types';
import { Building2, CheckCircle2, AlertTriangle, Receipt, ArrowUpRight, Utensils, Clock, Calendar } from 'lucide-react';

interface MessScheduleResponse {
  serverDateTimeFormatted: string;
  currentDayNumber: number;
  currentDayLabel: string;
  upcomingMeal: {
    dayNumber: number;
    dayLabel: string;
    date: string;
    mealType: string;
    timeRange: string;
    items: string;
    isServingNow: boolean;
    isTomorrow: boolean;
  };
  todayMeals: Array<{
    mealType: string;
    timeRange: string;
    items: string;
    status: 'SERVING_NOW' | 'UPCOMING' | 'COMPLETED';
  }>;
}

interface DashboardPageProps {
  stats: OccupancyStats | null;
  billingSummary: BillingSummary | null;
  onNavigateTab: (tab: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ stats, billingSummary, onNavigateTab }) => {
  const [messSchedule, setMessSchedule] = useState<MessScheduleResponse | null>(null);

  useEffect(() => {
    const fetchMess = async () => {
      try {
        const res = await api.get<MessScheduleResponse>('/mess/schedule');
        setMessSchedule(res.data);
      } catch (err) {
        console.error('Failed to load mess schedule:', err);
      }
    };
    fetchMess();
    const timer = setInterval(fetchMess, 60000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Executive Dashboard</h2>
          <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Real-time overview of campus infrastructure & financial health</span>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Occupancy Rate</span>
            <Building2 size={20} color="var(--primary-color)" />
          </div>
          <span style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--primary-color)' }}>
            {stats?.occupancyPercentage || 0}%
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {stats?.occupiedBeds || 0} of {stats?.totalBeds || 0} beds assigned
          </span>
        </div>

        <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Available Beds</span>
            <CheckCircle2 size={20} color="#10b981" />
          </div>
          <span style={{ fontSize: '1.8rem', fontWeight: 800, color: '#059669' }}>
            {stats?.availableBeds || 0}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Ready for student check-in</span>
        </div>

        <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Total Rent Collected</span>
            <Receipt size={20} color="#10b981" />
          </div>
          <span style={{ fontSize: '1.8rem', fontWeight: 800, color: '#059669' }}>
            ₹{(billingSummary?.totalCollected || 0).toLocaleString()}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Out of ₹{(billingSummary?.totalBilled || 0).toLocaleString()} billed
          </span>
        </div>

        <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Overdue Payments</span>
            <AlertTriangle size={20} color="#ef4444" />
          </div>
          <span style={{ fontSize: '1.8rem', fontWeight: 800, color: '#dc2626' }}>
            ₹{(billingSummary?.totalOverdue || 0).toLocaleString()}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {billingSummary?.overdueInvoicesCount || 0} unpaid invoices
          </span>
        </div>
      </div>

      {/* Quick Action Navigation Panels */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
        <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Interactive Campus Map</h3>
            <button onClick={() => onNavigateTab('map')} className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.75rem' }}>
              Explore Map <ArrowUpRight size={14} />
            </button>
          </div>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Visually inspect building floors, rooms, and bed statuses with real-time color indicators.
          </p>
        </div>

        <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Bed Allocation Engine</h3>
            <button onClick={() => onNavigateTab('allocations')} className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.75rem' }}>
              Manage Allocations <ArrowUpRight size={14} />
            </button>
          </div>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Perform transactional bed assignments, room transfers, and resident check-outs safely.
          </p>
        </div>
      </div>

      {/* Upcoming Mess Food & Meal Schedule */}
      {messSchedule && (
        <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Utensils size={19} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Mess Facility &amp; Upcoming Food</h3>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Calendar size={13} color="#1d4ed8" />
                  <span>{messSchedule.serverDateTimeFormatted} • <strong>{messSchedule.currentDayLabel}</strong></span>
                </div>
              </div>
            </div>
            <button onClick={() => onNavigateTab('mess')} className="btn btn-secondary" style={{ padding: '7px 14px', fontSize: '0.78rem' }}>
              Full 15-Day Mess Menu <ArrowUpRight size={14} />
            </button>
          </div>

          {/* Highlighted Upcoming / Serving Now Meal */}
          <div style={{ padding: '14px 18px', borderRadius: '12px', background: '#eff6ff', border: '1px solid #bfdbfe', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ padding: '3px 10px', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: 700, background: messSchedule.upcomingMeal.isServingNow ? '#10b981' : '#1d4ed8', color: '#ffffff' }}>
                  {messSchedule.upcomingMeal.isServingNow
                    ? 'SERVING NOW'
                    : messSchedule.upcomingMeal.isTomorrow
                    ? 'UPCOMING TOMORROW'
                    : 'UPCOMING MEAL'}
                </span>
                <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#111827' }}>
                  {messSchedule.upcomingMeal.mealType}
                </span>
                <span style={{ fontSize: '0.8rem', color: '#1d4ed8', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <Clock size={13} /> {messSchedule.upcomingMeal.timeRange}
                </span>
              </div>
              <div style={{ fontSize: '0.88rem', color: '#1e293b', fontWeight: 500 }}>
                {messSchedule.upcomingMeal.items}
              </div>
            </div>
            <div style={{ fontSize: '0.78rem', color: '#475569', fontWeight: 600 }}>
              {messSchedule.upcomingMeal.dayLabel} ({messSchedule.upcomingMeal.date})
            </div>
          </div>

          {/* Today's 4 Meals with Timings */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
            {messSchedule.todayMeals.map((meal) => {
              const isServing = meal.status === 'SERVING_NOW';
              const isUpcoming = meal.status === 'UPCOMING';
              return (
                <div
                  key={meal.mealType}
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    border: `1px solid ${isServing ? '#10b981' : isUpcoming ? '#bfdbfe' : '#e5e7eb'}`,
                    background: isServing ? '#ecfdf5' : isUpcoming ? '#f8fafc' : '#ffffff',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.88rem', color: '#111827' }}>{meal.mealType}</span>
                    <span
                      style={{
                        fontSize: '0.66rem',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: '9999px',
                        background: isServing ? '#10b981' : isUpcoming ? '#dbeafe' : '#f3f4f6',
                        color: isServing ? '#ffffff' : isUpcoming ? '#1d4ed8' : '#6b7280',
                      }}
                    >
                      {isServing ? 'Serving' : isUpcoming ? 'Upcoming' : 'Done'}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#1d4ed8', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Clock size={12} /> {meal.timeRange}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#475569', lineHeight: 1.4 }}>{meal.items}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
