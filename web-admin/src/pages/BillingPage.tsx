import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { BillingSummary } from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import { Receipt, PlusCircle, CreditCard, DollarSign, Calendar, Printer, X, FileText, Building2, TrendingUp, Search } from 'lucide-react';

interface PaymentItem {
  id: string;
  rentInvoiceId: string;
  amount: number;
  paymentDate: string;
  paymentMode: string;
  transactionReference: string;
  receiptNumber: string;
}

interface InvoiceItem {
  id: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  bedId: string;
  bedCode: string;
  billingMonth: number;
  billingYear: number;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  dueDate: string;
  status: string;
  invoiceNumber: string;
  payments: PaymentItem[];
}

interface ActiveSlipModal {
  invoice: InvoiceItem;
  payment: PaymentItem;
  slipNumber: number;
  previouslyPaid: number;
  cumulativePaid: number;
  balanceAfterSlip: number;
}

interface BuildingRevenueItem {
  buildingId: string;
  buildingName: string;
  buildingCode: string;
  buildingType: string;
  occupiedBeds: number;
  totalBeds: number;
  totalBilled: number;
  collectedRevenue: number;
  pendingRevenue: number;
  overdueRevenue: number;
  collectionPercentage: number;
  invoiceCount: number;
  paymentCount: number;
}

interface CollectiveRevenueOverview {
  totalBuildings: number;
  activeRevenueBuildings: number;
  totalBilled: number;
  totalCollected: number;
  totalPending: number;
  totalOverdue: number;
  collectionPercentage: number;
  buildings: BuildingRevenueItem[];
}

interface BillingPageProps {
  summary: BillingSummary | null;
  onRefreshData: () => void;
}

const inputStyle: React.CSSProperties = {
  padding: '10px 12px',
  borderRadius: '8px',
  background: '#ffffff',
  border: '1px solid #d1d5db',
  color: '#111827',
  width: '100%',
  fontSize: '0.875rem',
  outline: 'none',
};

export const BillingPage: React.FC<BillingPageProps> = ({ summary, onRefreshData }) => {
  const { t } = useLanguage();
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<'ALL' | 'PARTIAL' | 'PAID'>('ALL');
  const [loadingInvoices, setLoadingInvoices] = useState(true);
  const [activeView, setActiveView] = useState<'invoices' | 'revenue'>('invoices');
  const [revenueScope, setRevenueScope] = useState<'collective' | 'per-building'>('collective');
  const [revenueReport, setRevenueReport] = useState<CollectiveRevenueOverview | null>(null);
  const [loadingRevenue, setLoadingRevenue] = useState(false);
  const [buildingTypeFilter, setBuildingTypeFilter] = useState<'ALL' | 'BOYS' | 'GIRLS'>('ALL');
  const [revenueSearch, setRevenueSearch] = useState('');
  const [revenueSort, setRevenueSort] = useState<'collected' | 'pending' | 'name'>('collected');
  const [selectedRevenueBuildingId, setSelectedRevenueBuildingId] = useState<string>('');
  const [showAdvanceAnalysis, setShowAdvanceAnalysis] = useState(false);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [activeSlip, setActiveSlip] = useState<ActiveSlipModal | null>(null);

  // Generate Invoices form
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());

  // Payment form
  const [invoiceId, setInvoiceId] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('CASH');
  const [txnRef, setTxnRef] = useState('');

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const fetchInvoices = async () => {
    setLoadingInvoices(true);
    try {
      const res = await api.get<InvoiceItem[]>('/billing/invoices');
      setInvoices(res.data || []);
    } catch (err) {
      console.error('Failed to load invoices:', err);
    } finally {
      setLoadingInvoices(false);
    }
  };

  const fetchRevenueReport = async () => {
    setLoadingRevenue(true);
    try {
      const res = await api.get<CollectiveRevenueOverview>('/billing/revenue-by-building');
      setRevenueReport(res.data);
      if (res.data?.buildings?.length && !selectedRevenueBuildingId) {
        setSelectedRevenueBuildingId(res.data.buildings[0].buildingId);
      }
    } catch (err) {
      console.error('Failed to load building revenue report:', err);
    } finally {
      setLoadingRevenue(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
    fetchRevenueReport();
  }, []);

  const buildSlipData = (invoice: InvoiceItem, paymentIndex: number): ActiveSlipModal | null => {
    const sortedPayments = [...(invoice.payments || [])].sort(
      (a, b) => new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime()
    );
    const payment = sortedPayments[paymentIndex];
    if (!payment) return null;

    const previouslyPaid = sortedPayments
      .slice(0, paymentIndex)
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const cumulativePaid = previouslyPaid + Number(payment.amount || 0);
    const balanceAfterSlip = Math.max(0, Number(invoice.totalAmount || 0) - cumulativePaid);

    return {
      invoice,
      payment,
      slipNumber: paymentIndex + 1,
      previouslyPaid,
      cumulativePaid,
      balanceAfterSlip,
    };
  };

  const openDepositForInvoice = (inv: InvoiceItem) => {
    setMessage('');
    setInvoiceId(inv.id);
    setAmount(String(inv.pendingAmount || 0));
    setPaymentMode('CASH');
    setTxnRef('');
    setShowPaymentModal(true);
  };

  const handleGenerateInvoices = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      const res = await api.post('/billing/invoices/generate', {
        month,
        year,
        dueDate: new Date(year, month, 5).toISOString(),
      });
      setMessage(res.data.message || 'Invoices generated successfully.');
      onRefreshData();
      fetchInvoices();
      setTimeout(() => setShowGenerateModal(false), 1200);
    } catch (err: any) {
      setMessage(err.response?.data?.message || 'Invoice generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      const targetInvoiceId = invoiceId;
      const payRes = await api.post<PaymentItem>('/billing/payments', {
        rentInvoiceId: targetInvoiceId,
        amount: parseFloat(amount),
        paymentMode,
        transactionReference: txnRef || `${paymentMode}-DEPOSIT`,
      });

      const invRes = await api.get<InvoiceItem[]>('/billing/invoices');
      const latestInvoices = invRes.data || [];
      setInvoices(latestInvoices);
      fetchRevenueReport();
      onRefreshData();
      setShowPaymentModal(false);

      const updatedInv = latestInvoices.find((i) => i.id === targetInvoiceId);
      if (updatedInv) {
        const sorted = [...(updatedInv.payments || [])].sort(
          (a, b) => new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime()
        );
        const idx = sorted.findIndex((p) => p.id === payRes.data.id);
        const slipIdx = idx >= 0 ? idx : Math.max(0, sorted.length - 1);
        const slip = buildSlipData(updatedInv, slipIdx);
        if (slip) setActiveSlip(slip);
      }
    } catch (err: any) {
      setMessage(err.response?.data?.message || 'Payment recording failed.');
    } finally {
      setLoading(false);
    }
  };

  const unpaidInvoices = invoices.filter((i) => i.status !== 'PAID' && Number(i.pendingAmount) > 0);
  const displayedInvoices = useMemo(() => {
    if (invoiceStatusFilter === 'PARTIAL') {
      return invoices.filter((i) => Number(i.paidAmount || 0) > 0 && Number(i.pendingAmount || 0) > 0);
    }
    if (invoiceStatusFilter === 'PAID') {
      return invoices.filter((i) => Number(i.pendingAmount || 0) <= 0);
    }
    return invoices;
  }, [invoices, invoiceStatusFilter]);

  const filteredRevenueBuildings = useMemo(() => {
    const list = revenueReport?.buildings || [];
    const q = revenueSearch.trim().toLowerCase();
    return list
      .filter((b) => {
        if (buildingTypeFilter === 'BOYS' && !b.buildingCode.toUpperCase().startsWith('BOYS')) return false;
        if (buildingTypeFilter === 'GIRLS' && !b.buildingCode.toUpperCase().startsWith('GIRLS')) return false;
        if (q && !b.buildingName.toLowerCase().includes(q) && !b.buildingCode.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (revenueSort === 'collected') return b.collectedRevenue - a.collectedRevenue;
        if (revenueSort === 'pending') return b.pendingRevenue - a.pendingRevenue;
        return a.buildingName.localeCompare(b.buildingName);
      });
  }, [revenueReport, buildingTypeFilter, revenueSearch, revenueSort]);

  const collectiveTotals = useMemo(() => {
    const list = filteredRevenueBuildings;
    const totalBilled = list.reduce((s, b) => s + b.totalBilled, 0);
    const totalCollected = list.reduce((s, b) => s + b.collectedRevenue, 0);
    const totalPending = list.reduce((s, b) => s + b.pendingRevenue, 0);
    const totalOverdue = list.reduce((s, b) => s + b.overdueRevenue, 0);
    const occupiedBeds = list.reduce((s, b) => s + b.occupiedBeds, 0);
    const totalBeds = list.reduce((s, b) => s + b.totalBeds, 0);
    const pct = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 1000) / 10 : 0;
    return { totalBilled, totalCollected, totalPending, totalOverdue, occupiedBeds, totalBeds, pct };
  }, [filteredRevenueBuildings]);

  const selectedRevenueBuilding = useMemo(
    () => (revenueReport?.buildings || []).find((b) => b.buildingId === selectedRevenueBuildingId) || null,
    [revenueReport, selectedRevenueBuildingId]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', color: '#111827' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800 }}>{t('bill.title')}</h2>
          <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            {t('bill.subtitle')}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <button
            onClick={() => {
              setMessage('');
              setShowGenerateModal(true);
            }}
            className="btn btn-primary"
          >
            <PlusCircle size={18} /> Generate Monthly Invoices
          </button>
          <button
            onClick={() => {
              setMessage('');
              if (unpaidInvoices.length > 0 && !invoiceId) {
                setInvoiceId(unpaidInvoices[0].id);
                setAmount(String(unpaidInvoices[0].pendingAmount));
              }
              setShowPaymentModal(true);
            }}
            className="btn btn-secondary"
          >
            <CreditCard size={18} /> Record Payment Receipt
          </button>
        </div>
      </div>

      {/* View Switcher: Keep Invoices & Slips intact + Add Building Revenue Monitor */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'inline-flex', background: '#ffffff', padding: '5px', borderRadius: '12px', border: '1px solid #e2e8f0', gap: '4px' }}>
          <button
            type="button"
            onClick={() => setActiveView('invoices')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '8px 16px',
              borderRadius: '9px',
              border: 'none',
              background: activeView === 'invoices' ? '#2563eb' : 'transparent',
              color: activeView === 'invoices' ? '#ffffff' : '#475569',
              fontWeight: 700,
              fontSize: '0.84rem',
              cursor: 'pointer',
            }}
          >
            <FileText size={16} /> Student Invoices &amp; Split Slips
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveView('revenue');
              fetchRevenueReport();
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '8px 16px',
              borderRadius: '9px',
              border: 'none',
              background: activeView === 'revenue' ? '#2563eb' : 'transparent',
              color: activeView === 'revenue' ? '#ffffff' : '#475569',
              fontWeight: 700,
              fontSize: '0.84rem',
              cursor: 'pointer',
            }}
          >
            <Building2 size={16} /> Building Revenue Monitor
          </button>
        </div>

        {activeView === 'revenue' && (
          <div style={{ display: 'inline-flex', background: '#ffffff', padding: '4px', borderRadius: '10px', border: '1px solid #dbeafe', gap: '4px' }}>
            <button
              type="button"
              onClick={() => setRevenueScope('collective')}
              style={{
                padding: '6px 13px',
                borderRadius: '7px',
                border: 'none',
                background: revenueScope === 'collective' ? '#eff6ff' : 'transparent',
                color: revenueScope === 'collective' ? '#1d4ed8' : '#64748b',
                fontWeight: 700,
                fontSize: '0.8rem',
                cursor: 'pointer',
              }}
            >
              All Buildings Collectively
            </button>
            <button
              type="button"
              onClick={() => setRevenueScope('per-building')}
              style={{
                padding: '6px 13px',
                borderRadius: '7px',
                border: 'none',
                background: revenueScope === 'per-building' ? '#eff6ff' : 'transparent',
                color: revenueScope === 'per-building' ? '#1d4ed8' : '#64748b',
                fontWeight: 700,
                fontSize: '0.8rem',
                cursor: 'pointer',
              }}
            >
              Per-Building Focus
            </button>
          </div>
        )}
      </div>

      {activeView === 'invoices' ? (
        <>
          {/* Financial Overview Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>TOTAL BILLED</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '6px' }}>
            ₹{(summary?.totalBilled || 0).toLocaleString()}
          </div>
        </div>
        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>COLLECTED RENT</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#059669', marginTop: '6px' }}>
            ₹{(summary?.totalCollected || 0).toLocaleString()}
          </div>
        </div>
        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>PENDING RENT</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#d97706', marginTop: '6px' }}>
            ₹{(summary?.totalPending || 0).toLocaleString()}
          </div>
        </div>
        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>OVERDUE RENT</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#dc2626', marginTop: '6px' }}>
            ₹{(summary?.totalOverdue || 0).toLocaleString()}
          </div>
        </div>
      </div>

      {/* Invoices & Split Payment Slips Table */}
      <div className="glass-panel" style={{ overflowX: 'auto' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ fontWeight: 700, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={18} color="#1d4ed8" /> Student Invoices &amp; Split Payment Slips
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {(
              [
                { id: 'ALL', label: `All (${invoices.length})` },
                {
                  id: 'PARTIAL',
                  label: `Partially Paid & Dues (${invoices.filter((i) => Number(i.paidAmount || 0) > 0 && Number(i.pendingAmount || 0) > 0).length})`,
                },
                {
                  id: 'PAID',
                  label: `Fully Paid (${invoices.filter((i) => Number(i.pendingAmount || 0) <= 0).length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setInvoiceStatusFilter(tab.id)}
                style={{
                  padding: '5px 11px',
                  borderRadius: '9999px',
                  border: invoiceStatusFilter === tab.id ? 'none' : '1px solid #e2e8f0',
                  background:
                    invoiceStatusFilter === tab.id
                      ? tab.id === 'PARTIAL'
                        ? '#d97706'
                        : '#1d4ed8'
                      : '#f8fafc',
                  color: invoiceStatusFilter === tab.id ? '#ffffff' : '#475569',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '860px' }}>
          <thead>
            <tr style={{ background: '#eff6ff', borderBottom: '1px solid #dbeafe' }}>
              <th style={thStyle}>Invoice &amp; Student</th>
              <th style={thStyle}>Bed</th>
              <th style={thStyle}>Total</th>
              <th style={thStyle}>Paid</th>
              <th style={thStyle}>Balance Due</th>
              <th style={thStyle}>Split Slips (Click to View)</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>Deposit / Action</th>
            </tr>
          </thead>
          <tbody>
            {loadingInvoices ? (
              <tr>
                <td colSpan={7} style={{ padding: '32px', textAlign: 'center', color: '#6b7280' }}>
                  Loading invoices...
                </td>
              </tr>
            ) : displayedInvoices.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: '36px', textAlign: 'center', color: '#6b7280' }}>
                  No matching invoices found.
                </td>
              </tr>
            ) : (
              displayedInvoices.map((inv) => {
                const sortedPayments = [...(inv.payments || [])].sort(
                  (a, b) => new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime()
                );
                const nextSlipNum = sortedPayments.length + 1;
                const balance = Number(inv.pendingAmount || 0);

                return (
                  <tr key={inv.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={tdStyle}>
                      <div style={{ fontWeight: 700, color: '#111827' }}>{inv.studentName}</div>
                      <div style={{ fontSize: '0.75rem', color: '#1d4ed8', fontWeight: 600 }}>{inv.rollNumber}</div>
                      <div style={{ fontSize: '0.72rem', color: '#6b7280' }}>{inv.invoiceNumber}</div>
                    </td>
                    <td style={tdStyle}>{inv.bedCode}</td>
                    <td style={{ ...tdStyle, fontWeight: 600 }}>₹{Number(inv.totalAmount || 0).toLocaleString()}</td>
                    <td style={{ ...tdStyle, fontWeight: 700, color: '#059669' }}>
                      ₹{Number(inv.paidAmount || 0).toLocaleString()}
                    </td>
                    <td style={{ ...tdStyle, fontWeight: 700, color: balance > 0 ? '#dc2626' : '#059669' }}>
                      ₹{balance.toLocaleString()}
                    </td>
                    <td style={tdStyle}>
                      {sortedPayments.length === 0 ? (
                        <span style={{ fontSize: '0.76rem', color: '#9ca3af' }}>No payments yet</span>
                      ) : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {sortedPayments.map((p, idx) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                const slip = buildSlipData(inv, idx);
                                if (slip) setActiveSlip(slip);
                              }}
                              style={{
                                padding: '4px 10px',
                                borderRadius: '9999px',
                                border: '1px solid #bfdbfe',
                                background: '#eff6ff',
                                color: '#1d4ed8',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              Slip {idx + 1} • ₹{Number(p.amount).toLocaleString()}
                            </button>
                          ))}
                        </div>
                      )}
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'right' }}>
                      {balance > 0 ? (
                        <button
                          type="button"
                          onClick={() => openDepositForInvoice(inv)}
                          className="btn btn-primary"
                          style={{ padding: '6px 12px', fontSize: '0.76rem' }}
                        >
                          + Deposit (Slip {nextSlipNum})
                        </button>
                      ) : (
                        <span className="status-badge paid">Fully Paid</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
        </>
      ) : (
        /* Building Revenue Monitor (Single-Page Collective + Per-Building View) */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Collective Summary Banner */}
          <div className="glass-panel" style={{ padding: '20px', background: 'linear-gradient(135deg, #eff6ff 0%, #ffffff 100%)', border: '1px solid #bfdbfe' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1d4ed8', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  {revenueScope === 'collective' ? 'Collective Revenue — All Buildings' : 'Building Revenue Monitor'}
                </div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#111827', marginTop: '2px' }}>
                  {filteredRevenueBuildings.length} Building(s) • {collectiveTotals.occupiedBeds}/{collectiveTotals.totalBeds} Occupied Beds
                </h3>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>COLLECTIVE COLLECTION RATE</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#059669' }}>{collectiveTotals.pct}%</div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px 16px' }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748b' }}>COLLECTIVE BILLED</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#111827', marginTop: '4px' }}>₹{collectiveTotals.totalBilled.toLocaleString()}</div>
              </div>
              <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '12px', padding: '14px 16px' }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#047857' }}>COLLECTED REVENUE</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#059669', marginTop: '4px' }}>₹{collectiveTotals.totalCollected.toLocaleString()}</div>
              </div>
              <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '12px', padding: '14px 16px' }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#b45309' }}>PENDING BALANCE</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#d97706', marginTop: '4px' }}>₹{collectiveTotals.totalPending.toLocaleString()}</div>
              </div>
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', padding: '14px 16px' }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#b91c1c' }}>OVERDUE</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#dc2626', marginTop: '4px' }}>₹{collectiveTotals.totalOverdue.toLocaleString()}</div>
              </div>
            </div>
          </div>

          {/* Per-Building Focus Card (when Per-Building Focus is active) */}
          {revenueScope === 'per-building' && (
            <div className="glass-panel" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                <div style={{ fontWeight: 700, fontSize: '0.98rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <TrendingUp size={18} color="#1d4ed8" /> Selected Building Revenue Details
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <select
                    value={selectedRevenueBuildingId}
                    onChange={(e) => setSelectedRevenueBuildingId(e.target.value)}
                    style={{ ...inputStyle, width: 'auto', minWidth: '250px' }}
                  >
                    {(revenueReport?.buildings || []).map((b) => (
                      <option key={b.buildingId} value={b.buildingId}>
                        {b.buildingName} ({b.buildingCode})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowAdvanceAnalysis((prev) => !prev)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '9px 14px',
                      borderRadius: '10px',
                      border: showAdvanceAnalysis ? 'none' : '1px solid #bfdbfe',
                      background: showAdvanceAnalysis ? '#1d4ed8' : '#eff6ff',
                      color: showAdvanceAnalysis ? '#ffffff' : '#1d4ed8',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                    }}
                  >
                    <TrendingUp size={15} /> {showAdvanceAnalysis ? 'Hide Advance Analysis' : 'Advance Analysis'}
                  </button>
                </div>
              </div>
              {selectedRevenueBuilding && (() => {
                const remainingBeds = Math.max(0, selectedRevenueBuilding.totalBeds - selectedRevenueBuilding.occupiedBeds);
                const estRoomOnly = remainingBeds * 150000;
                const estWithMess = remainingBeds * 180000;
                const estWithMessAc = remainingBeds * 195000;
                const projectedTotalMin = selectedRevenueBuilding.totalBilled + estRoomOnly;
                const projectedTotalStd = selectedRevenueBuilding.totalBilled + estWithMess;
                const projectedTotalMax = selectedRevenueBuilding.totalBilled + estWithMessAc;
                const avgPerOccupied = selectedRevenueBuilding.occupiedBeds > 0
                  ? Math.round(selectedRevenueBuilding.totalBilled / selectedRevenueBuilding.occupiedBeds)
                  : 180000;

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>BUILDING</div>
                        <div style={{ fontWeight: 700 }}>{selectedRevenueBuilding.buildingName}</div>
                        <div style={{ fontSize: '0.75rem', color: '#1d4ed8' }}>{selectedRevenueBuilding.buildingCode}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>OCCUPANCY</div>
                        <div style={{ fontWeight: 700 }}>{selectedRevenueBuilding.occupiedBeds} / {selectedRevenueBuilding.totalBeds} Beds</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>TOTAL BILLED</div>
                        <div style={{ fontWeight: 800 }}>₹{selectedRevenueBuilding.totalBilled.toLocaleString()}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>COLLECTED</div>
                        <div style={{ fontWeight: 800, color: '#059669' }}>₹{selectedRevenueBuilding.collectedRevenue.toLocaleString()}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>PENDING</div>
                        <div style={{ fontWeight: 800, color: '#d97706' }}>₹{selectedRevenueBuilding.pendingRevenue.toLocaleString()}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>INVOICES / PAYMENTS</div>
                        <div style={{ fontWeight: 700 }}>{selectedRevenueBuilding.invoiceCount} / {selectedRevenueBuilding.paymentCount}</div>
                      </div>
                    </div>

                    {/* Advance Analysis: Remaining Bed Estimation Price (Hidden until button clicked) */}
                    {showAdvanceAnalysis && (
                      <div style={{ background: 'linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)', border: '1px solid #bfdbfe', borderRadius: '12px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                          <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <TrendingUp size={15} color="#1d4ed8" /> Advance Analysis — Remaining Vacant Bed Estimation
                          </div>
                          <span style={{ fontSize: '0.76rem', fontWeight: 700, padding: '3px 10px', borderRadius: '9999px', background: remainingBeds > 0 ? '#dbeafe' : '#ecfdf5', color: remainingBeds > 0 ? '#1d4ed8' : '#059669' }}>
                            {remainingBeds} Vacant Bed{remainingBeds === 1 ? '' : 's'} Remaining
                          </span>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '10px' }}>
                          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px' }}>
                            <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700 }}>WITHOUT MESS / NON-AC</div>
                            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#334155', marginTop: '2px' }}>₹{estRoomOnly.toLocaleString()}</div>
                            <div style={{ fontSize: '0.7rem', color: '#64748b' }}>{remainingBeds} × ₹150,000 / bed</div>
                          </div>

                          <div style={{ background: '#ffffff', border: '1px solid #bfdbfe', borderRadius: '10px', padding: '10px 12px' }}>
                            <div style={{ fontSize: '0.7rem', color: '#1d4ed8', fontWeight: 700 }}>WITH MESS / NON-AC (BASE)</div>
                            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#1d4ed8', marginTop: '2px' }}>₹{estWithMess.toLocaleString()}</div>
                            <div style={{ fontSize: '0.7rem', color: '#64748b' }}>{remainingBeds} × ₹180,000 / bed</div>
                          </div>

                          <div style={{ background: '#ffffff', border: '1px solid #a7f3d0', borderRadius: '10px', padding: '10px 12px' }}>
                            <div style={{ fontSize: '0.7rem', color: '#047857', fontWeight: 700 }}>WITH MESS + AC (MAX)</div>
                            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#059669', marginTop: '2px' }}>₹{estWithMessAc.toLocaleString()}</div>
                            <div style={{ fontSize: '0.7rem', color: '#64748b' }}>{remainingBeds} × ₹195,000 / bed</div>
                          </div>

                          <div style={{ background: '#ecfdf5', border: '1px solid #6ee7b7', borderRadius: '10px', padding: '10px 12px' }}>
                            <div style={{ fontSize: '0.7rem', color: '#065f46', fontWeight: 700 }}>FULL BUILDING POTENTIAL (BASE / MAX)</div>
                            <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#065f46', marginTop: '2px' }}>
                              Min: ₹{projectedTotalMin.toLocaleString()}
                            </div>
                            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#047857' }}>
                              Std: ₹{projectedTotalStd.toLocaleString()} • Max: ₹{projectedTotalMax.toLocaleString()}
                            </div>
                            <div style={{ fontSize: '0.7rem', color: '#047857', marginTop: '2px' }}>
                              Current billed (₹{selectedRevenueBuilding.totalBilled.toLocaleString()}) + remaining {remainingBeds} beds • Avg ₹{avgPerOccupied.toLocaleString()}/bed
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* Filter & Search Bar */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap' }}>
              {(['ALL', 'BOYS', 'GIRLS'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setBuildingTypeFilter(t)}
                  style={{
                    padding: '7px 14px',
                    borderRadius: '9999px',
                    border: buildingTypeFilter === t ? 'none' : '1px solid #e2e8f0',
                    background: buildingTypeFilter === t ? '#1d4ed8' : '#ffffff',
                    color: buildingTypeFilter === t ? '#ffffff' : '#475569',
                    fontWeight: 700,
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                  }}
                >
                  {t === 'ALL' ? 'All Buildings' : t === 'BOYS' ? 'Boys Buildings' : 'Girls Buildings'}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#ffffff', border: '1px solid #d1d5db', borderRadius: '10px', padding: '7px 12px', minWidth: '220px' }}>
                <Search size={15} color="#6b7280" />
                <input
                  value={revenueSearch}
                  onChange={(e) => setRevenueSearch(e.target.value)}
                  placeholder="Filter building name or code..."
                  style={{ border: 'none', outline: 'none', fontSize: '0.84rem', width: '100%' }}
                />
              </div>
              <select
                value={revenueSort}
                onChange={(e) => setRevenueSort(e.target.value as 'collected' | 'pending' | 'name')}
                style={{ ...inputStyle, width: 'auto' }}
              >
                <option value="collected">Sort: Highest Revenue</option>
                <option value="pending">Sort: Highest Pending</option>
                <option value="name">Sort: Building Name</option>
              </select>
            </div>
          </div>

          {/* All Buildings Revenue Table in One Single Page */}
          <div className="glass-panel" style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '860px' }}>
              <thead>
                <tr style={{ background: '#eff6ff', borderBottom: '1px solid #dbeafe' }}>
                  <th style={thStyle}>Building</th>
                  <th style={thStyle}>Occupied / Total Beds</th>
                  <th style={thStyle}>Total Billed</th>
                  <th style={thStyle}>Collected Revenue</th>
                  <th style={thStyle}>Pending</th>
                  <th style={thStyle}>Overdue</th>
                  <th style={thStyle}>Collection %</th>
                </tr>
              </thead>
              <tbody>
                {loadingRevenue && !revenueReport ? (
                  <tr>
                    <td colSpan={7} style={{ padding: '32px', textAlign: 'center', color: '#6b7280' }}>
                      Loading building revenue breakdown...
                    </td>
                  </tr>
                ) : filteredRevenueBuildings.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: '32px', textAlign: 'center', color: '#6b7280' }}>
                      No matching buildings found.
                    </td>
                  </tr>
                ) : (
                  filteredRevenueBuildings.map((b) => (
                    <tr
                      key={b.buildingId}
                      onClick={() => {
                        setSelectedRevenueBuildingId(b.buildingId);
                        setRevenueScope('per-building');
                      }}
                      style={{
                        borderBottom: '1px solid #f1f5f9',
                        cursor: 'pointer',
                        background: revenueScope === 'per-building' && selectedRevenueBuildingId === b.buildingId ? '#eff6ff' : 'transparent',
                      }}
                    >
                      <td style={tdStyle}>
                        <div style={{ fontWeight: 700, color: '#111827' }}>{b.buildingName}</div>
                        <div style={{ fontSize: '0.75rem', color: '#1d4ed8', fontWeight: 600 }}>{b.buildingCode}</div>
                      </td>
                      <td style={tdStyle}>
                        <strong>{b.occupiedBeds}</strong> / {b.totalBeds}
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 700 }}>₹{b.totalBilled.toLocaleString()}</td>
                      <td style={{ ...tdStyle, fontWeight: 800, color: '#059669' }}>₹{b.collectedRevenue.toLocaleString()}</td>
                      <td style={{ ...tdStyle, fontWeight: 700, color: '#d97706' }}>₹{b.pendingRevenue.toLocaleString()}</td>
                      <td style={{ ...tdStyle, fontWeight: 700, color: '#dc2626' }}>₹{b.overdueRevenue.toLocaleString()}</td>
                      <td style={tdStyle}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ flex: 1, minWidth: '70px', height: '7px', borderRadius: '9999px', background: '#e2e8f0', overflow: 'hidden' }}>
                            <div style={{ width: `${Math.min(100, b.collectionPercentage)}%`, height: '100%', background: b.collectionPercentage >= 80 ? '#10b981' : '#3b82f6' }} />
                          </div>
                          <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>{b.collectionPercentage}%</span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Generate Invoices Modal */}
      {showGenerateModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '16px' }}>
          <div style={{ background: '#ffffff', width: '400px', maxWidth: '100%', padding: '24px', borderRadius: '16px', boxShadow: '0 20px 50px rgba(15, 23, 42, 0.25)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Calendar size={18} color="#1d4ed8" /> Generate Monthly Invoices
              </h3>
              <button onClick={() => setShowGenerateModal(false)} style={{ background: '#f3f4f6', border: 'none', borderRadius: '8px', padding: '6px', cursor: 'pointer' }}>
                <X size={16} />
              </button>
            </div>
            {message && (
              <div style={{ padding: '10px', borderRadius: '8px', background: '#ecfdf5', color: '#047857', marginBottom: '12px', fontSize: '0.85rem' }}>
                {message}
              </div>
            )}
            <form onSubmit={handleGenerateInvoices} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Billing Month (1-12)</label>
              <input type="number" min="1" max="12" value={month} onChange={(e) => setMonth(parseInt(e.target.value, 10))} style={inputStyle} />
              <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Billing Year</label>
              <input type="number" value={year} onChange={(e) => setYear(parseInt(e.target.value, 10))} style={inputStyle} />
              <button type="submit" disabled={loading} className="btn btn-primary" style={{ justifyContent: 'center', marginTop: '8px' }}>
                {loading ? 'Generating...' : 'Run Batch Generation'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Record / Deposit Payment Modal (Generates Next Slip) */}
      {showPaymentModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '16px' }}>
          <div style={{ background: '#ffffff', width: '440px', maxWidth: '100%', padding: '24px', borderRadius: '16px', boxShadow: '0 20px 50px rgba(15, 23, 42, 0.25)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <DollarSign size={18} color="#059669" /> Deposit Payment &amp; Generate Slip
              </h3>
              <button onClick={() => setShowPaymentModal(false)} style={{ background: '#f3f4f6', border: 'none', borderRadius: '8px', padding: '6px', cursor: 'pointer' }}>
                <X size={16} />
              </button>
            </div>
            {message && (
              <div style={{ padding: '10px', borderRadius: '8px', background: '#fef2f2', color: '#dc2626', marginBottom: '12px', fontSize: '0.85rem' }}>
                {message}
              </div>
            )}
            <form onSubmit={handleRecordPayment} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Select Student Invoice *</label>
                <select
                  required
                  value={invoiceId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setInvoiceId(id);
                    const found = invoices.find((x) => x.id === id);
                    if (found) setAmount(String(found.pendingAmount));
                  }}
                  style={inputStyle}
                >
                  <option value="">-- Choose Pending Invoice --</option>
                  {unpaidInvoices.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.studentName} ({inv.rollNumber}) • Balance ₹{Number(inv.pendingAmount).toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Amount Paying Now (₹) *</label>
                <input type="number" required min={1} value={amount} onChange={(e) => setAmount(e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Payment Mode</label>
                <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} style={inputStyle}>
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="CARD">Card</option>
                  <option value="SCANNER">Scanner (QR)</option>
                  <option value="INSTALLMENT">Installment</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Transaction Ref / Note</label>
                <input value={txnRef} onChange={(e) => setTxnRef(e.target.value)} placeholder="UTR / Receipt / Cheque Ref" style={inputStyle} />
              </div>
              <button type="submit" disabled={loading || !invoiceId} className="btn btn-primary" style={{ justifyContent: 'center', marginTop: '8px' }}>
                {loading ? 'Generating Slip...' : 'Save Deposit & Generate Slip'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Official Green View Payment Slip Modal (Slip 1, Slip 2, ...) */}
      {activeSlip && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '16px' }}>
          <div style={{ background: '#ffffff', width: '620px', maxWidth: '100%', maxHeight: '92vh', overflowY: 'auto', borderRadius: '14px', padding: '26px', boxShadow: '0 24px 60px rgba(15, 23, 42, 0.3)', color: '#111827' }}>
            {/* Slip Header matching Green View Boys Residency Receipt */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #1e3a8a', paddingBottom: '12px', marginBottom: '14px' }}>
              <div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#1e3a8a', letterSpacing: '0.02em' }}>
                  HOSTEL MANAGER
                </div>
                <div style={{ fontSize: '0.76rem', color: '#475569' }}>
                  200 Mtr. Bidholi, UPES Campus, Dehradun • Contact: 9675715268
                </div>
                <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                  GSTIN: 05AAPFG6934L2ZU
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ padding: '5px 12px', borderRadius: '9999px', background: '#1d4ed8', color: '#ffffff', fontWeight: 800, fontSize: '0.82rem' }}>
                  SLIP #{activeSlip.slipNumber}
                </span>
                <button onClick={() => setActiveSlip(null)} style={{ background: '#f3f4f6', border: 'none', borderRadius: '8px', padding: '6px', cursor: 'pointer' }}>
                  <X size={16} />
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
              <div><strong>Receipt No:</strong> {activeSlip.payment.receiptNumber}</div>
              <div><strong>Date:</strong> {new Date(activeSlip.payment.paymentDate).toLocaleDateString()}</div>
              <div><strong>Bed:</strong> {activeSlip.invoice.bedCode}</div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.86rem', padding: '12px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', marginBottom: '14px' }}>
              <div><strong>Amount Received From:</strong> {activeSlip.invoice.studentName} ({activeSlip.invoice.rollNumber})</div>
              <div><strong>Amount (This Slip):</strong> <strong style={{ color: '#059669' }}>₹{Number(activeSlip.payment.amount).toLocaleString()}</strong></div>
              <div><strong>Purpose of Payment:</strong> Hostel Fee • Slip #{activeSlip.slipNumber} ({activeSlip.invoice.invoiceNumber})</div>
            </div>

            {/* Split Account Summary + Payment Made By */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '16px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', border: '1px solid #cbd5e1' }}>
                <thead>
                  <tr style={{ background: '#eff6ff' }}>
                    <th colSpan={2} style={{ padding: '7px 10px', textAlign: 'left', borderBottom: '1px solid #cbd5e1', color: '#1e3a8a' }}>
                      Account Split Summary
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ padding: '6px 10px', borderBottom: '1px solid #e2e8f0' }}>Total Amount</td>
                    <td style={{ padding: '6px 10px', borderBottom: '1px solid #e2e8f0', textAlign: 'right', fontWeight: 700 }}>
                      ₹{Number(activeSlip.invoice.totalAmount).toLocaleString()}
                    </td>
                  </tr>
                  {activeSlip.slipNumber > 1 && (
                    <tr>
                      <td style={{ padding: '6px 10px', borderBottom: '1px solid #e2e8f0' }}>Previously Paid</td>
                      <td style={{ padding: '6px 10px', borderBottom: '1px solid #e2e8f0', textAlign: 'right' }}>
                        ₹{activeSlip.previouslyPaid.toLocaleString()}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td style={{ padding: '6px 10px', borderBottom: '1px solid #e2e8f0' }}>Paid (Slip #{activeSlip.slipNumber})</td>
                    <td style={{ padding: '6px 10px', borderBottom: '1px solid #e2e8f0', textAlign: 'right', fontWeight: 700, color: '#059669' }}>
                      ₹{Number(activeSlip.payment.amount).toLocaleString()}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ padding: '6px 10px', fontWeight: 700 }}>Balance Due</td>
                    <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 800, color: activeSlip.balanceAfterSlip > 0 ? '#dc2626' : '#059669' }}>
                      ₹{activeSlip.balanceAfterSlip.toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div style={{ border: '1px solid #cbd5e1', borderRadius: '4px', padding: '10px', fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ fontWeight: 700, color: '#1e3a8a', borderBottom: '1px solid #e2e8f0', paddingBottom: '4px' }}>
                  Payment Made By
                </div>
                <div><strong>Mode:</strong> {activeSlip.payment.paymentMode}</div>
                <div><strong>Reference:</strong> {activeSlip.payment.transactionReference}</div>
                <div style={{ marginTop: 'auto', fontSize: '0.72rem', color: '#64748b', fontStyle: 'italic' }}>
                  Fee Not Refundable
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px dashed #cbd5e1', paddingTop: '14px', fontSize: '0.78rem', color: '#475569' }}>
              <div>Parent&apos;s Signature: ___________________</div>
              <div>Authorized Signature: ___________________</div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' }}>
              <button
                type="button"
                onClick={() => window.print()}
                className="btn btn-primary"
              >
                <Printer size={15} /> Print Slip #{activeSlip.slipNumber}
              </button>
              <button
                type="button"
                onClick={() => setActiveSlip(null)}
                className="btn btn-secondary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const thStyle: React.CSSProperties = {
  padding: '13px 16px',
  fontSize: '0.78rem',
  fontWeight: 700,
  color: '#1e3a8a',
};

const tdStyle: React.CSSProperties = {
  padding: '13px 16px',
  fontSize: '0.85rem',
  color: '#334155',
  verticalAlign: 'middle',
};
