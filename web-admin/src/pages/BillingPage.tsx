import React, { useState } from 'react';
import { api } from '../services/api';
import { BillingSummary } from '../types';
import { Receipt, PlusCircle, CreditCard, DollarSign, Calendar } from 'lucide-react';

interface BillingPageProps {
  summary: BillingSummary | null;
  onRefreshData: () => void;
}

export const BillingPage: React.FC<BillingPageProps> = ({ summary, onRefreshData }) => {
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  // Generate Invoices form
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  
  // Payment form
  const [invoiceId, setInvoiceId] = useState('');
  const [amount, setAmount] = useState('8500');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [txnRef, setTxnRef] = useState('');

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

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
      setTimeout(() => setShowGenerateModal(false), 1500);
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
      await api.post('/billing/payments', {
        rentInvoiceId: invoiceId,
        amount: parseFloat(amount),
        paymentMode,
        transactionReference: txnRef,
      });
      setMessage('Payment receipt recorded successfully!');
      onRefreshData();
      setTimeout(() => setShowPaymentModal(false), 1500);
    } catch (err: any) {
      setMessage(err.response?.data?.message || 'Payment recording failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Rent & Financial Operations</h2>
          <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Batch invoice generation, payment receipts, and financial metrics</span>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button onClick={() => setShowGenerateModal(true)} className="btn btn-primary">
            <PlusCircle size={18} /> Generate Monthly Invoices
          </button>
          <button onClick={() => setShowPaymentModal(true)} className="btn btn-secondary">
            <CreditCard size={18} /> Record Payment Receipt
          </button>
        </div>
      </div>

      {/* Financial Overview Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>TOTAL BILLED</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '6px' }}>₹{(summary?.totalBilled || 0).toLocaleString()}</div>
        </div>
        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>COLLECTED RENT</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#34d399', marginTop: '6px' }}>₹{(summary?.totalCollected || 0).toLocaleString()}</div>
        </div>
        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>PENDING RENT</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#fbbf24', marginTop: '6px' }}>₹{(summary?.totalPending || 0).toLocaleString()}</div>
        </div>
        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>OVERDUE RENT</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#f87171', marginTop: '6px' }}>₹{(summary?.totalOverdue || 0).toLocaleString()}</div>
        </div>
      </div>

      {/* Modals */}
      {showGenerateModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div className="glass-panel" style={{ width: '400px', padding: '28px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Generate Monthly Invoices</h3>
              <button onClick={() => setShowGenerateModal(false)} className="btn btn-secondary" style={{ padding: '4px 8px' }}>✕</button>
            </div>

            {message && <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', fontSize: '0.85rem' }}>{message}</div>}

            <form onSubmit={handleGenerateInvoices} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Billing Month (1-12)</label>
                <input type="number" min="1" max="12" value={month} onChange={(e) => setMonth(parseInt(e.target.value))} style={{ padding: '10px', borderRadius: '8px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: '#fff' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Billing Year</label>
                <input type="number" value={year} onChange={(e) => setYear(parseInt(e.target.value))} style={{ padding: '10px', borderRadius: '8px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: '#fff' }} />
              </div>
              <button type="submit" disabled={loading} className="btn btn-primary" style={{ justifyContent: 'center', marginTop: '8px' }}>
                {loading ? 'Generating...' : 'Run Billing Batch'}
              </button>
            </form>
          </div>
        </div>
      )}

      {showPaymentModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div className="glass-panel" style={{ width: '420px', padding: '28px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Record Payment Receipt</h3>
              <button onClick={() => setShowPaymentModal(false)} className="btn btn-secondary" style={{ padding: '4px 8px' }}>✕</button>
            </div>

            {message && <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', fontSize: '0.85rem' }}>{message}</div>}

            <form onSubmit={handleRecordPayment} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Rent Invoice ID / Guid</label>
                <input required value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} placeholder="Invoice UUID" style={{ padding: '10px', borderRadius: '8px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: '#fff' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Payment Amount (₹)</label>
                <input type="number" required value={amount} onChange={(e) => setAmount(e.target.value)} style={{ padding: '10px', borderRadius: '8px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: '#fff' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Payment Mode</label>
                <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} style={{ padding: '10px', borderRadius: '8px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: '#fff' }}>
                  <option value="UPI">UPI / GPay / PhonePe</option>
                  <option value="CASH">Cash</option>
                  <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                  <option value="ONLINE">Online Payment Gateway</option>
                </select>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Transaction Ref / UTR</label>
                <input value={txnRef} onChange={(e) => setTxnRef(e.target.value)} placeholder="e.g. UTR-982183921" style={{ padding: '10px', borderRadius: '8px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: '#fff' }} />
              </div>
              <button type="submit" disabled={loading} className="btn btn-primary" style={{ justifyContent: 'center', marginTop: '8px' }}>
                {loading ? 'Recording...' : 'Issue Payment Receipt'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
