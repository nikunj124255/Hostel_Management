import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { OccupancyStats, BillingSummary } from '../types';
import { Building2, CheckCircle2, AlertTriangle, Receipt, ArrowUpRight, Utensils, Clock, Calendar, Wallet, X, CreditCard, Phone } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { VacantBedsExplorer } from '../components/VacantBedsExplorer';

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

interface PartialInvoiceItem {
  id: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  bedCode: string;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  status: string;
  invoiceNumber: string;
  payments?: Array<{
    id: string;
    amount: number;
    paymentDate: string;
    paymentMode: string;
    receiptNumber: string;
  }>;
}

interface DashboardPageProps {
  stats: OccupancyStats | null;
  billingSummary: BillingSummary | null;
  onNavigateTab: (tab: string) => void;
  onRefreshData?: () => void;
  onNavigateToAllocation?: (buildingId: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  stats,
  billingSummary,
  onNavigateTab,
  onRefreshData,
  onNavigateToAllocation,
}) => {
  const { t } = useLanguage();
  const [showVacantExplorer, setShowVacantExplorer] = useState(false);
  const [messSchedule, setMessSchedule] = useState<MessScheduleResponse | null>(null);
  const [invoices, setInvoices] = useState<PartialInvoiceItem[]>([]);
  const [studentContacts, setStudentContacts] = useState<
    Record<
      string,
      {
        phone?: string | null;
        email?: string | null;
        fatherName?: string | null;
        fatherPhone?: string | null;
        motherName?: string | null;
        motherPhone?: string | null;
      }
    >
  >({});
  const [showPartialModal, setShowPartialModal] = useState(false);
  const [collectingInvoiceId, setCollectingInvoiceId] = useState<string | null>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectMode, setCollectMode] = useState<'CASH' | 'UPI' | 'CARD' | 'SCANNER'>('CASH');
  const [collectRef, setCollectRef] = useState('');
  const [collecting, setCollecting] = useState(false);
  const [collectMsg, setCollectMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  const fetchInvoices = async () => {
    try {
      const [invRes, stuRes] = await Promise.all([
        api.get<PartialInvoiceItem[]>('/billing/invoices'),
        api.get<
          Array<{
            id: string;
            phone?: string | null;
            email?: string | null;
            fatherName?: string | null;
            fatherPhone?: string | null;
            motherName?: string | null;
            motherPhone?: string | null;
          }>
        >('/allocations/students'),
      ]);
      setInvoices(invRes.data || []);
      const map: typeof studentContacts = {};
      for (const s of stuRes.data || []) {
        map[s.id] = {
          phone: s.phone,
          email: s.email,
          fatherName: s.fatherName,
          fatherPhone: s.fatherPhone,
          motherName: s.motherName,
          motherPhone: s.motherPhone,
        };
      }
      setStudentContacts(map);
    } catch {
      // Non-admin roles may not have billing access
    }
  };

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
    fetchInvoices();
    const timer = setInterval(fetchMess, 60000);
    return () => clearInterval(timer);
  }, []);

  const partiallyPaidInvoices = useMemo(
    () =>
      invoices.filter(
        (inv) => Number(inv.paidAmount || 0) > 0 && Number(inv.pendingAmount || 0) > 0
      ),
    [invoices]
  );

  const partiallyPaidStudentCount = useMemo(
    () => new Set(partiallyPaidInvoices.map((inv) => inv.studentId)).size,
    [partiallyPaidInvoices]
  );

  const partiallyPaidDueTotal = useMemo(
    () => partiallyPaidInvoices.reduce((sum, inv) => sum + Number(inv.pendingAmount || 0), 0),
    [partiallyPaidInvoices]
  );

  const handleCollectDue = async (e: React.FormEvent, inv: PartialInvoiceItem) => {
    e.preventDefault();
    const amt = parseFloat(collectAmount);
    if (!amt || amt <= 0) {
      setCollectMsg({ text: 'Please enter a valid collection amount.', isError: true });
      return;
    }
    setCollecting(true);
    setCollectMsg(null);
    try {
      const res = await api.post<{ receiptNumber: string }>('/billing/payments', {
        rentInvoiceId: inv.id,
        amount: amt,
        paymentMode: collectMode,
        transactionReference: collectRef.trim() || `${collectMode}-COLLECT-${Date.now().toString().slice(-5)}`,
      });
      setCollectMsg({
        text: `Collected ₹${amt.toLocaleString()} from ${inv.studentName} (${res.data?.receiptNumber || 'Recorded'}).`,
      });
      setCollectingInvoiceId(null);
      setCollectAmount('');
      setCollectRef('');
      await fetchInvoices();
      onRefreshData?.();
    } catch (err: any) {
      setCollectMsg({
        text: err.response?.data?.message || 'Failed to record collection.',
        isError: true,
      });
    } finally {
      setCollecting(false);
    }
  };

  if (showVacantExplorer) {
    return (
      <VacantBedsExplorer
        onBackToDashboard={() => setShowVacantExplorer(false)}
        onRefreshDashboard={onRefreshData}
        onNavigateToAllocation={(bldId) => {
          setShowVacantExplorer(false);
          if (onNavigateToAllocation) {
            onNavigateToAllocation(bldId);
          } else {
            onNavigateTab('allocations');
          }
        }}
      />
    );
  }

  if (showVacantExplorer) {
    return (
      <VacantBedsExplorer
        onBackToDashboard={() => setShowVacantExplorer(false)}
        onRefreshDashboard={onRefreshData}
        onNavigateToAllocation={(bldId) => {
          setShowVacantExplorer(false);
          if (onNavigateToAllocation) {
            onNavigateToAllocation(bldId);
          } else {
            onNavigateTab('allocations');
          }
        }}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800 }}>{t('dash.title')}</h2>
          <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>{t('dash.subtitle')}</span>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{t('dash.occupancyRate')}</span>
            <Building2 size={20} color="var(--primary-color)" />
          </div>
          <span style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--primary-color)' }}>
            {stats?.occupancyPercentage || 0}%
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {stats?.occupiedBeds || 0} of {stats?.totalBeds || 0} beds assigned
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowVacantExplorer(true)}
          className="glass-panel"
          style={{
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            textAlign: 'left',
            cursor: 'pointer',
            border: '1.5px solid #a7f3d0',
            background: 'linear-gradient(135deg, #ffffff 0%, #f0fdf4 100%)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', color: 'var(--text-secondary)' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{t('dash.vacantBeds')}</span>
            <CheckCircle2 size={20} color="#10b981" />
          </div>
          <span style={{ fontSize: '1.8rem', fontWeight: 800, color: '#059669' }}>
            {stats?.availableBeds || 0}
          </span>
          <span style={{ fontSize: '0.75rem', color: '#047857', fontWeight: 600 }}>
            Click to explore by building &amp; floor →
          </span>
        </button>

        <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{t('dash.collected')}</span>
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

        {/* Clickable Partially Paid Students KPI Card */}
        <button
          type="button"
          onClick={() => {
            setCollectMsg(null);
            setCollectingInvoiceId(null);
            fetchInvoices();
            setShowPartialModal(true);
          }}
          className="glass-panel"
          style={{
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            textAlign: 'left',
            cursor: 'pointer',
            border: partiallyPaidStudentCount > 0 ? '1.5px solid #f59e0b' : '1px solid #e2e8f0',
            background: partiallyPaidStudentCount > 0 ? 'linear-gradient(135deg, #fffbeb 0%, #ffffff 100%)' : '#ffffff',
            transition: 'transform 0.15s ease, box-shadow 0.15s ease',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)', width: '100%' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#92400e' }}>Partially Paid Students</span>
            <Wallet size={20} color="#d97706" />
          </div>
          <span style={{ fontSize: '1.8rem', fontWeight: 800, color: '#d97706' }}>
            {partiallyPaidStudentCount}
          </span>
          <span style={{ fontSize: '0.75rem', color: '#92400e', fontWeight: 600 }}>
            ₹{partiallyPaidDueTotal.toLocaleString()} remaining dues • Click to collect
          </span>
        </button>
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
              if (showVacantExplorer) {
    return (
      <VacantBedsExplorer
        onBackToDashboard={() => setShowVacantExplorer(false)}
        onRefreshDashboard={onRefreshData}
        onNavigateToAllocation={(bldId) => {
          setShowVacantExplorer(false);
          if (onNavigateToAllocation) {
            onNavigateToAllocation(bldId);
          } else {
            onNavigateTab('allocations');
          }
        }}
      />
    );
  }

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

      {/* Partially Paid Students & Dues Collection Modal */}
      {showPartialModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 80 }}>
          <div style={{ background: '#ffffff', borderRadius: '18px', width: '100%', maxWidth: '820px', maxHeight: '88vh', overflowY: 'auto', padding: '24px', boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)', display: 'flex', flexDirection: 'column', gap: '16px', color: '#111827' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #e5e7eb', paddingBottom: '12px', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#fef3c7', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Wallet size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.18rem', fontWeight: 700 }}>
                    Partially Paid Students ({partiallyPaidStudentCount})
                  </h3>
                  <p style={{ fontSize: '0.82rem', color: '#6b7280' }}>
                    Only students with partial payments and remaining dues (Total Due: <strong style={{ color: '#d97706' }}>₹{partiallyPaidDueTotal.toLocaleString()}</strong>)
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setShowPartialModal(false)} style={{ background: '#f3f4f6', border: 'none', borderRadius: '8px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                <X size={17} />
              </button>
            </div>

            {collectMsg && (
              <div style={{ padding: '10px 12px', borderRadius: '8px', background: collectMsg.isError ? '#fef2f2' : '#ecfdf5', border: `1px solid ${collectMsg.isError ? '#fecaca' : '#a7f3d0'}`, color: collectMsg.isError ? '#dc2626' : '#047857', fontSize: '0.82rem', fontWeight: 600 }}>
                {collectMsg.text}
              </div>
            )}

            {partiallyPaidInvoices.length === 0 ? (
              <div style={{ padding: '32px', textAlign: 'center', color: '#6b7280', background: '#f8fafc', borderRadius: '12px', border: '1px dashed #cbd5e1' }}>
                No students currently have partially paid dues remaining.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {partiallyPaidInvoices.map((inv) => {
                  const isCollecting = collectingInvoiceId === inv.id;
                  const contact = studentContacts[inv.studentId];
                  if (showVacantExplorer) {
    return (
      <VacantBedsExplorer
        onBackToDashboard={() => setShowVacantExplorer(false)}
        onRefreshDashboard={onRefreshData}
        onNavigateToAllocation={(bldId) => {
          setShowVacantExplorer(false);
          if (onNavigateToAllocation) {
            onNavigateToAllocation(bldId);
          } else {
            onNavigateTab('allocations');
          }
        }}
      />
    );
  }

  return (
                    <div key={inv.id} style={{ border: '1px solid #fde68a', borderRadius: '12px', padding: '14px 16px', background: '#fffbeb', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.96rem', color: '#111827' }}>
                            {inv.studentName} <span style={{ color: '#1d4ed8', fontSize: '0.84rem' }}>({inv.rollNumber})</span>
                          </div>
                          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                            Bed: <strong>{inv.bedCode}</strong> • {inv.invoiceNumber}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                          <div style={{ fontSize: '0.78rem', textAlign: 'right' }}>
                            <div>Total: <strong>₹{Number(inv.totalAmount).toLocaleString()}</strong> • Paid: <strong style={{ color: '#059669' }}>₹{Number(inv.paidAmount).toLocaleString()}</strong></div>
                            <div style={{ color: '#b45309', fontWeight: 800, fontSize: '0.86rem' }}>
                              Remaining Due: ₹{Number(inv.pendingAmount).toLocaleString()}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (isCollecting) {
                                setCollectingInvoiceId(null);
                              } else {
                                setCollectingInvoiceId(inv.id);
                                setCollectAmount(String(inv.pendingAmount));
                                setCollectMode('CASH');
                                setCollectRef('');
                              }
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '8px 14px',
                              borderRadius: '9px',
                              border: 'none',
                              background: isCollecting ? '#64748b' : '#1d4ed8',
                              color: '#ffffff',
                              fontWeight: 700,
                              fontSize: '0.78rem',
                              cursor: 'pointer',
                            }}
                          >
                            <CreditCard size={14} /> {isCollecting ? 'Cancel' : 'Collect Due'}
                          </button>
                        </div>
                      </div>

                      {contact && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '8px', padding: '8px 12px', borderRadius: '9px', background: '#ffffff', border: '1px solid #fde68a', fontSize: '0.76rem', color: '#334155' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <Phone size={12} color="#1d4ed8" />
                            <span>
                              <strong>Student:</strong> {contact.phone || '—'}
                            </span>
                          </div>
                          <div>
                            <strong>Father:</strong> {contact.fatherName || '—'}{contact.fatherPhone ? ` (${contact.fatherPhone})` : ''}
                          </div>
                          <div>
                            <strong>Mother:</strong> {contact.motherName || '—'}{contact.motherPhone ? ` (${contact.motherPhone})` : ''}
                          </div>
                        </div>
                      )}

                      {isCollecting && (
                        <form onSubmit={(e) => handleCollectDue(e, inv)} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', alignItems: 'end', background: '#ffffff', padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                          <div>
                            <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Amount Collecting (₹) *</label>
                            <input
                              type="number"
                              required
                              min={1}
                              max={inv.pendingAmount}
                              value={collectAmount}
                              onChange={(e) => setCollectAmount(e.target.value)}
                              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '0.84rem' }}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Payment Mode *</label>
                            <select
                              value={collectMode}
                              onChange={(e) => setCollectMode(e.target.value as 'CASH' | 'UPI' | 'CARD' | 'SCANNER')}
                              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '0.84rem' }}
                            >
                              <option value="CASH">Cash</option>
                              <option value="UPI">UPI</option>
                              <option value="CARD">Card</option>
                              <option value="SCANNER">QR Scanner</option>
                            </select>
                          </div>
                          <div>
                            <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '4px' }}>Reference / Note</label>
                            <input
                              value={collectRef}
                              onChange={(e) => setCollectRef(e.target.value)}
                              placeholder="Cash / UTR ref..."
                              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '0.84rem' }}
                            />
                          </div>
                          <button type="submit" disabled={collecting} className="btn btn-primary" style={{ justifyContent: 'center', padding: '9px 14px' }}>
                            {collecting ? 'Recording...' : 'Record Payment'}
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #e5e7eb', paddingTop: '12px', flexWrap: 'wrap', gap: '10px' }}>
              <button
                type="button"
                onClick={() => {
                  setShowPartialModal(false);
                  onNavigateTab('billing');
                }}
                style={{ background: 'none', border: 'none', color: '#1d4ed8', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer' }}
              >
                Open in Billing &amp; Payments →
              </button>
              <button type="button" onClick={() => setShowPartialModal(false)} className="btn btn-secondary">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
