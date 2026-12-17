import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { Building, OccupancyStats, BillingSummary, UserProfile } from '../types';
import { MessMenuPage } from './MessMenuPage';
import { useLanguage } from '../i18n/LanguageContext';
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
  Printer,
  KeyRound,
  Power,
  Copy,
  LayoutGrid,
  Wallet,
  CreditCard,
  LogOut,
  Utensils,
  Shirt,
  Clock,
  Bell,
  FileText,
  RotateCcw,
  Download,
  Pencil,
  Trash2,
  EyeOff,
  Lock,
} from 'lucide-react';

interface StudentRow {
  id: string;
  studentCode: string;
  fullName: string;
  email: string;
  assignedBedId?: string | null;
  assignedBedCode?: string | null;
  buildingName?: string | null;
  buildingCode?: string | null;
  floorNumber?: number | null;
  roomNumber?: string | null;
  bedNumber?: string | null;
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
  bedCode?: string;
  dueDate?: string;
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
  userRole?: string;
  onGoToAllocations: () => void;
}> = ({ buildings, userRole = 'ADMIN', onGoToAllocations }) => {
  const isAdmin = userRole === 'ADMIN';
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [editingStudent, setEditingStudent] = useState(false);
  const [editFullName, setEditFullName] = useState('');
  const [editStudentCode, setEditStudentCode] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDob, setEditDob] = useState('');
  const [editBloodGroup, setEditBloodGroup] = useState('');
  const [editFatherName, setEditFatherName] = useState('');
  const [editFatherPhone, setEditFatherPhone] = useState('');
  const [editMotherName, setEditMotherName] = useState('');
  const [editMotherPhone, setEditMotherPhone] = useState('');
  const [savingStudentEdit, setSavingStudentEdit] = useState(false);
  const [studentEditMsg, setStudentEditMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const [studentScope, setStudentScope] = useState<'CURRENT' | 'ALL'>('CURRENT');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedStudent, setSelectedStudent] = useState<StudentRow | null>(null);
  const [history, setHistory] = useState<StudentAllocationHistory[]>([]);
  const [invoices, setInvoices] = useState<StudentInvoice[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [activeSlip, setActiveSlip] = useState<{
    invoice: StudentInvoice;
    payment: NonNullable<StudentInvoice['payments']>[number];
    slipNumber: number;
    previouslyPaid: number;
    balanceAfterSlip: number;
  } | null>(null);
  const [depositInvoice, setDepositInvoice] = useState<StudentInvoice | null>(null);
  const [depositAmount, setDepositAmount] = useState('');
  const [depositMode, setDepositMode] = useState('CASH');
  const [depositRef, setDepositRef] = useState('');
  const [depositing, setDepositing] = useState(false);

  const openSlipForPayment = (inv: StudentInvoice, paymentIndex: number) => {
    const sorted = [...(inv.payments || [])].sort(
      (a, b) => new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime()
    );
    const payment = sorted[paymentIndex];
    if (!payment) return;
    const previouslyPaid = sorted
      .slice(0, paymentIndex)
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const cumulativePaid = previouslyPaid + Number(payment.amount || 0);
    const balanceAfterSlip = Math.max(0, Number(inv.totalAmount || 0) - cumulativePaid);
    setActiveSlip({
      invoice: inv,
      payment,
      slipNumber: paymentIndex + 1,
      previouslyPaid,
      balanceAfterSlip,
    });
  };

  const handleDepositAndGenerateSlip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !depositInvoice) return;
    setDepositing(true);
    try {
      const payRes = await api.post<{ id: string }>('/billing/payments', {
        rentInvoiceId: depositInvoice.id,
        amount: parseFloat(depositAmount),
        paymentMode: depositMode,
        transactionReference: depositRef || `${depositMode}-DEPOSIT`,
      });
      const invRes = await api.get<StudentInvoice[]>(`/billing/student/${selectedStudent.id}/invoices`);
      const latest = invRes.data || [];
      setInvoices(latest);
      const updatedInv = latest.find((i) => i.id === depositInvoice.id);
      setDepositInvoice(null);
      setDepositRef('');
      if (updatedInv) {
        const sorted = [...(updatedInv.payments || [])].sort(
          (a, b) => new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime()
        );
        const idx = sorted.findIndex((p) => p.id === payRes.data.id);
        openSlipForPayment(updatedInv, idx >= 0 ? idx : Math.max(0, sorted.length - 1));
      }
    } catch (err) {
      console.error('Deposit failed:', err);
    } finally {
      setDepositing(false);
    }
  };

  const formatBedLabel = (bedCode?: string | null) => {
    if (!bedCode) return 'Unassigned';
    const matched = buildings.find((b) => bedCode.startsWith(`${b.code}-`) || bedCode === b.code);
    return matched ? `${matched.name} (${bedCode})` : bedCode;
  };

  const openStudentDetails = async (student: StudentRow) => {
    setSelectedStudent(student);
    setEditingStudent(false);
    setStudentEditMsg(null);
    setEditFullName(student.fullName || '');
    setEditStudentCode(student.studentCode || '');
    setEditEmail(student.email || '');
    setEditPhone(student.phone || '');
    setEditDob(student.dateOfBirth ? String(student.dateOfBirth).slice(0, 10) : '');
    setEditBloodGroup(student.bloodGroup || '');
    setEditFatherName(student.fatherName || '');
    setEditFatherPhone(student.fatherPhone || '');
    setEditMotherName(student.motherName || '');
    setEditMotherPhone(student.motherPhone || '');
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

  const handleSaveStudentDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !isAdmin) return;
    setSavingStudentEdit(true);
    setStudentEditMsg(null);
    try {
      const res = await api.put<StudentRow>(`/allocations/students/${selectedStudent.id}`, {
        fullName: editFullName,
        studentCode: editStudentCode,
        email: editEmail,
        phone: editPhone,
        dateOfBirth: editDob ? new Date(editDob).toISOString() : null,
        bloodGroup: editBloodGroup,
        fatherName: editFatherName,
        fatherPhone: editFatherPhone,
        motherName: editMotherName,
        motherPhone: editMotherPhone,
      });
      setSelectedStudent(res.data);
      setStudents((prev) => prev.map((s) => (s.id === selectedStudent.id ? res.data : s)));
      setEditingStudent(false);
      setStudentEditMsg({ text: 'Student details updated and saved.' });
    } catch (err: any) {
      setStudentEditMsg({
        text: err.response?.data?.message || 'Failed to update student details.',
        isError: true,
      });
    } finally {
      setSavingStudentEdit(false);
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

  const currentStudentsCount = useMemo(
    () => students.filter((s) => !!s.assignedBedId).length,
    [students]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      if (studentScope === 'CURRENT' && !s.assignedBedId) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.assignedBedCode || '').toLowerCase().includes(q)
      );
    });
  }, [students, query, studentScope]);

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

      {/* Student Filter Tabs: Current vs All (incl. Past) */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap',
          background: '#ffffff',
          padding: '6px',
          borderRadius: '12px',
          border: '1px solid #e5e7eb',
          alignSelf: 'flex-start',
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
        }}
      >
        {(
          [
            { id: 'CURRENT', label: `Current Students in Hostel Manager (${currentStudentsCount})` },
            { id: 'ALL', label: `All Students incl. Past (${students.length})` },
          ] as const
        ).map((tab) => {
          const active = studentScope === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStudentScope(tab.id)}
              style={{
                padding: '8px 16px',
                borderRadius: '9px',
                border: 'none',
                background: active ? '#1d4ed8' : 'transparent',
                color: active ? '#ffffff' : '#4b5563',
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              {tab.label}
            </button>
          );
        })}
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
                  <td style={tdStyle}>{s.assignedBedId ? formatBedLabel(s.assignedBedCode) : 'Past / Vacated'}</td>
                  <td style={tdStyle}>
                    <span className={`status-badge ${s.assignedBedId ? 'available' : 'maintenance'}`}>
                      {s.assignedBedId ? 'Active Resident' : 'Past Student'}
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
                  {isAdmin && (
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
                  )}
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
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingStudent((prev) => !prev);
                      setStudentEditMsg(null);
                    }}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '8px',
                      border: '1px solid #93c5fd',
                      background: editingStudent ? '#1d4ed8' : '#eff6ff',
                      color: editingStudent ? '#ffffff' : '#1d4ed8',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {editingStudent ? 'Cancel Edit' : 'Edit Student Details'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedStudent(null)}
                  style={{ background: '#f3f4f6', border: 'none', borderRadius: '8px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#4b5563' }}
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            {studentEditMsg && (
              <div style={{ padding: '9px 12px', borderRadius: '8px', background: studentEditMsg.isError ? '#fef2f2' : '#ecfdf5', border: `1px solid ${studentEditMsg.isError ? '#fecaca' : '#a7f3d0'}`, color: studentEditMsg.isError ? '#dc2626' : '#047857', fontSize: '0.8rem', fontWeight: 600 }}>
                {studentEditMsg.text}
              </div>
            )}

            {isAdmin && editingStudent && (
              <form onSubmit={handleSaveStudentDetails} style={{ padding: '16px', borderRadius: '12px', background: '#eff6ff', border: '1px solid #bfdbfe', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#1e3a8a' }}>
                  Edit Student &amp; Parents Information (Admin Only)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1e3a8a', display: 'block', marginBottom: '3px' }}>Full Name *</label>
                    <input required value={editFullName} onChange={(e) => setEditFullName(e.target.value)} style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1e3a8a', display: 'block', marginBottom: '3px' }}>GV Student ID *</label>
                    <input required value={editStudentCode} onChange={(e) => setEditStudentCode(e.target.value)} style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1e3a8a', display: 'block', marginBottom: '3px' }}>Email *</label>
                    <input type="email" required value={editEmail} onChange={(e) => setEditEmail(e.target.value)} style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1e3a8a', display: 'block', marginBottom: '3px' }}>Student Contact</label>
                    <input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1e3a8a', display: 'block', marginBottom: '3px' }}>Date of Birth</label>
                    <input type="date" value={editDob} onChange={(e) => setEditDob(e.target.value)} style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1e3a8a', display: 'block', marginBottom: '3px' }}>Blood Group</label>
                    <select value={editBloodGroup} onChange={(e) => setEditBloodGroup(e.target.value)} style={inputStyle}>
                      <option value="">Select</option>
                      {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                        <option key={bg} value={bg}>{bg}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1e3a8a', display: 'block', marginBottom: '3px' }}>Father's Name</label>
                    <input value={editFatherName} onChange={(e) => setEditFatherName(e.target.value)} style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1e3a8a', display: 'block', marginBottom: '3px' }}>Father's Contact</label>
                    <input value={editFatherPhone} onChange={(e) => setEditFatherPhone(e.target.value)} style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1e3a8a', display: 'block', marginBottom: '3px' }}>Mother's Name</label>
                    <input value={editMotherName} onChange={(e) => setEditMotherName(e.target.value)} style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1e3a8a', display: 'block', marginBottom: '3px' }}>Mother's Contact</label>
                    <input value={editMotherPhone} onChange={(e) => setEditMotherPhone(e.target.value)} style={inputStyle} />
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" disabled={savingStudentEdit} className="btn btn-primary">
                    {savingStudentEdit ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            )}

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
                  const sortedPayments = [...(inv.payments || [])].sort(
                    (a, b) => new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime()
                  );
                  return (
                  <div key={inv.id} style={{ padding: '10px 12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.82rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                      <strong>{inv.invoiceNumber}</strong>
                      <span>
                        Total: <strong>₹{total.toLocaleString()}</strong> • Paid: <strong style={{ color: '#059669' }}>₹{paid.toLocaleString()}</strong> • Balance: <strong style={{ color: balance > 0 ? '#dc2626' : '#059669' }}>₹{balance.toLocaleString()}</strong> ({inv.status})
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                      {sortedPayments.map((p, idx) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => openSlipForPayment(inv, idx)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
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
                          <Receipt size={12} /> View Slip {idx + 1} (₹{Number(p.amount || 0).toLocaleString()} • {p.paymentMode})
                        </button>
                      ))}
                      {balance > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setDepositInvoice(inv);
                            setDepositAmount(String(balance));
                            setDepositMode('CASH');
                            setDepositRef('');
                          }}
                          style={{
                            padding: '4px 10px',
                            borderRadius: '9999px',
                            border: 'none',
                            background: '#1d4ed8',
                            color: '#ffffff',
                            fontSize: '0.74rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          + Generate Slip {sortedPayments.length + 1}
                        </button>
                      )}
                    </div>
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

      {/* Deposit & Generate Next Slip Modal */}
      {depositInvoice && selectedStudent && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', zIndex: 70 }}>
          <form onSubmit={handleDepositAndGenerateSlip} style={{ background: '#ffffff', width: '420px', maxWidth: '100%', borderRadius: '14px', padding: '22px', boxShadow: '0 20px 50px rgba(15, 23, 42, 0.28)', display: 'flex', flexDirection: 'column', gap: '12px', color: '#111827' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ fontSize: '1.02rem', fontWeight: 700 }}>Deposit &amp; Generate Slip</h4>
              <button type="button" onClick={() => setDepositInvoice(null)} style={{ background: '#f3f4f6', border: 'none', borderRadius: '6px', padding: '5px', cursor: 'pointer' }}>
                <X size={15} />
              </button>
            </div>
            <div style={{ fontSize: '0.8rem', color: '#475569' }}>
              {selectedStudent.fullName} ({selectedStudent.studentCode}) • {depositInvoice.invoiceNumber}
            </div>
            <div>
              <label style={labelStyle}>Amount Paying Now (₹) *</label>
              <input type="number" required min={1} value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Payment Mode</label>
              <select value={depositMode} onChange={(e) => setDepositMode(e.target.value)} style={inputStyle}>
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="SCANNER">Scanner (QR)</option>
                <option value="INSTALLMENT">Installment</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>Reference / Note</label>
              <input value={depositRef} onChange={(e) => setDepositRef(e.target.value)} placeholder="UTR / Receipt / Note" style={inputStyle} />
            </div>
            <button type="submit" disabled={depositing} className="btn btn-primary" style={{ justifyContent: 'center', marginTop: '4px' }}>
              {depositing ? 'Generating Slip...' : 'Save Deposit & View Slip'}
            </button>
          </form>
        </div>
      )}

      {/* Official Green View Payment Slip Modal */}
      {activeSlip && selectedStudent && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', zIndex: 80 }}>
          <div style={{ background: '#ffffff', width: '600px', maxWidth: '100%', maxHeight: '92vh', overflowY: 'auto', borderRadius: '14px', padding: '24px', boxShadow: '0 24px 60px rgba(15, 23, 42, 0.3)', color: '#111827' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #1e3a8a', paddingBottom: '12px', marginBottom: '14px' }}>
              <div>
                <div style={{ fontSize: '1.12rem', fontWeight: 800, color: '#1e3a8a' }}>HOSTEL MANAGER</div>
                <div style={{ fontSize: '0.74rem', color: '#475569' }}>200 Mtr. Bidholi, UPES Campus, Dehradun • Contact: 9675715268</div>
                <div style={{ fontSize: '0.7rem', color: '#64748b' }}>GSTIN: 05AAPFG6934L2ZU</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ padding: '4px 11px', borderRadius: '9999px', background: '#1d4ed8', color: '#ffffff', fontWeight: 800, fontSize: '0.8rem' }}>
                  SLIP #{activeSlip.slipNumber}
                </span>
                <button type="button" onClick={() => setActiveSlip(null)} style={{ background: '#f3f4f6', border: 'none', borderRadius: '8px', padding: '6px', cursor: 'pointer' }}>
                  <X size={16} />
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
              <div><strong>Receipt No:</strong> {activeSlip.payment.receiptNumber}</div>
              <div><strong>Date:</strong> {new Date(activeSlip.payment.paymentDate).toLocaleDateString()}</div>
              <div><strong>Bed:</strong> {formatBedLabel(selectedStudent.assignedBedCode)}</div>
            </div>

            <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '0.84rem', marginBottom: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div><strong>Amount Received From:</strong> {selectedStudent.fullName} ({selectedStudent.studentCode})</div>
              <div><strong>Paid (This Slip):</strong> <strong style={{ color: '#059669' }}>₹{Number(activeSlip.payment.amount).toLocaleString()}</strong></div>
              <div><strong>Purpose:</strong> Hostel Fee • Slip #{activeSlip.slipNumber} ({activeSlip.invoice.invoiceNumber})</div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', border: '1px solid #cbd5e1' }}>
                <thead>
                  <tr style={{ background: '#eff6ff' }}>
                    <th colSpan={2} style={{ padding: '6px 10px', textAlign: 'left', borderBottom: '1px solid #cbd5e1', color: '#1e3a8a' }}>Account Split Summary</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ padding: '5px 10px', borderBottom: '1px solid #e2e8f0' }}>Total Amount</td>
                    <td style={{ padding: '5px 10px', borderBottom: '1px solid #e2e8f0', textAlign: 'right', fontWeight: 700 }}>₹{Number(activeSlip.invoice.totalAmount).toLocaleString()}</td>
                  </tr>
                  {activeSlip.slipNumber > 1 && (
                    <tr>
                      <td style={{ padding: '5px 10px', borderBottom: '1px solid #e2e8f0' }}>Previously Paid</td>
                      <td style={{ padding: '5px 10px', borderBottom: '1px solid #e2e8f0', textAlign: 'right' }}>₹{activeSlip.previouslyPaid.toLocaleString()}</td>
                    </tr>
                  )}
                  <tr>
                    <td style={{ padding: '5px 10px', borderBottom: '1px solid #e2e8f0' }}>Paid (Slip #{activeSlip.slipNumber})</td>
                    <td style={{ padding: '5px 10px', borderBottom: '1px solid #e2e8f0', textAlign: 'right', fontWeight: 700, color: '#059669' }}>₹{Number(activeSlip.payment.amount).toLocaleString()}</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '5px 10px', fontWeight: 700 }}>Balance Due</td>
                    <td style={{ padding: '5px 10px', textAlign: 'right', fontWeight: 800, color: activeSlip.balanceAfterSlip > 0 ? '#dc2626' : '#059669' }}>₹{activeSlip.balanceAfterSlip.toLocaleString()}</td>
                  </tr>
                </tbody>
              </table>

              <div style={{ border: '1px solid #cbd5e1', borderRadius: '4px', padding: '10px', fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <div style={{ fontWeight: 700, color: '#1e3a8a', borderBottom: '1px solid #e2e8f0', paddingBottom: '4px' }}>Payment Made By</div>
                <div><strong>Mode:</strong> {activeSlip.payment.paymentMode}</div>
                <div><strong>Ref:</strong> {activeSlip.payment.transactionReference}</div>
                <div style={{ marginTop: 'auto', fontSize: '0.7rem', color: '#64748b', fontStyle: 'italic' }}>Fee Not Refundable</div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" onClick={() => window.print()} className="btn btn-primary">
                <Printer size={15} /> Print Slip #{activeSlip.slipNumber}
              </button>
              <button type="button" onClick={() => setActiveSlip(null)} className="btn btn-secondary">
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

interface StaffAccount {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  password?: string;
  role: 'SUPERVISOR' | 'MESS_INCHARGE' | 'WARDEN';
  isActive: boolean;
  createdAt?: string;
  assignedBuildingIds: string[];
}

export const SettingsRolesPage: React.FC<{ user: UserProfile | null; buildings?: Building[] }> = ({
  user,
  buildings = [],
}) => {
  const [staff, setStaff] = useState<StaffAccount[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(true);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'SUPERVISOR' | 'MESS_INCHARGE' | 'WARDEN'>('SUPERVISOR');
  const [selectedBuildingIds, setSelectedBuildingIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<StaffAccount | null>(null);
  const [editingStaff, setEditingStaff] = useState(false);
  const [editStaffFirstName, setEditStaffFirstName] = useState('');
  const [editStaffLastName, setEditStaffLastName] = useState('');
  const [editStaffEmail, setEditStaffEmail] = useState('');
  const [editStaffPhone, setEditStaffPhone] = useState('');
  const [editStaffPassword, setEditStaffPassword] = useState('');
  const [editStaffRole, setEditStaffRole] = useState<'SUPERVISOR' | 'MESS_INCHARGE' | 'WARDEN'>('SUPERVISOR');
  const [editStaffBuildings, setEditStaffBuildings] = useState<string[]>([]);
  const [savingStaffEdit, setSavingStaffEdit] = useState(false);
  const [staffEditMsg, setStaffEditMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const [copiedStaffField, setCopiedStaffField] = useState<string | null>(null);
  const [settingsTab, setSettingsTab] = useState<'staff' | 'roles' | 'notifications' | 'audit'>('staff');
  const [staffPhotoUrl, setStaffPhotoUrl] = useState<string | null>(null);
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [accessScopes, setAccessScopes] = useState({
    manageData: true,
    viewReports: true,
    handleComplaints: false,
  });
  const [staffSearch, setStaffSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'SUPERVISOR' | 'WARDEN' | 'MESS_INCHARGE'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'DISABLED'>('ALL');
  const [notifPrefs, setNotifPrefs] = useState({
    portalRequests: true,
    laundryPickups: true,
    overduePayments: true,
    messUpdates: true,
    complaintAlerts: true,
  });

  const openStaffDetails = (member: StaffAccount, startInEdit = false) => {
    setSelectedStaff(member);
    setEditingStaff(startInEdit);
    setEditStaffFirstName(member.firstName);
    setEditStaffLastName(member.lastName);
    setEditStaffEmail(member.email);
    setEditStaffPhone(member.phoneNumber || '');
    setEditStaffPassword(member.password || '');
    setEditStaffRole(member.role);
    setEditStaffBuildings(member.assignedBuildingIds || []);
    setStaffEditMsg(null);
  };

  const handleCopyStaffField = (val: string, key: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedStaffField(key);
    setTimeout(() => setCopiedStaffField(null), 1500);
  };

  const toggleEditStaffBuilding = (id: string) => {
    setEditStaffBuildings((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSaveStaffEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff) return;
    setSavingStaffEdit(true);
    setStaffEditMsg(null);
    try {
      const res = await api.put<StaffAccount>(`/auth/staff/${selectedStaff.id}`, {
        firstName: editStaffFirstName,
        lastName: editStaffLastName,
        email: editStaffEmail,
        phoneNumber: editStaffPhone,
        password: editStaffPassword && editStaffPassword !== (selectedStaff.password || '') ? editStaffPassword : null,
        role: editStaffRole,
        assignedBuildingIds: editStaffRole === 'MESS_INCHARGE' ? [] : editStaffBuildings,
      });
      setSelectedStaff(res.data);
      setStaff((prev) => prev.map((s) => (s.id === selectedStaff.id ? res.data : s)));
      setEditingStaff(false);
      setStaffEditMsg({ text: 'Staff details updated and saved.' });
    } catch (err: any) {
      setStaffEditMsg({
        text: err.response?.data?.message || 'Failed to update staff details.',
        isError: true,
      });
    } finally {
      setSavingStaffEdit(false);
    }
  };

  const loadStaff = async () => {
    setLoadingStaff(true);
    try {
      const res = await api.get<StaffAccount[]>('/auth/staff');
      setStaff(res.data || []);
    } catch (err) {
      console.error('Failed to load staff accounts:', err);
    } finally {
      setLoadingStaff(false);
    }
  };

  useEffect(() => {
    loadStaff();
  }, []);

  const toggleBuilding = (id: string) => {
    setSelectedBuildingIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await api.post('/auth/staff', {
        firstName,
        lastName,
        email,
        phoneNumber,
        password,
        role,
        assignedBuildingIds: role === 'MESS_INCHARGE' ? [] : selectedBuildingIds,
      });
      setFeedback({
        text: `Created ${role.replace('_', ' ')} account for ${firstName} ${lastName} (${email}).`,
      });
      const createdEmail = email.trim().toLowerCase();
      setFirstName('');
      setLastName('');
      setEmail('');
      setPhoneNumber('');
      setPassword('');
      setSelectedBuildingIds([]);
      const listRes = await api.get<StaffAccount[]>('/auth/staff');
      const latestStaff = listRes.data || [];
      setStaff(latestStaff);
      const createdMember = latestStaff.find((s) => s.email.toLowerCase() === createdEmail);
      if (createdMember) {
        openStaffDetails(createdMember);
      }
    } catch (err: any) {
      setFeedback({
        text: err.response?.data?.message || 'Failed to create staff account. Password must have 6+ chars with upper, lower, and digit.',
        isError: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (member: StaffAccount) => {
    try {
      await api.put(`/auth/staff/${member.id}/status?isActive=${!member.isActive}`);
      loadStaff();
    } catch (err) {
      console.error('Failed to update staff status:', err);
    }
  };

  const handleDeleteStaff = async (member: StaffAccount) => {
    try {
      await api.delete(`/auth/staff/${member.id}`);
      loadStaff();
    } catch (err) {
      console.error('Failed to delete staff:', err);
    }
  };

  const handleResetCreateForm = () => {
    setFirstName('');
    setLastName('');
    setEmail('');
    setPhoneNumber('');
    setPassword('');
    setRole('SUPERVISOR');
    setSelectedBuildingIds([]);
    setStaffPhotoUrl(null);
    setAccessScopes({ manageData: true, viewReports: true, handleComplaints: false });
    setFeedback(null);
  };

  const handleExportStaffCsv = () => {
    const headers = ['Name', 'Email', 'Phone', 'Role', 'Assigned Buildings', 'Status'];
    const rows = filteredStaff.map((m) => [
      `${m.firstName} ${m.lastName}`.trim(),
      m.email,
      m.phoneNumber || '',
      roleBadgeLabel(m.role),
      m.role === 'MESS_INCHARGE'
        ? 'Mess Module'
        : m.assignedBuildingIds.length > 0
          ? m.assignedBuildingIds
              .map((id) => buildings.find((b) => b.id === id)?.name || id)
              .join('; ')
          : 'All Buildings (View)',
      m.isActive ? 'Active' : 'Disabled',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `staff_directory_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredStaff = staff.filter((m) => {
    if (roleFilter !== 'ALL' && m.role !== roleFilter) return false;
    if (statusFilter === 'ACTIVE' && !m.isActive) return false;
    if (statusFilter === 'DISABLED' && m.isActive) return false;
    const q = staffSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      `${m.firstName} ${m.lastName}`.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      (m.phoneNumber || '').toLowerCase().includes(q)
    );
  });

  const roleBadgeLabel = (r: string) =>
    r === 'MESS_INCHARGE' ? 'Mess Incharge' : r === 'WARDEN' ? 'Warden' : 'Supervisor';

  const roleBadgeColors = (r: string) => {
    if (r === 'WARDEN') return { bg: '#f3e8ff', color: '#7e22ce' };
    if (r === 'MESS_INCHARGE') return { bg: '#ffedd5', color: '#c2410c' };
    return { bg: '#e0e7ff', color: '#3730a3' };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Top Gradient Header Banner */}
      <div
        style={{
          borderRadius: '16px',
          padding: '20px 24px',
          background: 'linear-gradient(135deg, #eff6ff 0%, #e0f2fe 55%, #dbeafe 100%)',
          border: '1px solid #bfdbfe',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '14px',
              background: '#dbeafe',
              border: '1px solid #93c5fd',
              color: '#1d4ed8',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Settings size={24} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Settings &amp; Roles
            </h2>
            <p style={{ fontSize: '0.84rem', color: '#475569', margin: '2px 0 0 0' }}>
              Manage system settings, roles and permissions
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', opacity: 0.75 }}>
          <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: '#93c5fd', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1d4ed8' }}>
            <User size={18} />
          </div>
          <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#60a5fa', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff' }}>
            <Users size={20} />
          </div>
          <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: '#bfdbfe', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1e40af' }}>
            <ShieldCheck size={18} />
          </div>
        </div>
      </div>

      {/* Sub-Navigation Pill Tabs */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        {(
          [
            { id: 'staff', label: 'Staff Management', icon: Users },
            { id: 'roles', label: 'Roles & Permissions', icon: ShieldCheck },
            { id: 'notifications', label: 'Notification Settings', icon: Bell },
            { id: 'audit', label: 'Audit Logs', icon: FileText },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = settingsTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSettingsTab(tab.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '9px 16px',
                borderRadius: '9999px',
                border: active ? '1px solid #1d4ed8' : '1px solid #e2e8f0',
                background: active ? '#1d4ed8' : '#ffffff',
                color: active ? '#ffffff' : '#334155',
                fontSize: '0.83rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Icon size={15} /> {tab.label}
            </button>
          );
        })}
      </div>

      {settingsTab === 'staff' && (
        <>
          {/* Create Staff Account Card */}
          <form onSubmit={handleCreateStaff} style={{ ...cardStyle, padding: '22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <PlusCircle size={18} />
                </div>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '1rem', color: '#111827' }}>Create Staff Account</div>
                  <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Add new staff member and assign access</div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleResetCreateForm}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={13} /> Reset Form
              </button>
            </div>

            {feedback && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: feedback.isError ? '#fef2f2' : '#ecfdf5',
                  border: `1px solid ${feedback.isError ? '#fecaca' : '#a7f3d0'}`,
                  color: feedback.isError ? '#dc2626' : '#047857',
                  fontSize: '0.84rem',
                }}
              >
                {feedback.text}
              </div>
            )}

            <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
              {/* Left Avatar Upload */}
              <div
                style={{
                  width: '148px',
                  flexShrink: 0,
                  padding: '16px 12px',
                  borderRadius: '14px',
                  border: '1.5px dashed #cbd5e1',
                  background: '#f8fafc',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '8px',
                  textAlign: 'center',
                }}
              >
                <label style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                  {staffPhotoUrl ? (
                    <img
                      src={staffPhotoUrl}
                      alt="Staff preview"
                      style={{ width: '74px', height: '74px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #93c5fd' }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '74px',
                        height: '74px',
                        borderRadius: '50%',
                        background: '#dbeafe',
                        color: '#2563eb',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <User size={34} />
                    </div>
                  )}
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e293b' }}>Upload Photo</span>
                  <span style={{ fontSize: '0.68rem', color: '#64748b' }}>
                    (Optional)<br />JPG, PNG (Max 5MB)
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') setStaffPhotoUrl(reader.result);
                      };
                      reader.readAsDataURL(file);
                    }}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>

              {/* Right 3-Column Form */}
              <div style={{ flex: 1, minWidth: '280px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={labelStyle}>First Name *</label>
                    <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="e.g. Rajesh" style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Last Name *</label>
                    <input required value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="e.g. Kumar" style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Email Address *</label>
                    <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="staff@greenview.com" style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Contact Number *</label>
                    <input type="tel" required value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="+91 9876543210" style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Password *</label>
                    <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #d1d5db', borderRadius: '8px', background: '#ffffff', paddingRight: '8px' }}>
                      <input
                        type={showCreatePassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="e.g. Staff@123"
                        style={{ ...inputStyle, border: 'none', outline: 'none' }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowCreatePassword((v) => !v)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', display: 'flex' }}
                      >
                        {showCreatePassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label style={labelStyle}>Role *</label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as 'SUPERVISOR' | 'MESS_INCHARGE' | 'WARDEN')}
                      style={inputStyle}
                    >
                      <option value="SUPERVISOR">Supervisor</option>
                      <option value="WARDEN">Warden</option>
                      <option value="MESS_INCHARGE">Mess Incharge</option>
                    </select>
                  </div>
                </div>

                {/* Assign Buildings Tags + Access Scope Checkboxes */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px', alignItems: 'start' }}>
                  {role !== 'MESS_INCHARGE' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <label style={labelStyle}>Assign Buildings</label>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db', background: '#ffffff', minHeight: '42px', alignItems: 'center' }}>
                        {selectedBuildingIds.map((id) => {
                          const b = buildings.find((x) => x.id === id);
                          if (!b) return null;
                          return (
                            <span
                              key={id}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                padding: '3px 9px',
                                borderRadius: '6px',
                                background: '#eff6ff',
                                border: '1px solid #bfdbfe',
                                color: '#1d4ed8',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                              }}
                            >
                              {b.name}
                              <button
                                type="button"
                                onClick={() => toggleBuilding(id)}
                                style={{ background: 'none', border: 'none', color: '#1d4ed8', cursor: 'pointer', padding: 0, display: 'flex' }}
                              >
                                <X size={12} />
                              </button>
                            </span>
                          );
                        })}
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) toggleBuilding(e.target.value);
                          }}
                          style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: '0.78rem', color: '#475569', flex: 1, minWidth: '140px' }}
                        >
                          <option value="">+ Add building...</option>
                          {buildings
                            .filter((b) => b.code !== 'MAIN-OFFICE' && !selectedBuildingIds.includes(b.id))
                            .map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name} ({b.code})
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label style={labelStyle}>Access Scope</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', padding: '9px 4px', fontSize: '0.8rem', fontWeight: 600, color: '#334155' }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={accessScopes.manageData}
                          onChange={(e) => setAccessScopes((s) => ({ ...s, manageData: e.target.checked }))}
                        />
                        Manage Data
                      </label>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={accessScopes.viewReports}
                          onChange={(e) => setAccessScopes((s) => ({ ...s, viewReports: e.target.checked }))}
                        />
                        View Reports
                      </label>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={accessScopes.handleComplaints}
                          onChange={(e) => setAccessScopes((s) => ({ ...s, handleComplaints: e.target.checked }))}
                        />
                        Handle Complaints
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" disabled={saving} className="btn btn-primary" style={{ borderRadius: '9999px', padding: '10px 22px' }}>
                <PlusCircle size={16} /> {saving ? 'Creating Account...' : 'Create Staff Account'}
              </button>
            </div>
          </form>

          {/* Staff Directory Card */}
          <div style={{ ...cardStyle, overflowX: 'auto' }}>
            <div style={{ padding: '14px 18px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ fontWeight: 800, fontSize: '0.98rem', color: '#111827', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Users size={17} color="#1d4ed8" /> Staff Directory ({filteredStaff.length})
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '5px 10px' }}>
                  <Search size={14} color="#64748b" />
                  <input
                    value={staffSearch}
                    onChange={(e) => setStaffSearch(e.target.value)}
                    placeholder="Search staff..."
                    style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: '0.8rem', width: '140px' }}
                  />
                </div>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
                  style={{ ...inputStyle, width: 'auto', padding: '6px 10px', fontSize: '0.8rem' }}
                >
                  <option value="ALL">All Roles</option>
                  <option value="SUPERVISOR">Supervisor</option>
                  <option value="WARDEN">Warden</option>
                  <option value="MESS_INCHARGE">Mess Incharge</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                  style={{ ...inputStyle, width: 'auto', padding: '6px 10px', fontSize: '0.8rem' }}
                >
                  <option value="ALL">All Status</option>
                  <option value="ACTIVE">Active</option>
                  <option value="DISABLED">Disabled</option>
                </select>
                <button
                  type="button"
                  onClick={handleExportStaffCsv}
                  className="btn btn-secondary"
                  style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                >
                  <Download size={14} /> Export
                </button>
              </div>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '820px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                  <th style={thStyle}>Name</th>
                  <th style={thStyle}>Email &amp; Contact</th>
                  <th style={thStyle}>Role</th>
                  <th style={thStyle}>Assigned Buildings</th>
                  <th style={thStyle}>Status</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loadingStaff ? (
                  <tr>
                    <td colSpan={6} style={{ padding: '24px', textAlign: 'center', color: '#6b7280' }}>
                      Loading staff accounts...
                    </td>
                  </tr>
                ) : filteredStaff.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: '28px', textAlign: 'center', color: '#6b7280' }}>
                      No staff accounts match your filter.
                    </td>
                  </tr>
                ) : (
                  filteredStaff.map((m) => {
                    const rColors = roleBadgeColors(m.role);
                    const initials = `${m.firstName?.[0] || ''}${m.lastName?.[0] || ''}`.toUpperCase() || 'ST';
                    const assignedNames =
                      m.role === 'MESS_INCHARGE'
                        ? 'Mess Module'
                        : m.assignedBuildingIds.length > 0
                          ? m.assignedBuildingIds
                              .map((id) => buildings.find((b) => b.id === id)?.name)
                              .filter(Boolean)
                              .join(', ') || `${m.assignedBuildingIds.length} Building(s)`
                          : 'All Buildings (View)';
                    return (
                      <tr key={m.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={tdStyle}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div
                              style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                background: '#eff6ff',
                                color: '#1d4ed8',
                                fontWeight: 700,
                                fontSize: '0.74rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              {initials}
                            </div>
                            <span style={{ fontWeight: 700, color: '#111827' }}>
                              {m.firstName} {m.lastName}
                            </span>
                          </div>
                        </td>
                        <td style={tdStyle}>
                          <div style={{ fontSize: '0.82rem', color: '#334155' }}>{m.email}</div>
                          {m.phoneNumber && (
                            <div style={{ fontSize: '0.74rem', color: '#1d4ed8', fontWeight: 600 }}>{m.phoneNumber}</div>
                          )}
                        </td>
                        <td style={tdStyle}>
                          <span style={{ padding: '4px 10px', borderRadius: '9999px', background: rColors.bg, color: rColors.color, fontSize: '0.74rem', fontWeight: 700 }}>
                            {roleBadgeLabel(m.role)}
                          </span>
                        </td>
                        <td style={{ ...tdStyle, fontSize: '0.8rem', color: '#334155' }}>{assignedNames}</td>
                        <td style={tdStyle}>
                          <span className={`status-badge ${m.isActive ? 'available' : 'maintenance'}`}>
                            ● {m.isActive ? 'Active' : 'Disabled'}
                          </span>
                        </td>
                        <td style={{ ...tdStyle, textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                            <button
                              type="button"
                              onClick={() => openStaffDetails(m, false)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '5px 10px',
                                borderRadius: '8px',
                                border: '1px solid #bfdbfe',
                                background: '#eff6ff',
                                color: '#1d4ed8',
                                fontWeight: 600,
                                fontSize: '0.74rem',
                                cursor: 'pointer',
                              }}
                            >
                              <Eye size={13} /> View
                            </button>
                            <button
                              type="button"
                              onClick={() => openStaffDetails(m, true)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '5px 10px',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                                background: '#ffffff',
                                color: '#334155',
                                fontWeight: 600,
                                fontSize: '0.74rem',
                                cursor: 'pointer',
                              }}
                            >
                              <Pencil size={12} /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(m)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '5px 10px',
                                borderRadius: '8px',
                                border: `1px solid ${m.isActive ? '#fecaca' : '#a7f3d0'}`,
                                background: m.isActive ? '#fef2f2' : '#ecfdf5',
                                color: m.isActive ? '#dc2626' : '#059669',
                                fontWeight: 600,
                                fontSize: '0.74rem',
                                cursor: 'pointer',
                              }}
                            >
                              {m.isActive ? 'Disable' : 'Enable'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStaff(m)}
                              title="Remove staff account"
                              style={{
                                padding: '5px 8px',
                                borderRadius: '8px',
                                border: '1px solid #fecaca',
                                background: '#fef2f2',
                                color: '#dc2626',
                                display: 'inline-flex',
                                alignItems: 'center',
                                cursor: 'pointer',
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {settingsTab === 'roles' && (
        <div style={{ ...cardStyle, padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#111827' }}>
            Roles &amp; Permissions Matrix
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
            {[
              {
                title: 'System Administrator (ADMIN)',
                color: '#1d4ed8',
                perms: ['Full Buildings, Beds & Student Directory', 'Billing, Split Slips & Revenue Monitor', 'Student Portal Manager & Staff Accounts', 'Laundry Schedule & Pickup Status'],
              },
              {
                title: 'Supervisor (SUPERVISOR)',
                color: '#3730a3',
                perms: ['Edit Weekly Mess Menu (Exclusive)', 'View Assigned Buildings & Students', 'Handle Complaints, Visitors & Leaves', 'Manage Laundry Pickup Status'],
              },
              {
                title: 'Warden (WARDEN)',
                color: '#7e22ce',
                perms: ['View Assigned Buildings & Students', 'Handle Complaints, Visitors & Leaves', 'View Mess Menu & Laundry Requests'],
              },
              {
                title: 'Mess Incharge (MESS_INCHARGE)',
                color: '#c2410c',
                perms: ['View Weekly Mess Menu & Meal Timings', 'Monitor Daily Upcoming Food Schedule'],
              },
            ].map((r) => (
              <div key={r.title} style={{ padding: '16px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontWeight: 800, fontSize: '0.88rem', color: r.color }}>{r.title}</div>
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.78rem', color: '#475569', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {r.perms.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {settingsTab === 'notifications' && (
        <div style={{ ...cardStyle, padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#111827' }}>
            Notification Settings
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {[
              { key: 'portalRequests', label: 'New Student Portal Access Requests', desc: 'Alert Admin when a new student completes payment and requests portal access' },
              { key: 'laundryPickups', label: 'Student Laundry Pickup Requests', desc: 'Show live badge in Admin sidebar when students book laundry pickups' },
              { key: 'overduePayments', label: 'Partially Paid & Due Reminders', desc: 'Highlight pending student balances on the Executive Dashboard' },
              { key: 'messUpdates', label: 'Mess Menu Updates', desc: 'Notify portals when Supervisors update the weekly mess menu' },
              { key: 'complaintAlerts', label: 'Maintenance & Complaint Alerts', desc: 'Alert wardens and supervisors on new student complaints' },
            ].map((item) => {
              const k = item.key as keyof typeof notifPrefs;
              return (
                <label
                  key={item.key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    cursor: 'pointer',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.86rem', color: '#111827' }}>{item.label}</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{item.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={notifPrefs[k]}
                    onChange={(e) => setNotifPrefs((prev) => ({ ...prev, [k]: e.target.checked }))}
                    style={{ width: '18px', height: '18px', accentColor: '#1d4ed8' }}
                  />
                </label>
              );
            })}
          </div>
        </div>
      )}

      {settingsTab === 'audit' && (
        <div style={{ ...cardStyle, padding: '22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#111827' }}>
            Staff &amp; Role Audit Logs
          </div>
          {staff.length === 0 ? (
            <div style={{ fontSize: '0.84rem', color: '#64748b' }}>No staff account activity recorded yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {staff.map((m) => (
                <div key={m.id} style={{ padding: '10px 14px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '0.82rem' }}>
                  <div>
                    <strong>{m.firstName} {m.lastName}</strong> ({roleBadgeLabel(m.role)}) • {m.email}
                  </div>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    Status: <strong>{m.isActive ? 'Active' : 'Disabled'}</strong>
                    {m.createdAt ? ` • Created ${new Date(m.createdAt).toLocaleDateString()}` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Staff Complete Details & Edit Modal */}
      {selectedStaff && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 70 }}>
          <div style={{ background: '#ffffff', borderRadius: '18px', width: '100%', maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto', padding: '24px', boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)', display: 'flex', flexDirection: 'column', gap: '16px', color: '#111827' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #e5e7eb', paddingBottom: '12px', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.05rem' }}>
                  {(selectedStaff.firstName?.[0] || '') + (selectedStaff.lastName?.[0] || '')}
                </div>
                <div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>{selectedStaff.firstName} {selectedStaff.lastName}</h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px', flexWrap: 'wrap' }}>
                    <span style={{ padding: '2px 10px', borderRadius: '9999px', background: '#eff6ff', color: '#1d4ed8', fontSize: '0.74rem', fontWeight: 700 }}>
                      {roleBadgeLabel(selectedStaff.role)}
                    </span>
                    <span className={`status-badge ${selectedStaff.isActive ? 'available' : 'maintenance'}`}>
                      {selectedStaff.isActive ? 'ACTIVE' : 'DISABLED'}
                    </span>
                  </div>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedStaff(null)} style={{ background: '#f3f4f6', border: 'none', borderRadius: '8px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                <X size={17} />
              </button>
            </div>

            {staffEditMsg && (
              <div style={{ padding: '9px 12px', borderRadius: '8px', background: staffEditMsg.isError ? '#fef2f2' : '#ecfdf5', color: staffEditMsg.isError ? '#dc2626' : '#047857', fontSize: '0.8rem', fontWeight: 600 }}>
                {staffEditMsg.text}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldCheck size={16} /> Complete Staff Information
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingStaff((prev) => !prev);
                  setStaffEditMsg(null);
                }}
                style={{ padding: '5px 12px', borderRadius: '8px', border: '1px solid #93c5fd', background: '#eff6ff', color: '#1d4ed8', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer' }}
              >
                {editingStaff ? 'Cancel Edit' : 'Edit Details'}
              </button>
            </div>

            {editingStaff ? (
              <form onSubmit={handleSaveStaffEdit} style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                  <div>
                    <label style={labelStyle}>First Name *</label>
                    <input required value={editStaffFirstName} onChange={(e) => setEditStaffFirstName(e.target.value)} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Last Name *</label>
                    <input required value={editStaffLastName} onChange={(e) => setEditStaffLastName(e.target.value)} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Staff Email *</label>
                    <input type="email" required value={editStaffEmail} onChange={(e) => setEditStaffEmail(e.target.value)} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Contact Number</label>
                    <input type="tel" value={editStaffPhone} onChange={(e) => setEditStaffPhone(e.target.value)} placeholder="+91 98XXXXXXXX" style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Password (leave unchanged or enter new)</label>
                    <input type="text" value={editStaffPassword} onChange={(e) => setEditStaffPassword(e.target.value)} placeholder="New password..." style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Staff Role *</label>
                    <select value={editStaffRole} onChange={(e) => setEditStaffRole(e.target.value as 'SUPERVISOR' | 'MESS_INCHARGE' | 'WARDEN')} style={inputStyle}>
                      <option value="SUPERVISOR">Supervisor</option>
                      <option value="MESS_INCHARGE">Mess Incharge</option>
                      <option value="WARDEN">Warden</option>
                    </select>
                  </div>
                </div>

                {editStaffRole !== 'MESS_INCHARGE' && buildings.length > 0 && (
                  <div>
                    <label style={labelStyle}>Assigned Buildings</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', maxHeight: '110px', overflowY: 'auto', padding: '8px', borderRadius: '8px', background: '#ffffff', border: '1px solid #e2e8f0' }}>
                      {buildings.filter((b) => b.code !== 'MAIN-OFFICE').map((b) => {
                        const selected = editStaffBuildings.includes(b.id);
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => toggleEditStaffBuilding(b.id)}
                            style={{
                              padding: '4px 10px',
                              borderRadius: '9999px',
                              border: `1px solid ${selected ? '#1d4ed8' : '#d1d5db'}`,
                              background: selected ? '#eff6ff' : '#ffffff',
                              color: selected ? '#1d4ed8' : '#4b5563',
                              fontSize: '0.73rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            {selected ? '✓ ' : ''}{b.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" disabled={savingStaffEdit} className="btn btn-primary">
                    {savingStaffEdit ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '12px', padding: '14px' }}>
                  <div>
                    <div style={{ fontSize: '0.7rem', color: '#475569', fontWeight: 700 }}>LOGIN EMAIL / USERNAME</div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginTop: '3px' }}>
                      <strong style={{ fontSize: '0.86rem' }}>{selectedStaff.email}</strong>
                      <button type="button" onClick={() => handleCopyStaffField(selectedStaff.email, 'email')} style={{ padding: '3px 8px', borderRadius: '6px', border: '1px solid #bfdbfe', background: '#ffffff', color: '#1d4ed8', fontSize: '0.7rem', fontWeight: 600, cursor: 'pointer' }}>
                        {copiedStaffField === 'email' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.7rem', color: '#475569', fontWeight: 700 }}>PORTAL PASSWORD</div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginTop: '3px' }}>
                      <strong style={{ fontSize: '0.86rem' }}>{selectedStaff.password || 'Set at creation'}</strong>
                      {selectedStaff.password && (
                        <button type="button" onClick={() => handleCopyStaffField(selectedStaff.password || '', 'pw')} style={{ padding: '3px 8px', borderRadius: '6px', border: '1px solid #bfdbfe', background: '#ffffff', color: '#1d4ed8', fontSize: '0.7rem', fontWeight: 600, cursor: 'pointer' }}>
                          {copiedStaffField === 'pw' ? 'Copied' : 'Copy'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px', fontSize: '0.84rem' }}>
                  <div>
                    <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700 }}>CONTACT NUMBER</div>
                    <div style={{ fontWeight: 700, marginTop: '2px' }}>{selectedStaff.phoneNumber || 'Not added'}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700 }}>CREATED ON</div>
                    <div style={{ fontWeight: 600, marginTop: '2px' }}>{selectedStaff.createdAt ? new Date(selectedStaff.createdAt).toLocaleString() : '—'}</div>
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700, marginBottom: '4px' }}>ASSIGNED BUILDINGS / ACCESS SCOPE</div>
                    {selectedStaff.role === 'MESS_INCHARGE' ? (
                      <div style={{ fontWeight: 600 }}>Mess Menu &amp; Upcoming Schedule</div>
                    ) : selectedStaff.assignedBuildingIds.length === 0 ? (
                      <div style={{ fontWeight: 600 }}>All Buildings (View)</div>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {selectedStaff.assignedBuildingIds.map((id) => {
                          const b = buildings.find((x) => x.id === id);
                          return (
                            <span key={id} style={{ padding: '3px 10px', borderRadius: '9999px', background: '#ffffff', border: '1px solid #bfdbfe', color: '#1d4ed8', fontSize: '0.75rem', fontWeight: 600 }}>
                              {b ? `${b.name} (${b.code})` : id}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid #e5e7eb', paddingTop: '12px' }}>
              <button type="button" onClick={() => setSelectedStaff(null)} className="btn btn-secondary">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Signed-in Operator & Tariff Info */}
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
  const [myLaundryPickups, setMyLaundryPickups] = useState<LaundryPickupRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'payments' | 'mess' | 'laundry'>('dashboard');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('ELECTRICAL');
  const [msg, setMsg] = useState('');

  const [activeSlip, setActiveSlip] = useState<{
    invoice: StudentInvoice;
    payment: NonNullable<StudentInvoice['payments']>[number];
    slipNumber: number;
    previouslyPaid: number;
    cumulativePaid: number;
    balanceAfterSlip: number;
  } | null>(null);

  const loadPortal = async () => {
    try {
      const profRes = await api.get<StudentRow>('/auth/my-student-profile');
      setProfile(profRes.data);
      const [invRes, reqRes, messRes, laundryRes] = await Promise.all([
        api.get<StudentInvoice[]>(`/billing/student/${profRes.data.id}/invoices`),
        api.get('/service-requests/my'),
        api.get('/mess/schedule'),
        api.get<LaundryPickupRecord[]>('/laundry/pickups/my').catch(() => ({ data: [] as LaundryPickupRecord[] })),
      ]);
      const invList = invRes.data || [];
      setInvoices(invList);
      setRequests(reqRes.data || []);
      setMessUpcoming(messRes.data?.upcomingMeal || null);
      setMyLaundryPickups(laundryRes.data || []);
    } catch (err) {
      console.error('Failed to load student portal:', err);
    }
  };

  useEffect(() => {
    loadPortal();
  }, []);

  const openSlipModal = (invoice: StudentInvoice, paymentIndex: number) => {
    const sorted = [...(invoice.payments || [])].sort(
      (a, b) => new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime()
    );
    const payment = sorted[paymentIndex];
    if (!payment) return;
    const previouslyPaid = sorted
      .slice(0, paymentIndex)
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const cumulativePaid = previouslyPaid + Number(payment.amount || 0);
    const balanceAfterSlip = Math.max(0, Number(invoice.totalAmount || 0) - cumulativePaid);
    setActiveSlip({
      invoice,
      payment,
      slipNumber: paymentIndex + 1,
      previouslyPaid,
      cumulativePaid,
      balanceAfterSlip,
    });
  };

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

  const totalBilled = invoices.reduce((sum, inv) => sum + Number(inv.totalAmount || 0), 0);
  const totalPaid = invoices.reduce((sum, inv) => sum + Number(inv.paidAmount || 0), 0);
  const totalDue = invoices.reduce(
    (sum, inv) => sum + Number(inv.pendingAmount ?? inv.balanceDue ?? Math.max(0, Number(inv.totalAmount || 0) - Number(inv.paidAmount || 0))),
    0
  );
  const dueInvoices = invoices.filter(
    (inv) => Number(inv.pendingAmount ?? inv.balanceDue ?? Math.max(0, Number(inv.totalAmount || 0) - Number(inv.paidAmount || 0))) > 0
  );
  const allPaymentsChronological = invoices.flatMap((inv) => {
    const sorted = [...(inv.payments || [])].sort(
      (a, b) => new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime()
    );
    return sorted.map((p, idx) => ({
      invoice: inv,
      payment: p,
      slipNumber: idx + 1,
      paymentIndex: idx,
    }));
  });

  const activeLaundryPickups = myLaundryPickups.filter(
    (p) => p.status !== 'DELIVERED' && p.status !== 'COMPLETED'
  );
  const completedLaundryPickups = myLaundryPickups.filter(
    (p) => p.status === 'DELIVERED' || p.status === 'COMPLETED'
  );

  const selectedDueInvoice = dueInvoices[0] || null;
  const selectedDueBalance = selectedDueInvoice
    ? Number(selectedDueInvoice.pendingAmount ?? selectedDueInvoice.balanceDue ?? Math.max(0, Number(selectedDueInvoice.totalAmount || 0) - Number(selectedDueInvoice.paidAmount || 0)))
    : 0;

  return (
    <div style={{ height: '100vh', overflow: 'hidden', display: 'flex', background: '#f4f7fb', color: '#111827' }}>
      {/* Left Sidebar for Student Portal */}
      <aside style={{ width: '248px', height: '100vh', background: '#ffffff', borderRight: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column', flexShrink: 0, overflow: 'hidden' }}>
        <div style={{ height: '72px', padding: '0 20px', display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid #f1f5f9' }}>
          <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <User size={18} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#111827', lineHeight: 1.15 }}>Student Portal</div>
            <div style={{ fontWeight: 700, fontSize: '0.75rem', color: '#2563eb' }}>Hostel Manager</div>
          </div>
        </div>

        <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '10px 12px', gap: '4px' }}>
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '11px',
              padding: '12px 14px',
              border: 'none',
              borderRadius: '10px',
              background: activeTab === 'dashboard' ? '#eff6ff' : 'transparent',
              color: activeTab === 'dashboard' ? '#1d4ed8' : '#1f2937',
              fontWeight: activeTab === 'dashboard' ? 700 : 500,
              fontSize: '0.88rem',
              cursor: 'pointer',
              textAlign: 'left',
            }}
          >
            <LayoutGrid size={18} color={activeTab === 'dashboard' ? '#1d4ed8' : '#2563eb'} />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('payments')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '11px',
              padding: '12px 14px',
              border: 'none',
              borderRadius: '10px',
              background: activeTab === 'payments' ? '#eff6ff' : 'transparent',
              color: activeTab === 'payments' ? '#1d4ed8' : '#1f2937',
              fontWeight: activeTab === 'payments' ? 700 : 500,
              fontSize: '0.88rem',
              cursor: 'pointer',
              textAlign: 'left',
            }}
          >
            <Wallet size={18} color={activeTab === 'payments' ? '#1d4ed8' : '#2563eb'} />
            <span style={{ flex: 1 }}>Payments &amp; Fees</span>
            {totalDue > 0 && (
              <span style={{ padding: '2px 7px', borderRadius: '9999px', background: '#fef3c7', color: '#92400e', fontSize: '0.68rem', fontWeight: 800 }}>
                DUE
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('mess')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '11px',
              padding: '12px 14px',
              border: 'none',
              borderRadius: '10px',
              background: activeTab === 'mess' ? '#eff6ff' : 'transparent',
              color: activeTab === 'mess' ? '#1d4ed8' : '#1f2937',
              fontWeight: activeTab === 'mess' ? 700 : 500,
              fontSize: '0.88rem',
              cursor: 'pointer',
              textAlign: 'left',
            }}
          >
            <Utensils size={18} color={activeTab === 'mess' ? '#1d4ed8' : '#2563eb'} />
            <span>Mess Facility</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('laundry')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '11px',
              padding: '12px 14px',
              border: 'none',
              borderRadius: '10px',
              background: activeTab === 'laundry' ? '#eff6ff' : 'transparent',
              color: activeTab === 'laundry' ? '#1d4ed8' : '#1f2937',
              fontWeight: activeTab === 'laundry' ? 700 : 500,
              fontSize: '0.88rem',
              cursor: 'pointer',
              textAlign: 'left',
            }}
          >
            <Shirt size={18} color={activeTab === 'laundry' ? '#1d4ed8' : '#2563eb'} />
            <span style={{ flex: 1 }}>Laundry Facility</span>
            {activeLaundryPickups.length > 0 && (
              <span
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
                {activeLaundryPickups.length}
              </span>
            )}
          </button>
        </nav>

        <div style={{ padding: '14px 12px', borderTop: '1px solid #f1f5f9' }}>
          <button
            type="button"
            onClick={onLogout}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '10px 14px',
              borderRadius: '10px',
              border: '1px solid #fecaca',
              background: '#fef2f2',
              color: '#dc2626',
              fontWeight: 700,
              fontSize: '0.84rem',
              cursor: 'pointer',
            }}
          >
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, height: '100vh', overflow: 'hidden' }}>
        {/* Top Bar */}
        <header style={{ height: '72px', background: '#ffffff', borderBottom: '1px solid #e5e7eb', padding: '0 28px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '7px 14px', borderRadius: '12px', background: '#eff6ff', border: '1px solid #dbeafe', color: '#1e3a8a', fontSize: '0.9rem', fontWeight: 600 }}>
            <span>Welcome,</span>
            <span style={{ fontWeight: 800, color: '#1d4ed8' }}>{profile?.fullName || 'Student'}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '0.82rem' }}>
            <span style={{ padding: '5px 12px', borderRadius: '9999px', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', fontWeight: 700 }}>
              {profile?.studentCode || '—'}
            </span>
            <span style={{ color: '#475569', fontWeight: 600 }}>
              Bed: <strong>{profile?.assignedBedCode || 'Unassigned'}</strong>
            </span>
          </div>
        </header>

        <main style={{ flex: 1, padding: '26px 30px', overflowY: 'auto' }}>
          <div style={{ maxWidth: '1080px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {activeTab === 'dashboard' ? (
              <>
                {/* Profile Summary Card */}
                <div style={{ ...cardStyle, padding: '18px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    {profile?.photoUrl ? (
                      <img src={profile.photoUrl} alt={profile.fullName} style={{ width: '56px', height: '56px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #bfdbfe' }} />
                    ) : (
                      <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: '#1d4ed8', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
                        <User size={24} />
                      </div>
                    )}
                    <div>
                      <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>{profile?.fullName || 'Student'}</h2>
                      <div style={{ fontSize: '0.82rem', color: '#6b7280' }}>
                        <strong style={{ color: '#1d4ed8' }}>{profile?.studentCode || '—'}</strong> • Bed: <strong>{profile?.assignedBedCode || 'Unassigned'}</strong>
                      </div>
                    </div>
                  </div>
                  <button type="button" onClick={() => setActiveTab('payments')} className="btn btn-primary">
                    <Wallet size={16} /> View Payments &amp; Fees {totalDue > 0 ? `(Due: ₹${totalDue.toLocaleString()})` : ''}
                  </button>
                </div>

                {/* Read-Only Student Information & Parents Details (Admin-managed) */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
                  <div style={{ ...cardStyle, padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#1d4ed8' }}>Student Information</span>
                      <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#64748b', background: '#f1f5f9', padding: '2px 8px', borderRadius: '9999px' }}>
                        View Only
                      </span>
                    </div>
                    <div style={{ fontSize: '0.83rem' }}>
                      <strong>Full Name:</strong> {profile?.fullName || '—'}
                    </div>
                    <div style={{ fontSize: '0.83rem' }}>
                      <strong>GV Student ID:</strong> <span style={{ color: '#1d4ed8', fontWeight: 700 }}>{profile?.studentCode || '—'}</span>
                    </div>
                    <div style={{ fontSize: '0.83rem' }}>
                      <strong>Email:</strong> {profile?.email || '—'}
                    </div>
                    <div style={{ fontSize: '0.83rem' }}>
                      <strong>Contact:</strong> {profile?.phone || '—'}
                    </div>
                    <div style={{ fontSize: '0.83rem' }}>
                      <strong>Date of Birth:</strong> {profile?.dateOfBirth ? new Date(profile.dateOfBirth).toLocaleDateString() : '—'}
                    </div>
                    <div style={{ fontSize: '0.83rem' }}>
                      <strong>Blood Group:</strong>{' '}
                      <span style={{ color: '#dc2626', fontWeight: 700 }}>{profile?.bloodGroup || '—'}</span>
                    </div>
                  </div>

                  <div style={{ ...cardStyle, padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#1d4ed8' }}>Parents Details</span>
                      <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#64748b', background: '#f1f5f9', padding: '2px 8px', borderRadius: '9999px' }}>
                        View Only
                      </span>
                    </div>
                    <div style={{ fontSize: '0.83rem' }}>
                      <strong>Father&apos;s Name:</strong> {profile?.fatherName || '—'}
                    </div>
                    <div style={{ fontSize: '0.83rem' }}>
                      <strong>Father&apos;s Contact:</strong> {profile?.fatherPhone || '—'}
                    </div>
                    <div style={{ fontSize: '0.83rem' }}>
                      <strong>Mother&apos;s Name:</strong> {profile?.motherName || '—'}
                    </div>
                    <div style={{ fontSize: '0.83rem' }}>
                      <strong>Mother&apos;s Contact:</strong> {profile?.motherPhone || '—'}
                    </div>
                  </div>
                </div>

                {/* Quick Fee Summary */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
                  <div style={{ ...cardStyle, padding: '16px 18px' }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b' }}>TOTAL HOSTEL FEE</div>
                    <div style={{ fontSize: '1.4rem', fontWeight: 800, marginTop: '4px' }}>₹{totalBilled.toLocaleString()}</div>
                  </div>
                  <div style={{ ...cardStyle, padding: '16px 18px' }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#047857' }}>PAID SO FAR</div>
                    <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#059669', marginTop: '4px' }}>₹{totalPaid.toLocaleString()}</div>
                  </div>
                  <div style={{ ...cardStyle, padding: '16px 18px', borderColor: totalDue > 0 ? '#fde68a' : '#a7f3d0', background: totalDue > 0 ? '#fffbeb' : '#ecfdf5' }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: totalDue > 0 ? '#b45309' : '#047857' }}>DUE PAYMENT</div>
                    <div style={{ fontSize: '1.4rem', fontWeight: 800, color: totalDue > 0 ? '#d97706' : '#059669', marginTop: '4px' }}>₹{totalDue.toLocaleString()}</div>
                  </div>
                </div>

                {/* Upcoming Mess Meal */}
                {messUpcoming && (
                  <div style={{ ...cardStyle, padding: '18px 22px', background: '#eff6ff', borderColor: '#bfdbfe', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                      <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: '#dbeafe', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Utensils size={18} />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#1d4ed8' }}>
                          UPCOMING MESS MEAL • {messUpcoming.dayLabel} ({messUpcoming.timeRange})
                        </div>
                        <div style={{ fontSize: '1rem', fontWeight: 700, marginTop: '2px' }}>{messUpcoming.mealType}</div>
                        <div style={{ fontSize: '0.86rem', color: '#334155', marginTop: '2px' }}>{messUpcoming.items}</div>
                      </div>
                    </div>
                    <button type="button" onClick={() => setActiveTab('mess')} className="btn btn-secondary">
                      Full All-Day Menu →
                    </button>
                  </div>
                )}

                {/* Active Laundry Pickup Requests (shown until completed) */}
                {activeLaundryPickups.length > 0 && (
                  <div style={{ ...cardStyle, padding: '18px 20px', borderColor: '#93c5fd', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <Shirt size={18} color="#1d4ed8" />
                        <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#1e3a8a' }}>
                          Active Laundry Pickup Requests ({activeLaundryPickups.length})
                        </h3>
                      </div>
                      <button type="button" onClick={() => setActiveTab('laundry')} className="btn btn-secondary">
                        Open Laundry Facility →
                      </button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '10px' }}>
                      {activeLaundryPickups.map((p) => (
                        <div key={p.id} style={{ padding: '12px', borderRadius: '10px', background: '#ffffff', border: '1px solid #bfdbfe', display: 'flex', gap: '10px', alignItems: 'center' }}>
                          {p.imageUrl && (
                            <img src={p.imageUrl} alt={p.bagCode} style={{ width: '48px', height: '48px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0 }} />
                          )}
                          <div style={{ flex: 1, fontSize: '0.8rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                              <strong style={{ color: '#1d4ed8' }}>Bag: {p.bagCode}</strong>
                              <span className="status-badge pending">{p.status}</span>
                            </div>
                            <div>{p.clothesCount} Clothes • {p.serviceType}</div>
                            <div style={{ color: '#64748b', fontSize: '0.73rem' }}>Pickup: {p.pickupDate} • {p.pickupTime}</div>
                            {p.deliveryDate && (
                              <div style={{ color: '#059669', fontSize: '0.73rem', fontWeight: 700 }}>Delivery: {p.deliveryDate}</div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Completed / Delivered Laundry History */}
                {completedLaundryPickups.length > 0 && (
                  <div style={{ ...cardStyle, padding: '18px 20px', borderColor: '#a7f3d0', background: '#f0fdf4', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <Shirt size={18} color="#059669" />
                        <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#065f46' }}>
                          Laundry History • Delivered ({completedLaundryPickups.length})
                        </h3>
                      </div>
                      <button type="button" onClick={() => setActiveTab('laundry')} className="btn btn-secondary">
                        View All in Laundry Facility →
                      </button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '10px' }}>
                      {completedLaundryPickups.map((p) => (
                        <div key={p.id} style={{ padding: '12px', borderRadius: '10px', background: '#ffffff', border: '1px solid #a7f3d0', display: 'flex', gap: '10px', alignItems: 'center' }}>
                          {p.imageUrl && (
                            <img src={p.imageUrl} alt={p.bagCode} style={{ width: '48px', height: '48px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0 }} />
                          )}
                          <div style={{ flex: 1, fontSize: '0.8rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                              <strong style={{ color: '#047857' }}>Bag: {p.bagCode}</strong>
                              <span className="status-badge available">{p.status}</span>
                            </div>
                            <div>{p.clothesCount} Clothes • {p.serviceType}</div>
                            <div style={{ color: '#64748b', fontSize: '0.73rem' }}>Pickup: {p.pickupDate} • {p.pickupTime}</div>
                            {(p.deliveredDate || p.deliveryDate) && (
                              <div style={{ color: '#059669', fontSize: '0.73rem', fontWeight: 700 }}>
                                Delivered: {p.deliveredDate || p.deliveryDate}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Quick Invoices & Complaints */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px' }}>
                  <div style={{ ...cardStyle, padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>My Invoices &amp; Slips</h3>
                      <button type="button" onClick={() => setActiveTab('payments')} style={{ background: 'none', border: 'none', color: '#1d4ed8', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}>
                        Open Payments &amp; Fees →
                      </button>
                    </div>
                    {invoices.length === 0 ? (
                      <div style={{ fontSize: '0.84rem', color: '#6b7280' }}>No invoices found.</div>
                    ) : (
                      invoices.map((inv) => {
                        const total = Number(inv.totalAmount || 0);
                        const paid = Number(inv.paidAmount || 0);
                        const balance = Number(inv.pendingAmount ?? inv.balanceDue ?? Math.max(0, total - paid));
                        return (
                          <div key={inv.id} style={{ padding: '10px 12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontWeight: 700 }}>{inv.invoiceNumber}</span>
                              <span className={`status-badge ${balance > 0 ? 'pending' : 'paid'}`}>{inv.status}</span>
                            </div>
                            <div>Total: ₹{total.toLocaleString()} • Paid: <strong style={{ color: '#059669' }}>₹{paid.toLocaleString()}</strong> • Due: <strong style={{ color: balance > 0 ? '#dc2626' : '#059669' }}>₹{balance.toLocaleString()}</strong></div>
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
              </>
            ) : activeTab === 'mess' ? (
              <MessMenuPage readOnly />
            ) : activeTab === 'laundry' ? (
              <LaundryFacilityPage readOnly studentProfile={profile} onPickupsUpdated={loadPortal} />
            ) : (
              /* Payments & Fees Tab — Everything: Fee Summary, Due Payment, Installment Process, Split Payment Slips */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Wallet size={20} />
                    </div>
                    <div>
                      <h2 style={{ fontSize: '1.45rem', fontWeight: 700, color: '#111827' }}>Payments &amp; Fees</h2>
                      <p style={{ fontSize: '0.84rem', color: '#6b7280' }}>
                        View complete fee breakdown, split payment slips, due balances, and pay installments
                      </p>
                    </div>
                  </div>
                </div>

                {/* Top Fee Overview KPIs */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
                  <div style={{ ...cardStyle, padding: '18px 20px' }}>
                    <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748b' }}>TOTAL BILLED FEES</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: '4px' }}>₹{totalBilled.toLocaleString()}</div>
                    <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '2px' }}>{invoices.length} Invoice(s)</div>
                  </div>
                  <div style={{ ...cardStyle, padding: '18px 20px', background: '#ecfdf5', borderColor: '#a7f3d0' }}>
                    <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#047857' }}>TOTAL PAID</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#059669', marginTop: '4px' }}>₹{totalPaid.toLocaleString()}</div>
                    <div style={{ fontSize: '0.74rem', color: '#047857', marginTop: '2px' }}>{allPaymentsChronological.length} Payment Slip(s)</div>
                  </div>
                  <div style={{ ...cardStyle, padding: '18px 20px', background: totalDue > 0 ? '#fffbeb' : '#f8fafc', borderColor: totalDue > 0 ? '#fde68a' : '#e2e8f0' }}>
                    <div style={{ fontSize: '0.74rem', fontWeight: 700, color: totalDue > 0 ? '#b45309' : '#64748b' }}>DUE / BALANCE REMAINING</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 800, color: totalDue > 0 ? '#d97706' : '#059669', marginTop: '4px' }}>₹{totalDue.toLocaleString()}</div>
                    <div style={{ fontSize: '0.74rem', color: totalDue > 0 ? '#b45309' : '#059669', marginTop: '2px' }}>
                      {totalDue > 0 ? `${dueInvoices.length} Due Invoice(s)` : 'All Dues Cleared'}
                    </div>
                  </div>
                </div>

                {/* Due Payment & Installment Process (Read-Only) */}
                {dueInvoices.length > 0 && (
                  <div style={{ ...cardStyle, padding: '18px 22px', borderColor: '#fde68a', background: '#fffbeb', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <div style={{ fontWeight: 700, fontSize: '0.98rem', color: '#92400e', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <CreditCard size={18} color="#d97706" /> Due Payment &amp; Installment Status (View Only)
                      </div>
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, padding: '3px 10px', borderRadius: '9999px', background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d' }}>
                        Total Due: ₹{totalDue.toLocaleString()}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#78350f', lineHeight: 1.5 }}>
                      {selectedDueInvoice ? (
                        <>
                          Active due invoice <strong>{selectedDueInvoice.invoiceNumber}</strong> has a remaining balance of <strong>₹{selectedDueBalance.toLocaleString()}</strong>. Installment payments (UPI, Card, Scanner, or Cash) are recorded by the Hostel Admin Office, after which your next numbered <strong>Split Payment Slip</strong> appears below automatically.
                        </>
                      ) : null}
                    </div>
                  </div>
                )}

                {/* All Invoices & Split Payment Slips Table */}
                <div style={{ ...cardStyle, overflowX: 'auto' }}>
                  <div style={{ padding: '16px 20px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ fontWeight: 700, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Receipt size={18} color="#1d4ed8" /> All Invoices &amp; Split Payment Slips
                    </div>
                    <span style={{ fontSize: '0.8rem', color: '#6b7280' }}>{invoices.length} Invoice(s)</span>
                  </div>

                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '760px' }}>
                    <thead>
                      <tr style={{ background: '#eff6ff', borderBottom: '1px solid #dbeafe' }}>
                        <th style={thStyle}>Invoice &amp; Bed</th>
                        <th style={thStyle}>Total Fee</th>
                        <th style={thStyle}>Paid</th>
                        <th style={thStyle}>Due Balance</th>
                        <th style={thStyle}>Status</th>
                        <th style={thStyle}>Split Payment Slips (Click to View)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ padding: '30px', textAlign: 'center', color: '#6b7280' }}>
                            No invoices generated yet.
                          </td>
                        </tr>
                      ) : (
                        invoices.map((inv) => {
                          const total = Number(inv.totalAmount || 0);
                          const paid = Number(inv.paidAmount || 0);
                          const balance = Number(inv.pendingAmount ?? inv.balanceDue ?? Math.max(0, total - paid));
                          const sortedPayments = [...(inv.payments || [])].sort(
                            (a, b) => new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime()
                          );
                          return (
                            <tr key={inv.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={tdStyle}>
                                <div style={{ fontWeight: 700, color: '#111827' }}>{inv.invoiceNumber}</div>
                                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                  Bed: {inv.bedCode || profile?.assignedBedCode || '—'}
                                  {inv.dueDate ? ` • Due ${new Date(inv.dueDate).toLocaleDateString()}` : ''}
                                </div>
                              </td>
                              <td style={{ ...tdStyle, fontWeight: 700 }}>₹{total.toLocaleString()}</td>
                              <td style={{ ...tdStyle, fontWeight: 700, color: '#059669' }}>₹{paid.toLocaleString()}</td>
                              <td style={{ ...tdStyle, fontWeight: 700, color: balance > 0 ? '#dc2626' : '#059669' }}>₹{balance.toLocaleString()}</td>
                              <td style={tdStyle}>
                                <span className={`status-badge ${balance > 0 ? 'pending' : 'paid'}`}>{inv.status}</span>
                              </td>
                              <td style={tdStyle}>
                                {sortedPayments.length === 0 ? (
                                  <span style={{ fontSize: '0.76rem', color: '#9ca3af' }}>No slips yet</span>
                                ) : (
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                    {sortedPayments.map((p, idx) => (
                                      <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => openSlipModal(inv, idx)}
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '5px',
                                          padding: '5px 10px',
                                          borderRadius: '9999px',
                                          border: '1px solid #bfdbfe',
                                          background: '#eff6ff',
                                          color: '#1d4ed8',
                                          fontWeight: 700,
                                          fontSize: '0.74rem',
                                          cursor: 'pointer',
                                        }}
                                      >
                                        <Receipt size={12} /> Slip {idx + 1} • ₹{Number(p.amount).toLocaleString()}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Complete Installment & Receipt History */}
                <div style={{ ...cardStyle, padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.98rem', color: '#111827' }}>
                    Complete Payment &amp; Installment History ({allPaymentsChronological.length})
                  </div>
                  {allPaymentsChronological.length === 0 ? (
                    <div style={{ fontSize: '0.84rem', color: '#6b7280' }}>No payments recorded yet.</div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
                      {allPaymentsChronological.map((item) => (
                        <div key={item.payment.id} style={{ padding: '12px 14px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#111827' }}>
                              Slip {item.slipNumber} • ₹{Number(item.payment.amount).toLocaleString()}
                            </div>
                            <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                              {item.payment.receiptNumber} • {item.payment.paymentMode}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                              {new Date(item.payment.paymentDate).toLocaleString()}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openSlipModal(item.invoice, item.paymentIndex)}
                            style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1d4ed8', fontWeight: 700, fontSize: '0.74rem', cursor: 'pointer' }}
                          >
                            View Slip
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Printable Split Payment Slip Modal */}
      {activeSlip && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.58)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '16px' }}>
          <div style={{ background: '#ffffff', width: '100%', maxWidth: '520px', borderRadius: '16px', padding: '24px', boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #e5e7eb', paddingBottom: '12px' }}>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#1d4ed8', letterSpacing: '0.06em' }}>HOSTEL MANAGER</div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 800, marginTop: '2px' }}>
                  Payment Receipt — Slip {activeSlip.slipNumber}
                </h3>
                <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Receipt #: {activeSlip.payment.receiptNumber}</div>
              </div>
              <button type="button" onClick={() => setActiveSlip(null)} style={{ background: '#f3f4f6', border: 'none', borderRadius: '8px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                <X size={17} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.82rem', background: '#f8fafc', padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.7rem', fontWeight: 700 }}>STUDENT</div>
                <strong>{profile?.fullName}</strong>
                <div style={{ color: '#1d4ed8', fontWeight: 600 }}>{profile?.studentCode}</div>
              </div>
              <div>
                <div style={{ color: '#64748b', fontSize: '0.7rem', fontWeight: 700 }}>INVOICE &amp; MODE</div>
                <strong>{activeSlip.invoice.invoiceNumber}</strong>
                <div style={{ color: '#475569' }}>{activeSlip.payment.paymentMode} • {new Date(activeSlip.payment.paymentDate).toLocaleDateString()}</div>
              </div>
            </div>

            <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden', fontSize: '0.84rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 14px', borderBottom: '1px solid #f1f5f9' }}>
                <span>Total Invoice Amount</span>
                <strong>₹{Number(activeSlip.invoice.totalAmount || 0).toLocaleString()}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 14px', borderBottom: '1px solid #f1f5f9' }}>
                <span>Previously Paid</span>
                <span>₹{activeSlip.previouslyPaid.toLocaleString()}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 14px', borderBottom: '1px solid #f1f5f9', background: '#ecfdf5', color: '#047857', fontWeight: 800 }}>
                <span>Paid Now (Slip {activeSlip.slipNumber})</span>
                <span>₹{Number(activeSlip.payment.amount || 0).toLocaleString()}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 14px', borderBottom: '1px solid #f1f5f9' }}>
                <span>Cumulative Paid</span>
                <strong>₹{activeSlip.cumulativePaid.toLocaleString()}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', background: activeSlip.balanceAfterSlip > 0 ? '#fffbeb' : '#f8fafc', fontWeight: 800, color: activeSlip.balanceAfterSlip > 0 ? '#d97706' : '#059669' }}>
                <span>Balance Due After Slip {activeSlip.slipNumber}</span>
                <span>₹{activeSlip.balanceAfterSlip.toLocaleString()}</span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" onClick={() => window.print()} className="btn btn-primary">
                <Printer size={15} /> Print Slip
              </button>
              <button type="button" onClick={() => setActiveSlip(null)} className="btn btn-secondary">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface StudentPortalAccount {
  studentId: string;
  userId: string;
  studentCode: string;
  fullName: string;
  email: string;
  defaultPassword: string;
  isPortalActive: boolean;
  portalRequestStatus?: string;
  portalRequestedAt?: string | null;
  assignedBedCode?: string | null;
  buildingName?: string | null;
  buildingCode?: string | null;
  floorNumber?: number | null;
  roomNumber?: string | null;
  bedNumber?: string | null;
  phone?: string | null;
  dateOfBirth?: string | null;
  bloodGroup?: string | null;
  fatherName?: string | null;
  fatherPhone?: string | null;
  motherName?: string | null;
  motherPhone?: string | null;
  photoUrl?: string | null;
  latestInvoiceAmount?: number | null;
  latestPaidAmount?: number | null;
  latestPaymentMode?: string | null;
  latestReceiptNumber?: string | null;
  latestPaymentDate?: string | null;
}

export const StudentPortalManagerPage: React.FC<{
  buildings: Building[];
  onDecisionComplete?: () => void;
}> = ({ buildings, onDecisionComplete }) => {
  const [accounts, setAccounts] = useState<StudentPortalAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [selectedAccount, setSelectedAccount] = useState<StudentPortalAccount | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingCreds, setEditingCreds] = useState(false);
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editStudentCode, setEditStudentCode] = useState('');
  const [savingCreds, setSavingCreds] = useState(false);
  const [credMsg, setCredMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  const openAccountDetails = (acc: StudentPortalAccount) => {
    setSelectedAccount(acc);
    setEditingCreds(false);
    setEditEmail(acc.email);
    setEditPassword(acc.defaultPassword);
    setEditStudentCode(acc.studentCode);
    setCredMsg(null);
  };

  const buildLocationUniqueId = (acc: StudentPortalAccount) => {
    if (!acc.buildingCode || !acc.roomNumber) return acc.studentCode;
    const bSuffix = acc.assignedBedCode?.split('-').pop() || 'A';
    return `GV-${acc.buildingCode.toUpperCase()}-${acc.roomNumber}-${bSuffix}`;
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount) return;
    setSavingCreds(true);
    setCredMsg(null);
    try {
      const res = await api.put<{
        studentId: string;
        studentCode: string;
        email: string;
        defaultPassword: string;
      }>(`/auth/student-portal/${selectedAccount.studentId}/credentials`, {
        email: editEmail,
        password: editPassword !== selectedAccount.defaultPassword ? editPassword : null,
        studentCode: editStudentCode,
      });

      const updated: StudentPortalAccount = {
        ...selectedAccount,
        email: res.data.email || editEmail,
        defaultPassword: res.data.defaultPassword || editPassword,
        studentCode: res.data.studentCode || editStudentCode,
      };
      setSelectedAccount(updated);
      setAccounts((prev) =>
        prev.map((a) => (a.studentId === selectedAccount.studentId ? updated : a))
      );
      setEditingCreds(false);
      setCredMsg({ text: 'Student credentials updated and saved.' });
    } catch (err: any) {
      setCredMsg({
        text: err.response?.data?.message || 'Failed to update credentials.',
        isError: true,
      });
    } finally {
      setSavingCreds(false);
    }
  };

  const [decidingId, setDecidingId] = useState<string | null>(null);

  const loadAccounts = async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await api.get<StudentPortalAccount[]>('/auth/student-portal');
      setAccounts(res.data || []);
    } catch (err) {
      console.error('Failed to load student portal accounts:', err);
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    loadAccounts(true);
    const interval = setInterval(() => loadAccounts(false), 8000);
    return () => clearInterval(interval);
  }, []);

  const handlePortalDecision = async (acc: StudentPortalAccount, accept: boolean) => {
    setDecidingId(acc.studentId);
    try {
      const res = await api.post<{
        studentId: string;
        isPortalActive: boolean;
        portalRequestStatus: string;
      }>(`/auth/student-portal/${acc.studentId}/decision`, { accept });

      setAccounts((prev) =>
        prev.map((a) =>
          a.studentId === acc.studentId
            ? {
                ...a,
                isPortalActive: res.data.isPortalActive,
                portalRequestStatus: res.data.portalRequestStatus,
              }
            : a
        )
      );
      if (selectedAccount?.studentId === acc.studentId) {
        setSelectedAccount({
          ...selectedAccount,
          isPortalActive: res.data.isPortalActive,
          portalRequestStatus: res.data.portalRequestStatus,
        });
      }
      onDecisionComplete?.();
    } catch (err) {
      console.error('Failed to submit portal decision:', err);
    } finally {
      setDecidingId(null);
    }
  };

  const formatBedLabel = (bedCode?: string | null) => {
    if (!bedCode) return 'Unassigned';
    const matched = buildings.find((b) => bedCode.startsWith(`${b.code}-`) || bedCode === b.code);
    return matched ? `${matched.name} (${bedCode})` : bedCode;
  };

  const handleToggleAccess = async (acc: StudentPortalAccount) => {
    try {
      const next = !acc.isPortalActive;
      await api.put(`/auth/student-portal/${acc.studentId}/access?isActive=${next}`);
      setAccounts((prev) =>
        prev.map((a) => (a.studentId === acc.studentId ? { ...a, isPortalActive: next } : a))
      );
      if (selectedAccount?.studentId === acc.studentId) {
        setSelectedAccount({ ...selectedAccount, isPortalActive: next });
      }
    } catch (err) {
      console.error('Failed to toggle portal access:', err);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter(
      (a) =>
        a.fullName.toLowerCase().includes(q) ||
        a.studentCode.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q)
    );
  }, [accounts, query]);

  const pendingRequests = accounts.filter((a) => a.portalRequestStatus === 'PENDING');
  const activeCount = accounts.filter((a) => a.isPortalActive).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <KeyRound size={20} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.55rem', fontWeight: 700, color: '#111827' }}>Student Portal Manager</h2>
            <p style={{ fontSize: '0.85rem', color: '#6b7280' }}>
              View student login credentials, approve new portal requests, and turn portal access ON or OFF ({activeCount}/{accounts.length} active)
            </p>
          </div>
        </div>
        {pendingRequests.length > 0 && (
          <span style={{ padding: '6px 14px', borderRadius: '9999px', background: '#fef3c7', border: '1px solid #fcd34d', color: '#92400e', fontSize: '0.8rem', fontWeight: 700 }}>
            {pendingRequests.length} New Portal Request{pendingRequests.length > 1 ? 's' : ''} Awaiting Approval
          </span>
        )}
      </div>

      {/* Instant Portal Request Notifications after Payment */}
      {pendingRequests.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {pendingRequests.map((req) => (
            <div
              key={`pending-${req.studentId}`}
              style={{
                background: 'linear-gradient(135deg, #eff6ff 0%, #ffffff 100%)',
                border: '1.5px solid #3b82f6',
                borderRadius: '16px',
                padding: '18px 20px',
                boxShadow: '0 8px 24px rgba(37, 99, 235, 0.1)',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', borderBottom: '1px solid #dbeafe', paddingBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  {req.photoUrl ? (
                    <img src={req.photoUrl} alt={req.fullName} style={{ width: '52px', height: '58px', borderRadius: '10px', objectFit: 'cover', border: '1.5px solid #93c5fd' }} />
                  ) : (
                    <div style={{ width: '52px', height: '58px', borderRadius: '10px', background: '#dbeafe', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <User size={24} />
                    </div>
                  )}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, padding: '2px 8px', borderRadius: '9999px', background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d' }}>
                        NEW PORTAL REQUEST
                      </span>
                      <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        Payment Completed {req.portalRequestedAt ? `• ${new Date(req.portalRequestedAt).toLocaleString()}` : ''}
                      </span>
                    </div>
                    <h3 style={{ fontSize: '1.08rem', fontWeight: 700, color: '#111827', marginTop: '3px' }}>
                      {req.fullName} <span style={{ color: '#1d4ed8', fontWeight: 700, fontSize: '0.9rem' }}>({req.studentCode})</span>
                    </h3>
                    <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                      {req.buildingName ? `${req.buildingName} (${req.buildingCode}) • Floor ${req.floorNumber} • Room ${req.roomNumber} • Bed ${req.bedNumber || '—'}` : formatBedLabel(req.assignedBedCode)}
                    </div>
                  </div>
                </div>

                {/* Accept or Decline Only */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <button
                    type="button"
                    disabled={decidingId === req.studentId}
                    onClick={() => handlePortalDecision(req, true)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '9px 18px',
                      borderRadius: '10px',
                      border: 'none',
                      background: '#059669',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.84rem',
                      cursor: decidingId === req.studentId ? 'not-allowed' : 'pointer',
                    }}
                  >
                    <Check size={16} /> Accept
                  </button>
                  <button
                    type="button"
                    disabled={decidingId === req.studentId}
                    onClick={() => handlePortalDecision(req, false)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '9px 18px',
                      borderRadius: '10px',
                      border: '1px solid #fecaca',
                      background: '#fef2f2',
                      color: '#dc2626',
                      fontWeight: 700,
                      fontSize: '0.84rem',
                      cursor: decidingId === req.studentId ? 'not-allowed' : 'pointer',
                    }}
                  >
                    <X size={16} /> Decline
                  </button>
                </div>
              </div>

              {/* Full Details Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px', fontSize: '0.8rem' }}>
                <div style={{ background: '#ffffff', border: '1px solid #dbeafe', borderRadius: '10px', padding: '10px 12px' }}>
                  <div style={{ fontWeight: 700, color: '#1d4ed8', marginBottom: '4px' }}>Generated Login & Random Password</div>
                  <div><strong>Email:</strong> {req.email}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                    <span><strong>Password:</strong> <code style={{ background: '#eff6ff', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>{req.defaultPassword}</code></span>
                    <button
                      type="button"
                      onClick={() => handleCopy(req.defaultPassword, `req-pw-${req.studentId}`)}
                      style={{ padding: '2px 7px', borderRadius: '6px', border: '1px solid #bfdbfe', background: '#f8fafc', color: '#1d4ed8', fontSize: '0.7rem', fontWeight: 600, cursor: 'pointer' }}
                    >
                      {copiedId === `req-pw-${req.studentId}` ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px' }}>
                  <div style={{ fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Student Details</div>
                  <div><strong>Contact:</strong> {req.phone || '—'}</div>
                  <div><strong>DOB:</strong> {req.dateOfBirth ? new Date(req.dateOfBirth).toLocaleDateString() : '—'} • <strong>Blood:</strong> {req.bloodGroup || '—'}</div>
                </div>

                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px' }}>
                  <div style={{ fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Parents Details</div>
                  <div><strong>Father:</strong> {req.fatherName || '—'} ({req.fatherPhone || '—'})</div>
                  <div><strong>Mother:</strong> {req.motherName || '—'} ({req.motherPhone || '—'})</div>
                </div>

                <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '10px', padding: '10px 12px' }}>
                  <div style={{ fontWeight: 700, color: '#047857', marginBottom: '4px' }}>Payment Verified</div>
                  <div><strong>Receipt:</strong> {req.latestReceiptNumber || 'Completed'} ({req.latestPaymentMode || 'PAID'})</div>
                  <div><strong>Paid:</strong> ₹{(req.latestPaidAmount ?? 0).toLocaleString()} / ₹{(req.latestInvoiceAmount ?? 0).toLocaleString()}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ ...cardStyle, padding: '14px 18px', display: 'flex', alignItems: 'center', gap: '10px' }}>
        <Search size={16} color="#6b7280" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by GV ID, student name, or login email..."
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
              <th style={thStyle}>Portal Access</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} style={{ padding: '32px', textAlign: 'center', color: '#6b7280' }}>
                  Loading student portal accounts...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '36px', textAlign: 'center', color: '#6b7280' }}>
                  No student portal accounts found.
                </td>
              </tr>
            ) : (
              filtered.map((acc) => (
                <tr key={acc.studentId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ ...tdStyle, fontWeight: 700, color: '#1d4ed8' }}>{acc.studentCode}</td>
                  <td style={{ ...tdStyle, fontWeight: 600, color: '#111827' }}>{acc.fullName}</td>
                  <td style={tdStyle}>{formatBedLabel(acc.assignedBedCode)}</td>
                  <td style={tdStyle}>
                    {acc.portalRequestStatus === 'PENDING' ? (
                      <span className="status-badge pending">PENDING APPROVAL</span>
                    ) : acc.portalRequestStatus === 'DECLINED' ? (
                      <span className="status-badge overdue">DECLINED</span>
                    ) : (
                      <span className={`status-badge ${acc.isPortalActive ? 'available' : 'overdue'}`}>
                        {acc.isPortalActive ? 'ACCESS ON' : 'ACCESS OFF'}
                      </span>
                    )}
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>
                    {acc.portalRequestStatus === 'PENDING' ? (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        <button
                          type="button"
                          disabled={decidingId === acc.studentId}
                          onClick={() => handlePortalDecision(acc, true)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '6px 14px',
                            borderRadius: '9999px',
                            border: 'none',
                            background: '#059669',
                            color: '#ffffff',
                            fontWeight: 700,
                            fontSize: '0.76rem',
                            cursor: 'pointer',
                          }}
                        >
                          <Check size={13} /> Accept
                        </button>
                        <button
                          type="button"
                          disabled={decidingId === acc.studentId}
                          onClick={() => handlePortalDecision(acc, false)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '6px 14px',
                            borderRadius: '9999px',
                            border: '1px solid #fecaca',
                            background: '#fef2f2',
                            color: '#dc2626',
                            fontWeight: 700,
                            fontSize: '0.76rem',
                            cursor: 'pointer',
                          }}
                        >
                          <X size={13} /> Decline
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => openAccountDetails(acc)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '6px 13px',
                            borderRadius: '9999px',
                            border: '1px solid #bfdbfe',
                            background: '#eff6ff',
                            color: '#1d4ed8',
                            fontWeight: 600,
                            fontSize: '0.78rem',
                            cursor: 'pointer',
                          }}
                        >
                          <Eye size={14} /> View Details
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleAccess(acc)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '6px 13px',
                            borderRadius: '9999px',
                            border: `1px solid ${acc.isPortalActive ? '#fecaca' : '#a7f3d0'}`,
                            background: acc.isPortalActive ? '#fef2f2' : '#ecfdf5',
                            color: acc.isPortalActive ? '#dc2626' : '#059669',
                            fontWeight: 700,
                            fontSize: '0.76rem',
                            cursor: 'pointer',
                          }}
                        >
                          <Power size={13} /> {acc.isPortalActive ? 'Turn OFF' : 'Turn ON'}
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

      {/* View Details: Login Credentials + Full Student Info */}
      {selectedAccount && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 70 }}>
          <div style={{ background: '#ffffff', borderRadius: '18px', width: '100%', maxWidth: '680px', maxHeight: '90vh', overflowY: 'auto', padding: '26px', boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)', display: 'flex', flexDirection: 'column', gap: '18px', color: '#111827' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #e5e7eb', paddingBottom: '14px', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                {selectedAccount.photoUrl ? (
                  <img src={selectedAccount.photoUrl} alt={selectedAccount.fullName} style={{ width: '68px', height: '78px', borderRadius: '10px', objectFit: 'cover', border: '1.5px solid #bfdbfe' }} />
                ) : (
                  <div style={{ width: '68px', height: '78px', borderRadius: '10px', background: '#eff6ff', border: '1px dashed #93c5fd', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <User size={28} />
                  </div>
                )}
                <div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>{selectedAccount.fullName}</h3>
                  <div style={{ fontSize: '0.82rem', color: '#1d4ed8', fontWeight: 700 }}>
                    {selectedAccount.studentCode} • {formatBedLabel(selectedAccount.assignedBedCode)}
                  </div>
                  <div style={{ marginTop: '6px' }}>
                    <span className={`status-badge ${selectedAccount.isPortalActive ? 'available' : 'overdue'}`}>
                      {selectedAccount.isPortalActive ? 'PORTAL ACCESS ON' : 'PORTAL ACCESS OFF'}
                    </span>
                  </div>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedAccount(null)} style={{ background: '#f3f4f6', border: 'none', borderRadius: '8px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                <X size={17} />
              </button>
            </div>

            {/* Location Breakdown from Unique ID / Bed */}
            {selectedAccount.buildingName && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '8px', padding: '10px 12px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '0.8rem' }}>
                <div>
                  <span style={{ color: '#64748b', fontSize: '0.7rem', fontWeight: 600, display: 'block' }}>BUILDING</span>
                  <strong>{selectedAccount.buildingName} ({selectedAccount.buildingCode})</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', fontSize: '0.7rem', fontWeight: 600, display: 'block' }}>FLOOR</span>
                  <strong>Floor {selectedAccount.floorNumber}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', fontSize: '0.7rem', fontWeight: 600, display: 'block' }}>ROOM NO.</span>
                  <strong>Room {selectedAccount.roomNumber}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', fontSize: '0.7rem', fontWeight: 600, display: 'block' }}>BED</span>
                  <strong>{selectedAccount.bedNumber || '—'}</strong>
                </div>
              </div>
            )}

            {/* Login Credentials Box (Editable by Admin) */}
            <div style={{ padding: '14px 16px', borderRadius: '12px', background: '#eff6ff', border: '1px solid #bfdbfe', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <KeyRound size={15} /> Student Portal Login Credentials
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingCreds((prev) => !prev);
                    setCredMsg(null);
                  }}
                  style={{
                    padding: '4px 11px',
                    borderRadius: '8px',
                    border: '1px solid #93c5fd',
                    background: '#ffffff',
                    color: '#1d4ed8',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {editingCreds ? 'Cancel Edit' : 'Edit Credentials'}
                </button>
              </div>

              {credMsg && (
                <div style={{ padding: '8px 10px', borderRadius: '8px', background: credMsg.isError ? '#fef2f2' : '#ecfdf5', color: credMsg.isError ? '#dc2626' : '#047857', fontSize: '0.78rem', fontWeight: 600 }}>
                  {credMsg.text}
                </div>
              )}

              {editingCreds ? (
                <form onSubmit={handleSaveCredentials} style={{ display: 'flex', flexDirection: 'column', gap: '10px', background: '#ffffff', padding: '12px', borderRadius: '10px', border: '1px solid #dbeafe' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                    <div>
                      <label style={labelStyle}>Login Email / Username *</label>
                      <input type="email" required value={editEmail} onChange={(e) => setEditEmail(e.target.value)} style={inputStyle} />
                    </div>
                    <div>
                      <label style={labelStyle}>Portal Password *</label>
                      <input type="text" required value={editPassword} onChange={(e) => setEditPassword(e.target.value)} placeholder="Min 6 chars (Aa1)" style={inputStyle} />
                    </div>
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <label style={{ ...labelStyle, marginBottom: 0 }}>Unique Student ID (Building • Floor • Room) *</label>
                      {selectedAccount.buildingCode && (
                        <button
                          type="button"
                          onClick={() => setEditStudentCode(buildLocationUniqueId(selectedAccount))}
                          style={{ border: 'none', background: 'transparent', color: '#1d4ed8', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}
                        >
                          Use Location ID ({buildLocationUniqueId(selectedAccount)})
                        </button>
                      )}
                    </div>
                    <input required value={editStudentCode} onChange={(e) => setEditStudentCode(e.target.value.toUpperCase())} style={inputStyle} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" disabled={savingCreds} className="btn btn-primary" style={{ padding: '7px 16px', fontSize: '0.8rem' }}>
                      {savingCreds ? 'Saving...' : 'Save Credentials'}
                    </button>
                  </div>
                </form>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                  <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#ffffff', border: '1px solid #dbeafe', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <div>
                      <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>LOGIN EMAIL / USERNAME</div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#111827' }}>{selectedAccount.email}</div>
                    </div>
                    <button type="button" onClick={() => handleCopy(selectedAccount.email, 'email')} style={{ border: 'none', background: '#f1f5f9', borderRadius: '6px', padding: '5px 8px', cursor: 'pointer', fontSize: '0.7rem', fontWeight: 600, color: '#1d4ed8', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Copy size={12} /> {copiedId === 'email' ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#ffffff', border: '1px solid #dbeafe', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <div>
                      <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>PORTAL PASSWORD</div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#111827' }}>{selectedAccount.defaultPassword}</div>
                    </div>
                    <button type="button" onClick={() => handleCopy(selectedAccount.defaultPassword, 'pass')} style={{ border: 'none', background: '#f1f5f9', borderRadius: '6px', padding: '5px 8px', cursor: 'pointer', fontSize: '0.7rem', fontWeight: 600, color: '#1d4ed8', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Copy size={12} /> {copiedId === 'pass' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Personal & Parents Info */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
              <div style={{ padding: '12px 14px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '0.83rem', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <div style={{ fontWeight: 700, color: '#1d4ed8', marginBottom: '2px' }}>Student Details</div>
                <div><strong>Contact:</strong> {selectedAccount.phone || '—'}</div>
                <div><strong>DOB:</strong> {selectedAccount.dateOfBirth ? new Date(selectedAccount.dateOfBirth).toLocaleDateString() : '—'}</div>
                <div><strong>Blood Group:</strong> {selectedAccount.bloodGroup || '—'}</div>
              </div>
              <div style={{ padding: '12px 14px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '0.83rem', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <div style={{ fontWeight: 700, color: '#1d4ed8', marginBottom: '2px' }}>Parents Details</div>
                <div><strong>Father:</strong> {selectedAccount.fatherName || '—'} ({selectedAccount.fatherPhone || '—'})</div>
                <div><strong>Mother:</strong> {selectedAccount.motherName || '—'} ({selectedAccount.motherPhone || '—'})</div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '6px' }}>
              <button
                type="button"
                onClick={() => handleToggleAccess(selectedAccount)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '9px 18px',
                  borderRadius: '10px',
                  border: `1px solid ${selectedAccount.isPortalActive ? '#fecaca' : '#a7f3d0'}`,
                  background: selectedAccount.isPortalActive ? '#fef2f2' : '#ecfdf5',
                  color: selectedAccount.isPortalActive ? '#dc2626' : '#059669',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                }}
              >
                <Power size={15} /> {selectedAccount.isPortalActive ? 'Turn Portal Access OFF' : 'Turn Portal Access ON'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedAccount(null)}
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

interface LaundryDaySlot {
  day: string;
  isOpen: boolean;
  dropOffTime: string;
  pickUpTime: string;
  notes: string;
}

interface LaundryPickupRecord {
  id: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  bedCode: string;
  phone: string;
  bagCode: string;
  clothesCount: number;
  serviceType: string;
  pickupDay: string;
  pickupDate: string;
  pickupTime: string;
  deliveryDay?: string;
  deliveryDate?: string;
  deliveredDate?: string | null;
  deliveredAt?: string | null;
  imageUrl?: string | null;
  status: string;
  createdAt: string;
}

export const LaundryFacilityPage: React.FC<{
  readOnly?: boolean;
  studentProfile?: StudentRow | null;
  onPickupsUpdated?: () => void;
}> = ({ readOnly = false, studentProfile = null, onPickupsUpdated }) => {
  const { t } = useLanguage();
  const tStaff = (key: Parameters<typeof t>[0], enFallback: string) =>
    studentProfile ? enFallback : t(key, enFallback);
  const [days, setDays] = useState<LaundryDaySlot[]>([]);
  const [todayDayName, setTodayDayName] = useState('');
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  // Laundry Pickup Booking state
  const [pickups, setPickups] = useState<LaundryPickupRecord[]>([]);
  const [bagCode, setBagCode] = useState('');
  const [clothesCount, setClothesCount] = useState(5);
  const [serviceType, setServiceType] = useState('Regular Wash');
  const [selectedPickupDay, setSelectedPickupDay] = useState('');
  const [laundryImageUrl, setLaundryImageUrl] = useState<string | null>(null);
  const [bookingPickup, setBookingPickup] = useState(false);
  const [pickupMsg, setPickupMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const [nowTime, setNowTime] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNowTime(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  const loadSchedule = async () => {
    setLoading(true);
    try {
      const res = await api.get<{
        updatedAt: string;
        todayDayName: string;
        days: LaundryDaySlot[];
      }>('/laundry/schedule');
      const loadedDays = res.data?.days || [];
      setDays(loadedDays);
      setTodayDayName(res.data?.todayDayName || '');
      setUpdatedAt(res.data?.updatedAt || null);
      const firstOpen = loadedDays.find((d) => d.isOpen);
      if (firstOpen && !selectedPickupDay) {
        setSelectedPickupDay(firstOpen.day);
      }
    } catch (err) {
      console.error('Failed to load laundry schedule:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadPickups = async () => {
    try {
      const endpoint = studentProfile ? '/laundry/pickups/my' : '/laundry/pickups';
      const res = await api.get<LaundryPickupRecord[]>(endpoint);
      setPickups(res.data || []);
    } catch {
      // ignore if role has no access
    }
  };

  useEffect(() => {
    loadSchedule();
    loadPickups();
  }, [studentProfile?.id]);

  const handleLaundryImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLaundryImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const openDays = days.filter((d) => d.isOpen);
  const activePickupSlot = openDays.find((d) => d.day === selectedPickupDay) || openDays[0] || null;

  const computePickupAndDelivery = (dayName: string) => {
    const order = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const targetIdx = order.findIndex((x) => x.toLowerCase() === dayName.toLowerCase());
    if (targetIdx < 0) {
      return { pickupDateLabel: dayName, deliveryDay: '', deliveryDateLabel: '—' };
    }
    const now = new Date();
    const diff = (targetIdx - now.getDay() + 7) % 7;
    const pickupDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);

    // Thursday pickup -> Sunday delivery (+3 days); Sunday pickup -> Thursday delivery (+4 days)
    // For any other day, deliver on the next upcoming Thursday or Sunday.
    let deliveryOffsetDays = 3;
    if (targetIdx === 4) {
      deliveryOffsetDays = 3; // Thursday -> Sunday
    } else if (targetIdx === 0) {
      deliveryOffsetDays = 4; // Sunday -> Thursday
    } else {
      const toThu = (4 - targetIdx + 7) % 7;
      const toSun = (0 - targetIdx + 7) % 7;
      deliveryOffsetDays = Math.min(toThu, toSun);
    }

    const deliveryDate = new Date(pickupDate.getFullYear(), pickupDate.getMonth(), pickupDate.getDate() + deliveryOffsetDays);
    const fmt = (d: Date) =>
      d.toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' });

    return {
      pickupDateLabel: fmt(pickupDate),
      deliveryDay: order[deliveryDate.getDay()],
      deliveryDateLabel: fmt(deliveryDate),
    };
  };

  const activeDates = activePickupSlot ? computePickupAndDelivery(activePickupSlot.day) : null;

  const handleBookPickup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canProceedBooking) {
      setPickupMsg({
        text: 'Book Laundry Pickup is only available to proceed on an open laundry day between 04:30 PM and 06:30 PM.',
        isError: true,
      });
      return;
    }
    if (!bagCode.trim()) {
      setPickupMsg({ text: 'Please enter the external laundry code printed on your laundry bag.', isError: true });
      return;
    }
    if (!activePickupSlot) {
      setPickupMsg({ text: 'No open laundry day is currently scheduled by Hostel Admin.', isError: true });
      return;
    }
    setBookingPickup(true);
    setPickupMsg(null);
    try {
      const { pickupDateLabel, deliveryDay, deliveryDateLabel } = computePickupAndDelivery(activePickupSlot.day);
      await api.post('/laundry/pickups', {
        bagCode: bagCode.trim().toUpperCase(),
        clothesCount,
        serviceType,
        pickupDay: activePickupSlot.day,
        pickupDate: pickupDateLabel,
        pickupTime: activePickupSlot.dropOffTime,
        deliveryDay,
        deliveryDate: deliveryDateLabel,
        imageUrl: laundryImageUrl,
      });
      setBagCode('');
      setClothesCount(5);
      setLaundryImageUrl(null);
      setPickupMsg({ text: 'Laundry pickup booked and confirmed!' });
      loadPickups();
      onPickupsUpdated?.();
    } catch (err: any) {
      setPickupMsg({
        text: err.response?.data?.message || 'Failed to book laundry pickup.',
        isError: true,
      });
    } finally {
      setBookingPickup(false);
    }
  };

  const handleUpdatePickupStatus = async (pickupId: string, status: string) => {
    try {
      const res = await api.put<LaundryPickupRecord>(`/laundry/pickups/${pickupId}/status`, { status });
      setPickups((prev) => prev.map((p) => (p.id === pickupId ? (res.data || { ...p, status }) : p)));
      onPickupsUpdated?.();
    } catch (err) {
      console.error('Failed to update pickup status:', err);
    }
  };

  const handleExportLaundryPdf = () => {
    const win = window.open('', '_blank', 'width=980,height=720');
    if (!win) return;
    const totalCount = pickups.length;
    const activeCount = pickups.filter((p) => p.status !== 'DELIVERED' && p.status !== 'COMPLETED').length;
    const deliveredCount = totalCount - activeCount;
    const rowsHtml =
      pickups.length === 0
        ? '<tr><td colspan="7" style="text-align:center;padding:20px;color:#64748b;">No student laundry pickup records found.</td></tr>'
        : pickups
            .map(
              (p, idx) => `
              <tr>
                <td>${idx + 1}</td>
                <td><strong>${p.studentName}</strong><br/><span style="color:#1d4ed8;font-size:11px;">${p.studentCode} • ${p.bedCode}</span>${p.phone ? `<br/><span style="color:#475569;font-size:11px;">${p.phone}</span>` : ''}</td>
                <td><strong>${p.bagCode}</strong></td>
                <td>${p.clothesCount} Clothes<br/><span style="color:#475569;font-size:11px;">${p.serviceType}</span></td>
                <td>${p.pickupDate}<br/><span style="color:#475569;font-size:11px;">${p.pickupTime}</span></td>
                <td><strong style="color:#047857;">${
                  p.status === 'DELIVERED' && p.deliveredDate
                    ? `${p.deliveredDate}${p.deliveryDate ? `<br/><span style="color:#64748b;font-size:10px;font-weight:500;">Scheduled: ${p.deliveryDate}</span>` : ''}`
                    : p.deliveryDate || '—'
                }</strong></td>
                <td><span style="padding:3px 8px;border-radius:999px;font-size:11px;font-weight:700;background:${p.status === 'DELIVERED' ? '#ecfdf5' : '#eff6ff'};color:${p.status === 'DELIVERED' ? '#047857' : '#1d4ed8'};">${p.status}</span></td>
              </tr>`
            )
            .join('');

    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>Hostel Manager — Student Laundry Report</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; padding: 28px; color: #111827; }
            .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1d4ed8; padding-bottom: 12px; margin-bottom: 18px; }
            h1 { margin: 0; font-size: 20px; color: #1e3a8a; }
            .meta { font-size: 12px; color: #475569; margin-top: 4px; }
            .stats { display: flex; gap: 16px; margin-bottom: 18px; }
            .stat { padding: 10px 14px; border: 1px solid #dbeafe; background: #eff6ff; border-radius: 8px; font-size: 12px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; }
            th { background: #eff6ff; color: #1e3a8a; text-align: left; padding: 9px 10px; border-bottom: 1.5px solid #bfdbfe; }
            td { padding: 9px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
            @media print { body { padding: 12px; } }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1>HOSTEL MANAGER — Student Laundry Pickup Report</h1>
              <div class="meta">Generated on: ${new Date().toLocaleString()}</div>
            </div>
          </div>
          <div class="stats">
            <div class="stat">Total Requests: <strong>${totalCount}</strong></div>
            <div class="stat">Active / Pending: <strong>${activeCount}</strong></div>
            <div class="stat">Delivered / Completed: <strong>${deliveredCount}</strong></div>
          </div>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Student &amp; GV ID</th>
                <th>Bag Code</th>
                <th>Clothes &amp; Service</th>
                <th>Pickup Slot</th>
                <th>Delivery Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const updateDayField = (idx: number, patch: Partial<LaundryDaySlot>) => {
    setDays((prev) => prev.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const res = await api.put<{
        updatedAt: string;
        todayDayName: string;
        days: LaundryDaySlot[];
      }>('/laundry/schedule', { days });
      setDays(res.data?.days || days);
      setUpdatedAt(res.data?.updatedAt || new Date().toISOString());
      setSaveMsg({ text: 'Weekly laundry schedule saved! Students can now view it in their portal.' });
    } catch (err: any) {
      setSaveMsg({
        text: err.response?.data?.message || 'Failed to save weekly laundry schedule.',
        isError: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const todaySlot = days.find((d) => d.day.toLowerCase() === todayDayName.toLowerCase());
  const currentMinutes = nowTime.getHours() * 60 + nowTime.getMinutes();
  const isWithinBookingWindow = currentMinutes >= 16 * 60 + 30 && currentMinutes <= 18 * 60 + 30;
  const canProceedBooking = Boolean(todaySlot?.isOpen) && isWithinBookingWindow;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Shirt size={20} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.55rem', fontWeight: 700, color: '#111827' }}>{tStaff('laundry.title', 'Laundry Facility')}</h2>
            <p style={{ fontSize: '0.85rem', color: '#6b7280' }}>
              {readOnly
                ? 'Weekly laundry drop-off & pick-up schedule set by Hostel Admin'
                : tStaff('laundry.subtitle', 'Set weekly laundry days, drop-off & pick-up timings, and building batch notes')}
            </p>
          </div>
        </div>
        {updatedAt && (
          <span style={{ fontSize: '0.76rem', color: '#64748b', fontWeight: 600 }}>
            Last updated: {new Date(updatedAt).toLocaleString()}
          </span>
        )}
      </div>

      {/* Today's Laundry Banner */}
      {todaySlot && (
        <div style={{ ...cardStyle, padding: '16px 20px', background: todaySlot.isOpen ? '#eff6ff' : '#fef2f2', borderColor: todaySlot.isOpen ? '#bfdbfe' : '#fecaca', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#ffffff', color: todaySlot.isOpen ? '#1d4ed8' : '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Clock size={18} />
            </div>
            <div>
              <div style={{ fontSize: '0.76rem', fontWeight: 800, color: todaySlot.isOpen ? '#1d4ed8' : '#dc2626', textTransform: 'uppercase' }}>
                TODAY ({todaySlot.day}) • {todaySlot.isOpen ? 'LAUNDRY OPEN' : 'LAUNDRY CLOSED'}
              </div>
              <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#111827', marginTop: '2px' }}>
                {todaySlot.isOpen
                  ? `Drop-Off: ${todaySlot.dropOffTime}  •  Pick-Up: ${todaySlot.pickUpTime}`
                  : 'No laundry collection today'}
              </div>
              {todaySlot.notes && (
                <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: '2px' }}>{todaySlot.notes}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {saveMsg && (
        <div style={{ padding: '10px 14px', borderRadius: '10px', background: saveMsg.isError ? '#fef2f2' : '#ecfdf5', border: `1px solid ${saveMsg.isError ? '#fecaca' : '#a7f3d0'}`, color: saveMsg.isError ? '#dc2626' : '#047857', fontSize: '0.84rem', fontWeight: 600 }}>
          {saveMsg.text}
        </div>
      )}

      {/* Admin / Staff Portal: Student Laundry Pickup Requests + PDF Extract */}
      {!studentProfile && (
        <div style={{ ...cardStyle, overflowX: 'auto' }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.98rem', color: '#111827' }}>
                {tStaff('laundry.requests', 'Student Laundry Pickup Requests')} ({pickups.length})
              </div>
              <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                Active: {pickups.filter((p) => p.status !== 'DELIVERED' && p.status !== 'COMPLETED').length} • Completed: {pickups.filter((p) => p.status === 'DELIVERED' || p.status === 'COMPLETED').length}
              </div>
            </div>
            <button
              type="button"
              onClick={handleExportLaundryPdf}
              className="btn btn-secondary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: 700 }}
            >
              <Printer size={15} /> {tStaff('laundry.extractPdf', 'Extract PDF')}
            </button>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '780px' }}>
            <thead>
              <tr style={{ background: '#eff6ff', borderBottom: '1px solid #dbeafe' }}>
                <th style={thStyle}>Student &amp; GV ID</th>
                <th style={thStyle}>External Bag Code</th>
                <th style={thStyle}>Details</th>
                <th style={thStyle}>Pickup &amp; Delivery</th>
                <th style={thStyle}>Status</th>
              </tr>
            </thead>
            <tbody>
              {pickups.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: '26px', textAlign: 'center', color: '#6b7280' }}>
                    No student laundry pickups booked yet.
                  </td>
                </tr>
              ) : (
                pickups.map((p) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={tdStyle}>
                      <div style={{ fontWeight: 700 }}>{p.studentName}</div>
                      <div style={{ fontSize: '0.75rem', color: '#1d4ed8', fontWeight: 600 }}>{p.studentCode} • {p.bedCode}</div>
                    </td>
                    <td style={{ ...tdStyle, fontWeight: 800, color: '#1d4ed8' }}>{p.bagCode}</td>
                    <td style={tdStyle}>
                      {p.clothesCount} Clothes • {p.serviceType}
                    </td>
                    <td style={tdStyle}>
                      <div>{p.pickupDate}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{p.pickupTime}</div>
                      {p.status === 'DELIVERED' && p.deliveredDate ? (
                        <div style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 700, marginTop: '2px' }}>
                          Delivered: {p.deliveredDate}
                          {p.deliveryDate && (
                            <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 500 }}>
                              Scheduled: {p.deliveryDate}
                            </div>
                          )}
                        </div>
                      ) : (
                        p.deliveryDate && (
                          <div style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 700, marginTop: '2px' }}>
                            Expected Delivery: {p.deliveryDate}
                          </div>
                        )
                      )}
                    </td>
                    <td style={tdStyle}>
                      <select
                        value={p.status}
                        onChange={(e) => handleUpdatePickupStatus(p.id, e.target.value)}
                        style={{ ...inputStyle, width: 'auto', padding: '5px 10px', fontSize: '0.78rem', fontWeight: 700 }}
                      >
                        <option value="BOOKED">BOOKED</option>
                        <option value="PICKED_UP">PICKED_UP</option>
                        <option value="WASHING">WASHING</option>
                        <option value="READY">READY</option>
                        <option value="DELIVERED">DELIVERED</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <form onSubmit={handleSaveSchedule} style={{ ...cardStyle, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '760px' }}>
          <thead>
            <tr style={{ background: '#eff6ff', borderBottom: '1px solid #dbeafe' }}>
              <th style={thStyle}>Day</th>
              <th style={thStyle}>Status</th>
              <th style={thStyle}>Drop-Off Time</th>
              <th style={thStyle}>Pick-Up Time</th>
              <th style={thStyle}>Building / Batch Notes</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} style={{ padding: '32px', textAlign: 'center', color: '#6b7280' }}>
                  Loading weekly laundry schedule...
                </td>
              </tr>
            ) : (
              days.map((slot, idx) => {
                const isToday = slot.day.toLowerCase() === todayDayName.toLowerCase();
                return (
                  <tr
                    key={slot.day}
                    style={{
                      borderBottom: idx === days.length - 1 ? 'none' : '1px solid #f1f5f9',
                      background: isToday ? '#f0fdf4' : 'transparent',
                    }}
                  >
                    <td style={{ ...tdStyle, fontWeight: 700, color: '#1d4ed8', whiteSpace: 'nowrap' }}>
                      <span>{slot.day}</span>
                      {isToday && (
                        <span style={{ marginLeft: '8px', fontSize: '0.68rem', fontWeight: 800, padding: '2px 7px', borderRadius: '9999px', background: '#10b981', color: '#ffffff' }}>
                          TODAY
                        </span>
                      )}
                    </td>
                    <td style={tdStyle}>
                      {readOnly ? (
                        <span className={`status-badge ${slot.isOpen ? 'available' : 'overdue'}`}>
                          {slot.isOpen ? 'OPEN' : 'CLOSED'}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => updateDayField(idx, { isOpen: !slot.isOpen })}
                          style={{
                            padding: '5px 12px',
                            borderRadius: '9999px',
                            border: `1px solid ${slot.isOpen ? '#a7f3d0' : '#fecaca'}`,
                            background: slot.isOpen ? '#ecfdf5' : '#fef2f2',
                            color: slot.isOpen ? '#059669' : '#dc2626',
                            fontWeight: 700,
                            fontSize: '0.74rem',
                            cursor: 'pointer',
                          }}
                        >
                          {slot.isOpen ? 'OPEN' : 'CLOSED'}
                        </button>
                      )}
                    </td>
                    <td style={tdStyle}>
                      {readOnly ? (
                        <span style={{ fontWeight: 600, color: slot.isOpen ? '#111827' : '#9ca3af' }}>
                          {slot.isOpen ? slot.dropOffTime : 'Closed'}
                        </span>
                      ) : (
                        <input
                          disabled={!slot.isOpen}
                          value={slot.isOpen ? slot.dropOffTime : 'Closed'}
                          onChange={(e) => updateDayField(idx, { dropOffTime: e.target.value })}
                          placeholder="e.g. 08:00 AM – 10:30 AM"
                          style={{ ...inputStyle, opacity: slot.isOpen ? 1 : 0.6 }}
                        />
                      )}
                    </td>
                    <td style={tdStyle}>
                      {readOnly ? (
                        <span style={{ fontWeight: 600, color: slot.isOpen ? '#111827' : '#9ca3af' }}>
                          {slot.isOpen ? slot.pickUpTime : 'Closed'}
                        </span>
                      ) : (
                        <input
                          disabled={!slot.isOpen}
                          value={slot.isOpen ? slot.pickUpTime : 'Closed'}
                          onChange={(e) => updateDayField(idx, { pickUpTime: e.target.value })}
                          placeholder="e.g. 05:30 PM – 07:30 PM"
                          style={{ ...inputStyle, opacity: slot.isOpen ? 1 : 0.6 }}
                        />
                      )}
                    </td>
                    <td style={tdStyle}>
                      {readOnly ? (
                        <span style={{ color: '#475569' }}>{slot.notes || '—'}</span>
                      ) : (
                        <input
                          value={slot.notes}
                          onChange={(e) => updateDayField(idx, { notes: e.target.value })}
                          placeholder="e.g. Boys Buildings / All Hostels"
                          style={inputStyle}
                        />
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {!readOnly && !loading && (
          <div style={{ padding: '14px 18px', borderTop: '1px solid #e5e7eb', display: 'flex', justifyContent: 'flex-end', background: '#f8fafc' }}>
            <button type="submit" disabled={saving} className="btn btn-primary">
              <Check size={16} /> {saving ? 'Saving Schedule...' : 'Save Weekly Schedule'}
            </button>
          </div>
        )}
      </form>

      {/* Student Portal: 3-Step Book Laundry Pickup Card */}
      {studentProfile && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <form onSubmit={handleBookPickup} style={{ ...cardStyle, padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: '18px', borderColor: '#bfdbfe' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Shirt size={20} color="#1d4ed8" /> Book Laundry Pickup
              </h3>
              <div style={{ fontSize: '0.78rem', color: '#475569', background: '#eff6ff', padding: '5px 12px', borderRadius: '9999px', border: '1px solid #bfdbfe', fontWeight: 600 }}>
                <strong>{studentProfile.fullName}</strong> • {studentProfile.studentCode} • Bed: <strong>{studentProfile.assignedBedCode || 'Unassigned'}</strong>
              </div>
            </div>

            <div
              style={{
                padding: '10px 14px',
                borderRadius: '10px',
                background: canProceedBooking ? '#ecfdf5' : '#fffbeb',
                border: `1px solid ${canProceedBooking ? '#a7f3d0' : '#fde68a'}`,
                color: canProceedBooking ? '#047857' : '#b45309',
                fontSize: '0.83rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Clock size={16} />
              {canProceedBooking
                ? `Booking Window Open (${todaySlot?.day} • 04:30 PM – 06:30 PM) — You can proceed to book now.`
                : !todaySlot?.isOpen
                  ? `Booking Locked: Today (${todayDayName || 'Today'}) is not an open laundry day. Booking opens only on laundry day from 04:30 PM to 06:30 PM.`
                  : `Booking Locked: Today (${todaySlot.day}) is a laundry day, and booking will open from 04:30 PM to 06:30 PM only.`}
            </div>

            {pickupMsg && (
              <div style={{ padding: '10px 14px', borderRadius: '10px', background: pickupMsg.isError ? '#fef2f2' : '#ecfdf5', border: `1px solid ${pickupMsg.isError ? '#fecaca' : '#a7f3d0'}`, color: pickupMsg.isError ? '#dc2626' : '#047857', fontSize: '0.84rem', fontWeight: 600 }}>
                {pickupMsg.text}
              </div>
            )}

            {/* Step 1: Upload Laundry Image */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 700, fontSize: '0.94rem', color: '#111827' }}>
                <span style={{ width: '24px', height: '24px', borderRadius: '50%', background: '#1d4ed8', color: '#ffffff', fontSize: '0.76rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>1</span>
                Upload Laundry Image
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                <label style={{ flex: 1, minWidth: '240px', border: '1.5px dashed #93c5fd', borderRadius: '12px', background: '#f8fafc', padding: '20px', textAlign: 'center', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                  <Upload size={26} color="#2563eb" />
                  <span style={{ fontSize: '0.84rem', fontWeight: 600, color: '#1f2937' }}>Click to upload laundry bag photo</span>
                  <span style={{ fontSize: '0.72rem', color: '#6b7280' }}>JPG, PNG (Optional)</span>
                  <input type="file" accept="image/*" onChange={handleLaundryImageChange} style={{ display: 'none' }} />
                </label>
                {laundryImageUrl && (
                  <div style={{ position: 'relative' }}>
                    <img src={laundryImageUrl} alt="Laundry bag" style={{ width: '140px', height: '100px', borderRadius: '12px', objectFit: 'cover', border: '1.5px solid #bfdbfe' }} />
                    <button
                      type="button"
                      onClick={() => setLaundryImageUrl(null)}
                      style={{ position: 'absolute', top: '-8px', right: '-8px', width: '24px', height: '24px', borderRadius: '50%', border: '1px solid #e2e8f0', background: '#ffffff', color: '#111827', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 2px 6px rgba(0,0,0,0.12)' }}
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Step 2: Enter Details + External Laundry Bag Code + Green View Student Details */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 700, fontSize: '0.94rem', color: '#111827' }}>
                <span style={{ width: '24px', height: '24px', borderRadius: '50%', background: '#1d4ed8', color: '#ffffff', fontSize: '0.76rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>2</span>
                Enter Details &amp; External Laundry Bag Code
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '14px', alignItems: 'end' }}>
                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                    External Laundry Bag Code *
                  </label>
                  <input
                    required
                    value={bagCode}
                    onChange={(e) => setBagCode(e.target.value)}
                    placeholder="e.g. BAG-4092"
                    style={{ ...inputStyle, fontWeight: 700, textTransform: 'uppercase' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                    Number of Clothes (Max 10) *
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', border: '1px solid #d1d5db', borderRadius: '10px', overflow: 'hidden', background: '#ffffff' }}>
                      <button
                        type="button"
                        onClick={() => setClothesCount((c) => Math.max(1, c - 1))}
                        style={{ padding: '8px 14px', border: 'none', background: '#f8fafc', fontWeight: 800, cursor: 'pointer', fontSize: '1rem' }}
                      >
                        −
                      </button>
                      <span style={{ padding: '8px 18px', fontWeight: 800, fontSize: '0.95rem', minWidth: '46px', textAlign: 'center' }}>{clothesCount}</span>
                      <button
                        type="button"
                        onClick={() => setClothesCount((c) => Math.min(10, c + 1))}
                        style={{ padding: '8px 14px', border: 'none', background: '#f8fafc', fontWeight: 800, cursor: 'pointer', fontSize: '1rem' }}
                      >
                        +
                      </button>
                    </div>
                    <Check size={18} color="#059669" />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '5px' }}>
                    Select Service Type
                  </label>
                  <select value={serviceType} onChange={(e) => setServiceType(e.target.value)} style={inputStyle}>
                    <option value="Regular Wash">Regular Wash</option>
                    <option value="Wash & Iron">Wash &amp; Iron</option>
                    <option value="Dry Clean">Dry Clean</option>
                    <option value="Bed Linen">Bed Linen</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Step 3: Confirm & Book */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 700, fontSize: '0.94rem', color: '#111827' }}>
                <span style={{ width: '24px', height: '24px', borderRadius: '50%', background: '#1d4ed8', color: '#ffffff', fontSize: '0.76rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>3</span>
                Confirm &amp; Book
              </div>

              {openDays.length > 1 && (
                <div>
                  <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '4px' }}>Select Open Laundry Day</label>
                  <select value={activePickupSlot?.day || ''} onChange={(e) => setSelectedPickupDay(e.target.value)} style={{ ...inputStyle, maxWidth: '280px' }}>
                    {openDays.map((d) => (
                      <option key={d.day} value={d.day}>{d.day} ({d.dropOffTime})</option>
                    ))}
                  </select>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px', padding: '14px 16px', borderRadius: '12px', background: '#eff6ff', border: '1px solid #bfdbfe' }}>
                <div>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#1d4ed8' }}>Pickup Date</div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#111827', marginTop: '2px' }}>
                    {activeDates ? activeDates.pickupDateLabel : 'No open day'}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#1d4ed8' }}>Pickup Time</div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#111827', marginTop: '2px' }}>
                    {activePickupSlot ? activePickupSlot.dropOffTime : 'Closed'}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#059669' }}>Expected Delivery Date</div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#047857', marginTop: '2px' }}>
                    {activeDates ? activeDates.deliveryDateLabel : '—'}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#1d4ed8' }}>Student &amp; Bag Tag</div>
                  <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#111827', marginTop: '2px' }}>
                    {studentProfile.studentCode} • Bag: {bagCode.trim().toUpperCase() || '—'}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={!canProceedBooking || bookingPickup || !activePickupSlot}
                className="btn btn-primary"
                style={{
                  justifyContent: 'center',
                  padding: '12px 20px',
                  fontSize: '0.95rem',
                  opacity: !canProceedBooking ? 0.55 : 1,
                  cursor: !canProceedBooking ? 'not-allowed' : 'pointer',
                }}
              >
                <Check size={18} />{' '}
                {!canProceedBooking
                  ? 'Available Only on Laundry Day (04:30 PM – 06:30 PM)'
                  : bookingPickup
                    ? 'Confirming Booking...'
                    : 'Confirm Booking'}
              </button>
            </div>
          </form>

          {/* Student's Active Laundry Pickups (shown until completed) + Delivered Laundry History */}
          {(() => {
            const activeStudentPickups = pickups.filter(
              (p) => p.status !== 'DELIVERED' && p.status !== 'COMPLETED'
            );
            const completedStudentPickups = pickups.filter(
              (p) => p.status === 'DELIVERED' || p.status === 'COMPLETED'
            );
            return (
              <>
                <div style={{ ...cardStyle, padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.98rem', color: '#111827' }}>
                    Active Laundry Pickup Requests ({activeStudentPickups.length})
                  </div>
                  {activeStudentPickups.length === 0 ? (
                    <div style={{ fontSize: '0.84rem', color: '#6b7280' }}>No active laundry pickup requests.</div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
                      {activeStudentPickups.map((p) => (
                        <div key={p.id} style={{ padding: '12px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', gap: '10px', alignItems: 'center' }}>
                          {p.imageUrl && (
                            <img src={p.imageUrl} alt={p.bagCode} style={{ width: '54px', height: '54px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0 }} />
                          )}
                          <div style={{ flex: 1, fontSize: '0.8rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                              <strong style={{ color: '#1d4ed8' }}>Bag: {p.bagCode}</strong>
                              <span className="status-badge pending">{p.status}</span>
                            </div>
                            <div>{p.clothesCount} Clothes • {p.serviceType}</div>
                            <div style={{ color: '#64748b', fontSize: '0.73rem' }}>Pickup: {p.pickupDate} • {p.pickupTime}</div>
                            {p.deliveryDate && (
                              <div style={{ color: '#059669', fontSize: '0.73rem', fontWeight: 700 }}>Delivery: {p.deliveryDate}</div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ ...cardStyle, padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '10px', borderColor: '#a7f3d0' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.98rem', color: '#065f46' }}>
                    Completed Laundry History ({completedStudentPickups.length})
                  </div>
                  {completedStudentPickups.length === 0 ? (
                    <div style={{ fontSize: '0.84rem', color: '#6b7280' }}>No delivered laundry history yet.</div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
                      {completedStudentPickups.map((p) => (
                        <div key={p.id} style={{ padding: '12px', borderRadius: '10px', background: '#f0fdf4', border: '1px solid #a7f3d0', display: 'flex', gap: '10px', alignItems: 'center' }}>
                          {p.imageUrl && (
                            <img src={p.imageUrl} alt={p.bagCode} style={{ width: '54px', height: '54px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0 }} />
                          )}
                          <div style={{ flex: 1, fontSize: '0.8rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                              <strong style={{ color: '#047857' }}>Bag: {p.bagCode}</strong>
                              <span className="status-badge available">{p.status}</span>
                            </div>
                            <div>{p.clothesCount} Clothes • {p.serviceType}</div>
                            <div style={{ color: '#64748b', fontSize: '0.73rem' }}>Pickup: {p.pickupDate} • {p.pickupTime}</div>
                            {(p.deliveredDate || p.deliveryDate) && (
                              <div style={{ color: '#059669', fontSize: '0.73rem', fontWeight: 700 }}>
                                Delivered: {p.deliveredDate || p.deliveryDate}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            );
          })()}
        </div>
      )}
    </div>
  );
};
