import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { Building, OccupancyStats, BillingSummary, UserProfile } from '../types';
import {
  Users,
  UserCheck,
  CalendarCheck,
  BarChart3,
  Settings,
  Search,
  PlusCircle,
  Check,
  X,
  ShieldCheck,
  Building2,
  Eye,
  BedDouble,
  Receipt,
  Phone,
  Mail,
  Upload,
  User,
} from 'lucide-react';

interface StudentRow {
  id: string;
  studentCode: string;
  fullName: string;
  email: string;
  assignedBedId?: string | null;
  assignedBedCode?: string | null;
  phone?: string | null;
  dateOfBirth?: string | null;
  bloodGroup?: string | null;
  fatherName?: string | null;
  fatherPhone?: string | null;
  motherName?: string | null;
  motherPhone?: string | null;
  photoUrl?: string | null;
}

const cardStyle: React.CSSProperties = {
  background: '#ffffff',
  borderRadius: '14px',
  border: '1px solid #e5e7eb',
  boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
};

const inputStyle: React.CSSProperties = {
  padding: '9px 12px',
  borderRadius: '8px',
  border: '1px solid #d1d5db',
  background: '#ffffff',
  color: '#111827',
  fontSize: '0.86rem',
  width: '100%',
  outline: 'none',
};

interface StudentAllocationHistory {
  id: string;
  bedCode: string;
  assignedDate: string;
  monthlyRentAmount: number;
  assignmentType: string;
  remarks: string;
}

interface StudentInvoice {
  id: string;
  invoiceNumber: string;
  totalAmount: number;
  paidAmount: number;
  pendingAmount?: number;
  balanceDue?: number;
  status: string;
  payments?: Array<{
    id: string;
    amount: number;
    paymentDate: string;
    paymentMode: string;
    receiptNumber: string;
    transactionReference: string;
  }>;
}

export const StudentsPage: React.FC<{
  buildings: Building[];
  onGoToAllocations: () => void;
}> = ({ buildings, onGoToAllocations }) => {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedStudent, setSelectedStudent] = useState<StudentRow | null>(null);
  const [history, setHistory] = useState<StudentAllocationHistory[]>([]);
  const [invoices, setInvoices] = useState<StudentInvoice[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const formatBedLabel = (bedCode?: string | null) => {
    if (!bedCode) return 'Unassigned';
    const matched = buildings.find((b) => bedCode.startsWith(`${b.code}-`) || bedCode === b.code);
    return matched ? `${matched.name} (${bedCode})` : bedCode;
  };

  const openStudentDetails = async (student: StudentRow) => {
    setSelectedStudent(student);
    setHistory([]);
    setInvoices([]);
    setLoadingDetails(true);
    try {
      const [histRes, invRes] = await Promise.all([
        api.get<StudentAllocationHistory[]>(`/allocations/student/${student.id}/history`),
        api.get<StudentInvoice[]>(`/billing/student/${student.id}/invoices`),
      ]);
      setHistory(histRes.data || []);
      setInvoices(invRes.data || []);
    } catch (err) {
      console.error('Failed to load student full details:', err);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleUpdateStudentPhoto = async (
    student: StudentRow,
    nextPhotoUrl: string | null
  ) => {
    try {
      const res = await api.put<StudentRow>(`/allocations/students/${student.id}/photo`, {
        photoUrl: nextPhotoUrl,
        removePhoto: nextPhotoUrl === null,
      });
      setSelectedStudent(res.data);
      setStudents((prev) => prev.map((s) => (s.id === student.id ? res.data : s)));
    } catch (err) {
      console.error('Failed to update student photo:', err);
    }
  };

  const handlePhotoFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    student: StudentRow
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        handleUpdateStudentPhoto(student, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get<StudentRow[]>('/allocations/students');
        setStudents(res.data || []);
      } catch (err) {
        console.error('Failed to fetch students:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.assignedBedCode || '').toLowerCase().includes(q)
    );
  }, [students, query]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Users size={20} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.55rem', fontWeight: 700, color: '#111827' }}>Students</h2>
            <p style={{ fontSize: '0.85rem', color: '#6b7280' }}>
              Directory of hostel residents and assigned beds ({students.length} total)
            </p>
          </div>
        </div>
        <button type="button" onClick={onGoToAllocations} className="btn btn-primary">
          <PlusCircle size={16} /> Assign Student Bed
        </button>
      </div>

      <div style={{ ...cardStyle, padding: '14px 18px', display: 'flex', alignItems: 'center', gap: '10px' }}>
        <Search size={16} color="#6b7280" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by GV ID, student name, email, or bed code..."
          style={{ border: 'none', outline: 'none', width: '100%', fontSize: '0.88rem', color: '#111827' }}
        />
      </div>

      <div style={{ ...cardStyle, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: '#eff6ff', borderBottom: '1px solid #dbeafe' }}>
              <th style={thStyle}>GV Student ID</th>
              <th style={thStyle}>Student Name</th>
              <th style={thStyle}>Assigned Bed</th>
              <th style={thStyle}>Status</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} style={{ padding: '32px', textAlign: 'center', color: '#6b7280' }}>
                  Loading students...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '36px', textAlign: 'center', color: '#6b7280' }}>
                  No students found. Only admin-added students appear here.
                </td>
              </tr>
            ) : (
              filtered.map((s) => (
                <tr key={s.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ ...tdStyle, fontWeight: 700, color: '#1d4ed8' }}>{s.studentCode}</td>
                  <td style={{ ...tdStyle, fontWeight: 600, color: '#111827' }}>{s.fullName}</td>
                  <td style={tdStyle}>{formatBedLabel(s.assignedBedCode)}</td>
                  <td style={tdStyle}>
                    <span className={`status-badge ${s.assignedBedId ? 'available' : 'pending'}`}>
                      {s.assignedBedId ? 'Active Resident' : 'Unassigned'}
                    </span>
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>
                    <button
                      type="button"
                      onClick={() => openStudentDetails(s)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '7px 14px',
                        borderRadius: '9999px',
                        border: '1px solid #bfdbfe',
                        background: '#eff6ff',
                        color: '#1d4ed8',
                        fontWeight: 600,
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <Eye size={14} /> View Details
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Student Full Details Modal */}
      {selectedStudent && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            zIndex: 60,
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '18px',
              width: '100%',
              maxWidth: '760px',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '26px',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              gap: '18px',
              color: '#111827',
            }}
          >
            {/* Header with Student Photograph */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #e5e7eb', paddingBottom: '16px', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                  {selectedStudent.photoUrl ? (
                    <img
                      src={selectedStudent.photoUrl}
                      alt={selectedStudent.fullName}
                      style={{
                        width: '96px',
                        height: '112px',
                        borderRadius: '12px',
                        objectFit: 'cover',
                        border: '2px solid #bfdbfe',
                        boxShadow: '0 4px 12px rgba(15, 23, 42, 0.1)',
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '96px',
                        height: '112px',
                        borderRadius: '12px',
                        background: '#eff6ff',
                        border: '1.5px dashed #93c5fd',
                        color: '#1d4ed8',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                      }}
                    >
                      <User size={34} />
                      <span style={{ fontSize: '0.68rem', fontWeight: 600 }}>No Photo</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '3px 8px',
                        borderRadius: '6px',
                        border: '1px solid #bfdbfe',
                        background: '#eff6ff',
                        color: '#1d4ed8',
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <Upload size={11} /> {selectedStudent.photoUrl ? 'Change' : 'Upload'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handlePhotoFileUpload(e, selectedStudent)}
                        style={{ display: 'none' }}
                      />
                    </label>
                    {selectedStudent.photoUrl && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStudentPhoto(selectedStudent, null)}
                        style={{
                          padding: '3px 7px',
                          borderRadius: '6px',
                          border: '1px solid #fecaca',
                          background: '#fef2f2',
                          color: '#dc2626',
                          fontSize: '0.68rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>{selectedStudent.fullName}</h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px', fontSize: '0.82rem', color: '#6b7280', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, color: '#1d4ed8' }}>{selectedStudent.studentCode}</span>
                    <span>•</span>
                    <span>{formatBedLabel(selectedStudent.assignedBedCode)}</span>
                  </div>
                  <div style={{ marginTop: '8px' }}>
                    <span className={`status-badge ${selectedStudent.assignedBedId ? 'available' : 'pending'}`}>
                      {selectedStudent.assignedBedId ? 'Active Resident' : 'Unassigned'}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                style={{ background: '#f3f4f6', border: 'none', borderRadius: '8px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#4b5563', flexShrink: 0 }}
              >
                <X size={17} />
              </button>
            </div>

            {/* 2-Column Personal & Parents Details */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
              <div style={{ padding: '14px 16px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#1d4ed8' }}>Student Information</div>
                <div style={{ fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <Mail size={14} color="#64748b" /> <span><strong>Email:</strong> {selectedStudent.email || '—'}</span>
                </div>
                <div style={{ fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <Phone size={14} color="#64748b" /> <span><strong>Contact:</strong> {selectedStudent.phone || '—'}</span>
                </div>
                <div style={{ fontSize: '0.84rem' }}>
                  <strong>Date of Birth:</strong> {selectedStudent.dateOfBirth ? new Date(selectedStudent.dateOfBirth).toLocaleDateString() : '—'}
                </div>
                <div style={{ fontSize: '0.84rem' }}>
                  <strong>Blood Group:</strong>{' '}
                  {selectedStudent.bloodGroup ? (
                    <span style={{ padding: '2px 8px', borderRadius: '9999px', background: '#fef2f2', color: '#dc2626', fontWeight: 700, fontSize: '0.75rem' }}>
                      {selectedStudent.bloodGroup}
                    </span>
                  ) : '—'}
                </div>
              </div>

              <div style={{ padding: '14px 16px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#1d4ed8' }}>Parents Details</div>
                <div style={{ fontSize: '0.84rem' }}>
                  <strong>Father&apos;s Name:</strong> {selectedStudent.fatherName || '—'}
                </div>
                <div style={{ fontSize: '0.84rem' }}>
                  <strong>Father&apos;s Contact:</strong> {selectedStudent.fatherPhone || '—'}
                </div>
                <div style={{ fontSize: '0.84rem', marginTop: '4px' }}>
                  <strong>Mother&apos;s Name:</strong> {selectedStudent.motherName || '—'}
                </div>
                <div style={{ fontSize: '0.84rem' }}>
                  <strong>Mother&apos;s Contact:</strong> {selectedStudent.motherPhone || '—'}
                </div>
              </div>
            </div>

            {/* Bed Assignment History */}
            <div style={{ padding: '14px 16px', borderRadius: '12px', border: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#111827', display: 'flex', alignItems: 'center', gap: '7px' }}>
                <BedDouble size={16} color="#1d4ed8" /> Bed Allocation &amp; Facility Details
              </div>
              {loadingDetails ? (
                <div style={{ fontSize: '0.82rem', color: '#6b7280' }}>Loading allocation history...</div>
              ) : history.length === 0 ? (
                <div style={{ fontSize: '0.82rem', color: '#6b7280' }}>No bed allocation records found.</div>
              ) : (
                history.map((h) => (
                  <div key={h.id} style={{ padding: '10px 12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', fontSize: '0.82rem' }}>
                    <div>
                      <strong style={{ color: '#1d4ed8' }}>{formatBedLabel(h.bedCode)}</strong> • {h.assignmentType} •{' '}
                      <span style={{ color: '#475569' }}>{h.remarks || 'Standard'}</span>
                    </div>
                    <div>
                      <strong>₹{Number(h.monthlyRentAmount || 0).toLocaleString()}</strong> • {new Date(h.assignedDate).toLocaleDateString()}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Invoices & Payments */}
            <div style={{ padding: '14px 16px', borderRadius: '12px', border: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#111827', display: 'flex', alignItems: 'center', gap: '7px' }}>
                <Receipt size={16} color="#1d4ed8" /> Billing &amp; Payment Receipts
              </div>
              {loadingDetails ? (
                <div style={{ fontSize: '0.82rem', color: '#6b7280' }}>Loading billing details...</div>
              ) : invoices.length === 0 ? (
                <div style={{ fontSize: '0.82rem', color: '#6b7280' }}>No invoices generated yet.</div>
              ) : (
                invoices.map((inv) => {
                  const total = Number(inv.totalAmount || 0);
                  const paid = Number(inv.paidAmount || 0);
                  const balance = Number(inv.pendingAmount ?? inv.balanceDue ?? Math.max(0, total - paid));
                  return (
                  <div key={inv.id} style={{ padding: '10px 12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.82rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <strong>{inv.invoiceNumber}</strong>
                      <span>
                        Total: <strong>₹{total.toLocaleString()}</strong> • Paid: <strong style={{ color: '#059669' }}>₹{paid.toLocaleString()}</strong> • Balance: <strong style={{ color: balance > 0 ? '#dc2626' : '#059669' }}>₹{balance.toLocaleString()}</strong> ({inv.status})
                      </span>
                    </div>
                    {inv.payments && inv.payments.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {inv.payments.map((p) => (
                          <span key={p.id} style={{ padding: '3px 8px', borderRadius: '6px', background: '#ecfdf5', color: '#047857', fontSize: '0.75rem', fontWeight: 600 }}>
                            {p.receiptNumber} • {p.paymentMode} • ₹{Number(p.amount || 0).toLocaleString()}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  );
                })
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                style={{ padding: '9px 20px', borderRadius: '8px', border: '1px solid #d1d5db', background: '#ffffff', color: '#374151', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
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

interface VisitorEntry {
  id: string;
  visitorName: string;
  phone: string;
  visitingStudent: string;
  purpose: string;
  checkInTime: string;
  checkedOut: boolean;
}

export const VisitorManagementPage: React.FC = () => {
  const [visitors, setVisitors] = useState<VisitorEntry[]>(() => {
    try {
      const saved = localStorage.getItem('gv_visitors_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [visitorName, setVisitorName] = useState('');
  const [phone, setPhone] = useState('');
  const [visitingStudent, setVisitingStudent] = useState('');
  const [purpose, setPurpose] = useState('Parent Visit');

  const saveVisitors = (next: VisitorEntry[]) => {
    setVisitors(next);
    localStorage.setItem('gv_visitors_v1', JSON.stringify(next));
  };

  const handleAddVisitor = (e: React.FormEvent) => {
    e.preventDefault();
    const entry: VisitorEntry = {
      id: Date.now().toString(),
      visitorName,
      phone,
      visitingStudent,
      purpose,
      checkInTime: new Date().toLocaleString(),
      checkedOut: false,
    };
    saveVisitors([entry, ...visitors]);
    setVisitorName('');
    setPhone('');
    setVisitingStudent('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <UserCheck size={20} />
        </div>
        <div>
          <h2 style={{ fontSize: '1.55rem', fontWeight: 700, color: '#111827' }}>Visitor Management</h2>
          <p style={{ fontSize: '0.85rem', color: '#6b7280' }}>Log campus visitors and track check-in / check-out times</p>
        </div>
      </div>

      <form onSubmit={handleAddVisitor} style={{ ...cardStyle, padding: '20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', alignItems: 'end' }}>
        <div>
          <label style={labelStyle}>Visitor Name *</label>
          <input required value={visitorName} onChange={(e) => setVisitorName(e.target.value)} placeholder="e.g. Rajesh Verma" style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>Phone *</label>
          <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 9876543210" style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>Visiting Student / GV ID *</label>
          <input required value={visitingStudent} onChange={(e) => setVisitingStudent(e.target.value)} placeholder="e.g. GV-2026-0001" style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>Purpose</label>
          <input value={purpose} onChange={(e) => setPurpose(e.target.value)} style={inputStyle} />
        </div>
        <button type="submit" className="btn btn-primary" style={{ justifyContent: 'center' }}>
          <PlusCircle size={16} /> Check In Visitor
        </button>
      </form>

      <div style={{ ...cardStyle, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: '#eff6ff', borderBottom: '1px solid #dbeafe' }}>
              <th style={thStyle}>Visitor</th>
              <th style={thStyle}>Phone</th>
              <th style={thStyle}>Visiting</th>
              <th style={thStyle}>Purpose</th>
              <th style={thStyle}>Check-In</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {visitors.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: '#6b7280' }}>
                  No visitors logged yet.
                </td>
              </tr>
            ) : (
              visitors.map((v) => (
                <tr key={v.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ ...tdStyle, fontWeight: 600, color: '#111827' }}>{v.visitorName}</td>
                  <td style={tdStyle}>{v.phone}</td>
                  <td style={tdStyle}>{v.visitingStudent}</td>
                  <td style={tdStyle}>{v.purpose}</td>
                  <td style={tdStyle}>{v.checkInTime}</td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>
                    {v.checkedOut ? (
                      <span className="status-badge maintenance">Checked Out</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => saveVisitors(visitors.map((x) => (x.id === v.id ? { ...x, checkedOut: true } : x)))}
                        className="btn btn-secondary"
                        style={{ padding: '5px 12px', fontSize: '0.76rem' }}
                      >
                        Check Out
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

interface LeaveEntry {
  id: string;
  studentName: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export const LeaveManagementPage: React.FC = () => {
  const [leaves, setLeaves] = useState<LeaveEntry[]>(() => {
    try {
      const saved = localStorage.getItem('gv_leaves_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [studentName, setStudentName] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [reason, setReason] = useState('');

  const saveLeaves = (next: LeaveEntry[]) => {
    setLeaves(next);
    localStorage.setItem('gv_leaves_v1', JSON.stringify(next));
  };

  const handleAddLeave = (e: React.FormEvent) => {
    e.preventDefault();
    saveLeaves([
      { id: Date.now().toString(), studentName, fromDate, toDate, reason, status: 'PENDING' },
      ...leaves,
    ]);
    setStudentName('');
    setFromDate('');
    setToDate('');
    setReason('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <CalendarCheck size={20} />
        </div>
        <div>
          <h2 style={{ fontSize: '1.55rem', fontWeight: 700, color: '#111827' }}>Leave Management</h2>
          <p style={{ fontSize: '0.85rem', color: '#6b7280' }}>Approve or reject student gate-pass and home-leave requests</p>
        </div>
      </div>

      <form onSubmit={handleAddLeave} style={{ ...cardStyle, padding: '20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', alignItems: 'end' }}>
        <div>
          <label style={labelStyle}>Student Name / GV ID *</label>
          <input required value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="e.g. GV-2026-0001" style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>From Date *</label>
          <input type="date" required value={fromDate} onChange={(e) => setFromDate(e.target.value)} style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>To Date *</label>
          <input type="date" required value={toDate} onChange={(e) => setToDate(e.target.value)} style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>Reason *</label>
          <input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Home visit / Medical" style={inputStyle} />
        </div>
        <button type="submit" className="btn btn-primary" style={{ justifyContent: 'center' }}>
          <PlusCircle size={16} /> Add Leave
        </button>
      </form>

      <div style={{ ...cardStyle, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: '#eff6ff', borderBottom: '1px solid #dbeafe' }}>
              <th style={thStyle}>Student</th>
              <th style={thStyle}>From</th>
              <th style={thStyle}>To</th>
              <th style={thStyle}>Reason</th>
              <th style={thStyle}>Status</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>Decision</th>
            </tr>
          </thead>
          <tbody>
            {leaves.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: '#6b7280' }}>
                  No leave requests recorded.
                </td>
              </tr>
            ) : (
              leaves.map((l) => (
                <tr key={l.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ ...tdStyle, fontWeight: 600, color: '#111827' }}>{l.studentName}</td>
                  <td style={tdStyle}>{l.fromDate}</td>
                  <td style={tdStyle}>{l.toDate}</td>
                  <td style={tdStyle}>{l.reason}</td>
                  <td style={tdStyle}>
                    <span className={`status-badge ${l.status === 'APPROVED' ? 'available' : l.status === 'REJECTED' ? 'overdue' : 'pending'}`}>
                      {l.status}
                    </span>
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>
                    {l.status === 'PENDING' && (
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => saveLeaves(leaves.map((x) => (x.id === l.id ? { ...x, status: 'APPROVED' } : x)))}
                          style={{ padding: '5px 10px', borderRadius: '6px', border: 'none', background: '#ecfdf5', color: '#059669', fontWeight: 600, fontSize: '0.76rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                        >
                          <Check size={13} /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => saveLeaves(leaves.map((x) => (x.id === l.id ? { ...x, status: 'REJECTED' } : x)))}
                          style={{ padding: '5px 10px', borderRadius: '6px', border: 'none', background: '#fef2f2', color: '#dc2626', fontWeight: 600, fontSize: '0.76rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                        >
                          <X size={13} /> Reject
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const ReportsAnalyticsPage: React.FC<{
  buildings: Building[];
  stats: OccupancyStats | null;
  billingSummary: BillingSummary | null;
}> = ({ buildings, stats, billingSummary }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <BarChart3 size={20} />
        </div>
        <div>
          <h2 style={{ fontSize: '1.55rem', fontWeight: 700, color: '#111827' }}>Reports &amp; Analytics</h2>
          <p style={{ fontSize: '0.85rem', color: '#6b7280' }}>Building-wise capacity, occupancy, and billing performance</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
        <div style={{ ...cardStyle, padding: '18px' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#6b7280' }}>TOTAL BUILDINGS</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#1d4ed8', marginTop: '4px' }}>{buildings.length}</div>
        </div>
        <div style={{ ...cardStyle, padding: '18px' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#6b7280' }}>OCCUPIED / TOTAL BEDS</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#111827', marginTop: '4px' }}>
            {stats?.occupiedBeds || 0} / {stats?.totalBeds || 0}
          </div>
        </div>
        <div style={{ ...cardStyle, padding: '18px' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#6b7280' }}>COLLECTED REVENUE</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#059669', marginTop: '4px' }}>
            ₹{(billingSummary?.totalCollected || 0).toLocaleString()}
          </div>
        </div>
        <div style={{ ...cardStyle, padding: '18px' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#6b7280' }}>OVERDUE BALANCE</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#dc2626', marginTop: '4px' }}>
            ₹{(billingSummary?.totalOverdue || 0).toLocaleString()}
          </div>
        </div>
      </div>

      <div style={{ ...cardStyle, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: '#eff6ff', borderBottom: '1px solid #dbeafe' }}>
              <th style={thStyle}>Building</th>
              <th style={thStyle}>Code</th>
              <th style={thStyle}>Rooms</th>
              <th style={thStyle}>Occupied / Total Beds</th>
              <th style={thStyle}>Occupancy %</th>
            </tr>
          </thead>
          <tbody>
            {buildings.map((b) => (
              <tr key={b.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ ...tdStyle, fontWeight: 600, color: '#111827' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <Building2 size={15} color="#1d4ed8" /> {b.name}
                  </span>
                </td>
                <td style={tdStyle}>{b.code}</td>
                <td style={tdStyle}>{b.totalRooms}</td>
                <td style={tdStyle}>{b.occupiedBeds} / {b.totalBeds}</td>
                <td style={{ ...tdStyle, fontWeight: 700, color: '#1d4ed8' }}>{b.occupancyPercentage}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const SettingsRolesPage: React.FC<{ user: UserProfile | null }> = ({ user }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Settings size={20} />
        </div>
        <div>
          <h2 style={{ fontSize: '1.55rem', fontWeight: 700, color: '#111827' }}>Settings &amp; Roles</h2>
          <p style={{ fontSize: '0.85rem', color: '#6b7280' }}>Account permissions, default tariff rules, and mess timings</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
        <div style={{ ...cardStyle, padding: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: '#111827' }}>
            <ShieldCheck size={18} color="#1d4ed8" /> Signed-In Operator
          </div>
          <div style={{ fontSize: '0.88rem', color: '#374151' }}>
            <div><strong>Name:</strong> {user ? `${user.firstName} ${user.lastName}` : 'Admin'}</div>
            <div><strong>Email:</strong> {user?.email || '—'}</div>
            <div><strong>Role:</strong> {user?.role || 'ADMIN'}</div>
          </div>
        </div>

        <div style={{ ...cardStyle, padding: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ fontWeight: 700, color: '#111827' }}>Tariff &amp; Mess Defaults</div>
          <div style={{ fontSize: '0.86rem', color: '#374151', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div><strong>Base Bed (With Mess, Non-AC):</strong> ₹1,80,000</div>
            <div><strong>Mess Fee:</strong> ₹30,000 per student/bed</div>
            <div><strong>Optional AC Add-on:</strong> +₹15,000 per bed</div>
          </div>
        </div>
      </div>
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
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.76rem',
  fontWeight: 600,
  color: '#374151',
  marginBottom: '4px',
};

export const StudentPortalPage: React.FC<{ onLogout: () => void }> = ({ onLogout }) => {
  const [profile, setProfile] = useState<StudentRow | null>(null);
  const [invoices, setInvoices] = useState<StudentInvoice[]>([]);
  const [requests, setRequests] = useState<Array<{ id: string; title: string; category: string; status: string; createdAt: string }>>([]);
  const [messUpcoming, setMessUpcoming] = useState<{ mealType: string; timeRange: string; items: string; dayLabel: string } | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('ELECTRICAL');
  const [msg, setMsg] = useState('');

  const loadPortal = async () => {
    try {
      const profRes = await api.get<StudentRow>('/auth/my-student-profile');
      setProfile(profRes.data);
      const [invRes, reqRes, messRes] = await Promise.all([
        api.get<StudentInvoice[]>(`/billing/student/${profRes.data.id}/invoices`),
        api.get('/service-requests/my'),
        api.get('/mess/schedule'),
      ]);
      setInvoices(invRes.data || []);
      setRequests(reqRes.data || []);
      setMessUpcoming(messRes.data?.upcomingMeal || null);
    } catch (err) {
      console.error('Failed to load student portal:', err);
    }
  };

  useEffect(() => {
    loadPortal();
  }, []);

  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    try {
      await api.post('/service-requests', { title, description, category, priority: 'MEDIUM' });
      setTitle('');
      setDescription('');
      setMsg('Complaint submitted successfully!');
      loadPortal();
    } catch (err: any) {
      setMsg(err.response?.data?.message || 'Failed to submit request.');
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f4f7fb', padding: '24px 32px', color: '#111827' }}>
      <div style={{ maxWidth: '1080px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Header */}
        <div style={{ ...cardStyle, padding: '18px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            {profile?.photoUrl ? (
              <img src={profile.photoUrl} alt={profile.fullName} style={{ width: '54px', height: '54px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #bfdbfe' }} />
            ) : (
              <div style={{ width: '54px', height: '54px', borderRadius: '50%', background: '#1d4ed8', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
                <User size={24} />
              </div>
            )}
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Welcome, {profile?.fullName || 'Student'}</h2>
              <div style={{ fontSize: '0.82rem', color: '#6b7280' }}>
                <strong style={{ color: '#1d4ed8' }}>{profile?.studentCode || '—'}</strong> • Bed: <strong>{profile?.assignedBedCode || 'Unassigned'}</strong>
              </div>
            </div>
          </div>
          <button type="button" onClick={onLogout} className="btn btn-secondary">
            Sign Out
          </button>
        </div>

        {/* Upcoming Mess Meal */}
        {messUpcoming && (
          <div style={{ ...cardStyle, padding: '18px 22px', background: '#eff6ff', borderColor: '#bfdbfe' }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#1d4ed8' }}>
              UPCOMING MESS MEAL • {messUpcoming.dayLabel} ({messUpcoming.timeRange})
            </div>
            <div style={{ fontSize: '1rem', fontWeight: 700, marginTop: '4px' }}>{messUpcoming.mealType}</div>
            <div style={{ fontSize: '0.86rem', color: '#334155', marginTop: '2px' }}>{messUpcoming.items}</div>
          </div>
        )}

        {/* Invoices & Complaints */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px' }}>
          <div style={{ ...cardStyle, padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>My Invoices &amp; Receipts</h3>
            {invoices.length === 0 ? (
              <div style={{ fontSize: '0.84rem', color: '#6b7280' }}>No invoices found.</div>
            ) : (
              invoices.map((inv) => {
                const total = Number(inv.totalAmount || 0);
                const paid = Number(inv.paidAmount || 0);
                const balance = Number(inv.pendingAmount ?? inv.balanceDue ?? Math.max(0, total - paid));
                return (
                  <div key={inv.id} style={{ padding: '10px 12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '0.82rem' }}>
                    <div style={{ fontWeight: 700 }}>{inv.invoiceNumber} ({inv.status})</div>
                    <div>Total: ₹{total.toLocaleString()} • Paid: ₹{paid.toLocaleString()} • Balance: ₹{balance.toLocaleString()}</div>
                  </div>
                );
              })
            )}
          </div>

          <div style={{ ...cardStyle, padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Raise Maintenance / Complaint</h3>
            {msg && <div style={{ fontSize: '0.8rem', color: '#059669', fontWeight: 600 }}>{msg}</div>}
            <form onSubmit={handleSubmitComplaint} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Issue title *" style={inputStyle} />
              <select value={category} onChange={(e) => setCategory(e.target.value)} style={inputStyle}>
                <option value="ELECTRICAL">Electrical</option>
                <option value="PLUMBING">Plumbing</option>
                <option value="CLEANING">Cleaning</option>
                <option value="OTHER">Other</option>
              </select>
              <textarea required rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the issue..." style={inputStyle} />
              <button type="submit" className="btn btn-primary" style={{ justifyContent: 'center' }}>Submit Request</button>
            </form>
            {requests.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '6px' }}>
                {requests.map((r) => (
                  <div key={r.id} style={{ fontSize: '0.78rem', padding: '7px 10px', borderRadius: '6px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between' }}>
                    <span>{r.title}</span>
                    <strong>{r.status}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
