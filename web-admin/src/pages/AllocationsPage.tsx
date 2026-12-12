import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { Building, BuildingMap } from '../types';
import { UserCheck, ArrowRightLeft, LogOut, Building2, BedDouble, Sparkles, Check, Info, X, User, CreditCard, Smartphone, QrCode, Banknote, CalendarClock, Upload } from 'lucide-react';

interface StudentSummary {
  id: string;
  studentCode: string;
  fullName: string;
  email: string;
  assignedBedId?: string | null;
  assignedBedCode?: string | null;
}

interface AllocationsPageProps {
  buildings: Building[];
  initialIntent?: {
    buildingId: string;
    action: 'assign' | 'transfer' | 'vacate';
    nonce: number;
  } | null;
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
};

export const AllocationsPage: React.FC<AllocationsPageProps> = ({ buildings, initialIntent, onRefreshData }) => {
  const [activeModal, setActiveModal] = useState<'assign' | 'transfer' | 'vacate' | null>(null);

  // Building & Bed selection states (Step 1 & 2)
  const [buildingGroup, setBuildingGroup] = useState<'BOYS' | 'GIRLS' | 'ALL'>('BOYS');
  const [selectedBuildingId, setSelectedBuildingId] = useState('');
  const [buildingMap, setBuildingMap] = useState<BuildingMap | null>(null);
  const [selectedFloorNumber, setSelectedFloorNumber] = useState<string>('ALL');
  const [selectedBedIds, setSelectedBedIds] = useState<string[]>([]);
  const [bedStudents, setBedStudents] = useState<
    Record<
      string,
      {
        studentId: string;
        studentName: string;
        studentEmail: string;
        studentPhone: string;
        dateOfBirth: string;
        bloodGroup: string;
        fatherName: string;
        fatherPhone: string;
        motherName: string;
        motherPhone: string;
        rentAmount: string;
        withAc: boolean;
        withMess: boolean;
      }
    >
  >({});
  const [newBedId, setNewBedId] = useState('');

  // Student states (Step 3)
  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [studentMode, setStudentMode] = useState<'new' | 'existing'>('new');
  const [studentId, setStudentId] = useState('');
  const [studentName, setStudentName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [fatherPhone, setFatherPhone] = useState('');
  const [motherName, setMotherName] = useState('');
  const [motherPhone, setMotherPhone] = useState('');
  const [studentPhotoUrl, setStudentPhotoUrl] = useState<string | null>(null);
  const [course, setCourse] = useState('');

  const [withAc, setWithAc] = useState(false);
  const [withMess, setWithMess] = useState(true);
  const [rentAmount, setRentAmount] = useState('180000');
  const [remarks, setRemarks] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMap, setLoadingMap] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  // Post-assignment Payment Step states
  const [assignStep, setAssignStep] = useState<'select' | 'payment' | 'done'>('select');
  const [pendingPayments, setPendingPayments] = useState<
    Array<{ studentId: string; studentName: string; studentCode: string; bedCode: string; totalAmount: number }>
  >([]);
  const [paymentMode, setPaymentMode] = useState<'UPI' | 'CARD' | 'SCANNER' | 'CASH' | 'INSTALLMENT'>('UPI');
  const [paymentRef, setPaymentRef] = useState('');
  const [installmentAmount, setInstallmentAmount] = useState('');
  const [paymentReceipts, setPaymentReceipts] = useState<string[]>([]);

  const filteredBuildings = useMemo(() => {
    const residential = buildings.filter((b) => b.code !== 'MAIN-OFFICE');
    if (buildingGroup === 'BOYS') {
      return residential.filter((b) => b.code.startsWith('BOYS-'));
    }
    if (buildingGroup === 'GIRLS') {
      return residential.filter((b) => b.code.startsWith('GIRLS-'));
    }
    return residential;
  }, [buildings, buildingGroup]);

  const availableBeds = useMemo(() => {
    if (!buildingMap) return [];
    const beds: Array<{
      id: string;
      bedCode: string;
      bedNumber: string;
      roomNumber: string;
      floorNumber: number;
      monthlyRent: number;
    }> = [];

    buildingMap.floors.forEach((floor) => {
      if (selectedFloorNumber !== 'ALL' && String(floor.floorNumber) !== selectedFloorNumber) {
        return;
      }
      floor.rooms.forEach((room) => {
        room.beds.forEach((bed) => {
          if (bed.status === 'AVAILABLE') {
            beds.push({
              id: bed.id,
              bedCode: bed.bedCode,
              bedNumber: bed.bedNumber,
              roomNumber: room.roomNumber,
              floorNumber: floor.floorNumber,
              monthlyRent: room.monthlyRent || 180000,
            });
          }
        });
      });
    });

    return beds;
  }, [buildingMap, selectedFloorNumber]);

  const selectedBuilding = useMemo(
    () => buildings.find((b) => b.id === selectedBuildingId) || null,
    [buildings, selectedBuildingId]
  );

  const selectedBedsInfo = useMemo(() => {
    if (!buildingMap || selectedBedIds.length === 0) return [];
    const result: Array<{
      id: string;
      roomNumber: string;
      bedNumber: string;
      floorNumber: number;
      monthlyRent: number;
    }> = [];
    for (const floor of buildingMap.floors) {
      for (const room of floor.rooms) {
        for (const bed of room.beds) {
          if (selectedBedIds.includes(bed.id)) {
            result.push({
              id: bed.id,
              roomNumber: room.roomNumber,
              bedNumber: bed.bedNumber,
              floorNumber: floor.floorNumber,
              monthlyRent: room.monthlyRent || 180000,
            });
          }
        }
      }
    }
    return result;
  }, [buildingMap, selectedBedIds]);

  const filteredFloors = useMemo(() => {
    if (!buildingMap) return [];
    if (selectedFloorNumber === 'ALL') return buildingMap.floors;
    return buildingMap.floors.filter((f) => String(f.floorNumber) === selectedFloorNumber);
  }, [buildingMap, selectedFloorNumber]);

  const unassignedStudents = useMemo(
    () => students.filter((s) => !s.assignedBedId),
    [students]
  );

  const assignedStudents = useMemo(
    () => students.filter((s) => !!s.assignedBedId),
    [students]
  );

  const fetchStudents = async () => {
    try {
      const res = await api.get<StudentSummary[]>('/allocations/students');
      setStudents(res.data || []);
    } catch (err) {
      console.error('Failed to fetch students:', err);
    }
  };

  useEffect(() => {
    if (initialIntent) {
      setActiveModal(initialIntent.action);
      setBuildingGroup('ALL');
      setSelectedBuildingId(initialIntent.buildingId);
      setSelectedFloorNumber('ALL');
      setSelectedBedIds([]);
      setBedStudents({});
      setAssignStep('select');
      setMessage(null);
    }
  }, [initialIntent]);

  useEffect(() => {
    if (activeModal) {
      fetchStudents();
      setMessage(null);
      if (!initialIntent || activeModal !== initialIntent.action) {
        setSelectedBuildingId('');
        setBuildingMap(null);
      }
      setSelectedBedIds([]);
      setBedStudents({});
      setWithAc(false);
      setWithMess(true);
      setRentAmount('180000');
      setNewBedId('');
      setSelectedFloorNumber('ALL');
      setAssignStep('select');
      setPendingPayments([]);
      setPaymentMode('UPI');
      setPaymentRef('');
      setInstallmentAmount('');
      setPaymentReceipts([]);
    }
  }, [activeModal]);

  useEffect(() => {
    if (selectedBuildingId && !filteredBuildings.some((b) => b.id === selectedBuildingId)) {
      setSelectedBuildingId('');
      setBuildingMap(null);
      setSelectedBedIds([]);
      setBedStudents({});
      setWithAc(false);
      setWithMess(true);
      setRentAmount('180000');
      setNewBedId('');
    }
  }, [filteredBuildings, selectedBuildingId]);

  useEffect(() => {
    if (!activeModal || !selectedBuildingId || activeModal === 'vacate') return;
    let cancelled = false;
    const loadMap = async () => {
      setLoadingMap(true);
      try {
        const res = await api.get<BuildingMap>(`/infrastructure/buildings/${selectedBuildingId}/map`);
        if (!cancelled) {
          setBuildingMap(res.data);
          setSelectedBedIds([]);
          setBedStudents({});
          setNewBedId('');
        }
      } catch (err) {
        console.error('Failed to load building map:', err);
      } finally {
        if (!cancelled) setLoadingMap(false);
      }
    };
    loadMap();
    return () => {
      cancelled = true;
    };
  }, [selectedBuildingId, activeModal]);

  const handleBedChange = (chosenBedId: string, isTransfer = false) => {
    const found = availableBeds.find((b) => b.id === chosenBedId);
    const baseCost = found && found.monthlyRent > 0 ? found.monthlyRent : 180000;

    if (isTransfer) {
      setNewBedId(chosenBedId);
      setRentAmount(String(baseCost));
      return;
    }

    setSelectedBedIds((prev) => {
      if (prev.includes(chosenBedId)) {
        return prev.filter((id) => id !== chosenBedId);
      }
      return [...prev, chosenBedId];
    });

    setBedStudents((prev) => {
      if (prev[chosenBedId]) return prev;
      return {
        ...prev,
        [chosenBedId]: {
          studentId: '',
          studentName: '',
          studentEmail: '',
          studentPhone: '',
          dateOfBirth: '',
          bloodGroup: '',
          fatherName: '',
          fatherPhone: '',
          motherName: '',
          motherPhone: '',
          rentAmount: String(baseCost),
          withAc: false,
          withMess: true,
        },
      };
    });

    const adjustedCost = baseCost - (withMess ? 0 : 30000) + (withAc ? 15000 : 0);
    setRentAmount(String(Math.max(0, adjustedCost)));
  };

  const handleSelectRoomBeds = (roomBedIds: string[], defaultRent: number) => {
    if (roomBedIds.length === 0) return;
    const allSelected = roomBedIds.every((id) => selectedBedIds.includes(id));

    if (allSelected) {
      setSelectedBedIds((prev) => prev.filter((id) => !roomBedIds.includes(id)));
    } else {
      setSelectedBedIds((prev) => Array.from(new Set([...prev, ...roomBedIds])));
      setBedStudents((prev) => {
        const next = { ...prev };
        roomBedIds.forEach((id) => {
          if (!next[id]) {
            next[id] = {
              studentId: '',
              studentName: '',
              studentEmail: '',
              studentPhone: '',
              dateOfBirth: '',
              bloodGroup: '',
              fatherName: '',
              fatherPhone: '',
              motherName: '',
              motherPhone: '',
              rentAmount: String(defaultRent || 180000),
              withAc: false,
              withMess: true,
            };
          }
        });
        return next;
      });
    }
  };

  const toggleSingleAc = () => {
    const nextAc = !withAc;
    setWithAc(nextAc);
    const current = parseInt(rentAmount || '180000', 10);
    setRentAmount(String(nextAc ? current + 15000 : Math.max(0, current - 15000)));
  };

  const toggleSingleMess = () => {
    const nextMess = !withMess;
    setWithMess(nextMess);
    const current = parseInt(rentAmount || '180000', 10);
    setRentAmount(String(nextMess ? current + 30000 : Math.max(0, current - 30000)));
  };

  const toggleBedAc = (targetBedId: string, baseRent: number) => {
    setBedStudents((prev) => {
      const existing = prev[targetBedId] || {
        studentId: '',
        studentName: '',
        studentEmail: '',
        studentPhone: '',
        dateOfBirth: '',
        bloodGroup: '',
        fatherName: '',
        fatherPhone: '',
        motherName: '',
        motherPhone: '',
        rentAmount: String(baseRent || 180000),
        withAc: false,
        withMess: true,
      };
      const nextAc = !existing.withAc;
      const current = parseInt(existing.rentAmount || String(baseRent || 180000), 10);
      return {
        ...prev,
        [targetBedId]: {
          ...existing,
          withAc: nextAc,
          rentAmount: String(nextAc ? current + 15000 : Math.max(0, current - 15000)),
        },
      };
    });
  };

  const toggleBedMess = (targetBedId: string, baseRent: number) => {
    setBedStudents((prev) => {
      const existing = prev[targetBedId] || {
        studentId: '',
        studentName: '',
        studentEmail: '',
        studentPhone: '',
        dateOfBirth: '',
        bloodGroup: '',
        fatherName: '',
        fatherPhone: '',
        motherName: '',
        motherPhone: '',
        rentAmount: String(baseRent || 180000),
        withAc: false,
        withMess: true,
      };
      const nextMess = !(existing.withMess !== false);
      const current = parseInt(existing.rentAmount || String(baseRent || 180000), 10);
      return {
        ...prev,
        [targetBedId]: {
          ...existing,
          withMess: nextMess,
          rentAmount: String(nextMess ? current + 30000 : Math.max(0, current - 30000)),
        },
      };
    });
  };

  const updateBedStudentField = (
    targetBedId: string,
    field:
      | 'studentId'
      | 'studentName'
      | 'studentEmail'
      | 'studentPhone'
      | 'dateOfBirth'
      | 'bloodGroup'
      | 'fatherName'
      | 'fatherPhone'
      | 'motherName'
      | 'motherPhone'
      | 'rentAmount',
    value: string
  ) => {
    setBedStudents((prev) => ({
      ...prev,
      [targetBedId]: {
        ...(prev[targetBedId] || {
          studentId: '',
          studentName: '',
          studentEmail: '',
          studentPhone: '',
          dateOfBirth: '',
          bloodGroup: '',
          fatherName: '',
          fatherPhone: '',
          motherName: '',
          motherPhone: '',
          rentAmount: rentAmount || '180000',
          withAc: false,
          withMess: true,
        }),
        [field]: value,
      },
    }));
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedBedIds.length === 0) {
      setMessage({ text: 'Please select a building and at least one available bed.', isError: true });
      return;
    }
    setLoading(true);
    setMessage(null);
    try {
      const assignedCodes: string[] = [];
      const createdAssignments: Array<{
        studentId: string;
        studentName: string;
        studentCode: string;
        bedCode: string;
        totalAmount: number;
      }> = [];

      if (selectedBedIds.length === 1) {
        const singleBedId = selectedBedIds[0];
        const optionNote = `${withMess ? 'With Mess' : 'Without Mess'}, ${withAc ? 'With AC' : 'Non-AC'}`;
        const payload =
          studentMode === 'new'
            ? {
                bedId: singleBedId,
                studentId: null,
                monthlyRentAmount: parseFloat(rentAmount),
                remarks: remarks || optionNote,
                studentName,
                studentEmail,
                studentPhone,
                dateOfBirth: dateOfBirth || null,
                bloodGroup,
                fatherName,
                fatherPhone,
                motherName,
                motherPhone,
                photoUrl: studentPhotoUrl,
                course: course || null,
              }
            : {
                bedId: singleBedId,
                studentId,
                monthlyRentAmount: parseFloat(rentAmount),
                remarks: remarks || optionNote,
              };

        const res = await api.post('/allocations/assign', payload);
        if (res.data?.studentCode) assignedCodes.push(res.data.studentCode);
        createdAssignments.push({
          studentId: res.data.studentId,
          studentName: res.data.studentName || studentName || 'Student',
          studentCode: res.data.studentCode || '',
          bedCode: res.data.bedCode || '',
          totalAmount: Number(res.data.monthlyRentAmount || rentAmount || 180000),
        });
      } else {
        for (const targetBedId of selectedBedIds) {
          const entry = bedStudents[targetBedId] || {
            studentId: '',
            studentName: '',
            studentEmail: '',
            studentPhone: '',
            dateOfBirth: '',
            bloodGroup: '',
            fatherName: '',
            fatherPhone: '',
            motherName: '',
            motherPhone: '',
            rentAmount: rentAmount || '180000',
            withAc: false,
            withMess: true,
          };
          const optionNote = `${entry.withMess !== false ? 'With Mess' : 'Without Mess'}, ${entry.withAc ? 'With AC' : 'Non-AC'}`;
          const payload =
            studentMode === 'new'
              ? {
                  bedId: targetBedId,
                  studentId: null,
                  monthlyRentAmount: parseFloat(entry.rentAmount || rentAmount || '180000'),
                  remarks: remarks || optionNote,
                  studentName: entry.studentName,
                  studentEmail: entry.studentEmail,
                  studentPhone: entry.studentPhone,
                  dateOfBirth: entry.dateOfBirth || null,
                  bloodGroup: entry.bloodGroup,
                  fatherName: entry.fatherName,
                  fatherPhone: entry.fatherPhone,
                  motherName: entry.motherName,
                  motherPhone: entry.motherPhone,
                  course: course || null,
                }
              : {
                  bedId: targetBedId,
                  studentId: entry.studentId,
                  monthlyRentAmount: parseFloat(entry.rentAmount || rentAmount || '180000'),
                  remarks: remarks || optionNote,
                };

          const res = await api.post('/allocations/assign', payload);
          if (res.data?.studentCode) assignedCodes.push(res.data.studentCode);
          createdAssignments.push({
            studentId: res.data.studentId,
            studentName: res.data.studentName || entry.studentName || 'Student',
            studentCode: res.data.studentCode || '',
            bedCode: res.data.bedCode || '',
            totalAmount: Number(res.data.monthlyRentAmount || entry.rentAmount || 180000),
          });
        }
      }

      const totalPayable = createdAssignments.reduce((sum, item) => sum + item.totalAmount, 0);
      setPendingPayments(createdAssignments);
      setInstallmentAmount(String(Math.round(totalPayable / 2)));
      setAssignStep('payment');
      setMessage({
        text:
          assignedCodes.length > 0
            ? `${selectedBedIds.length} bed(s) assigned! Student ID(s): ${assignedCodes.join(', ')}. Proceed with payment below.`
            : `${selectedBedIds.length} bed(s) assigned! Proceed with payment below.`,
      });
      setStudentName('');
      setStudentEmail('');
      setStudentPhone('');
      setDateOfBirth('');
      setBloodGroup('');
      setFatherName('');
      setFatherPhone('');
      setMotherName('');
      setMotherPhone('');
      setStudentPhotoUrl(null);
      setCourse('');
      setStudentId('');
      setSelectedBedIds([]);
      setBedStudents({});
      onRefreshData();
      fetchStudents();
    } catch (err: any) {
      setMessage({
        text: err.response?.data?.message || 'Assignment failed. Please verify inputs.',
        isError: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCompletePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pendingPayments.length === 0) return;

    const totalPayable = pendingPayments.reduce((sum, item) => sum + item.totalAmount, 0);
    let remainingToPay =
      paymentMode === 'INSTALLMENT'
        ? Math.min(totalPayable, Math.max(1, parseFloat(installmentAmount || '0')))
        : totalPayable;

    if (paymentMode === 'INSTALLMENT' && (!installmentAmount || remainingToPay <= 0)) {
      setMessage({ text: 'Please enter a valid installment amount.', isError: true });
      return;
    }

    setLoading(true);
    setMessage(null);
    const receipts: string[] = [];

    try {
      for (const item of pendingPayments) {
        if (remainingToPay <= 0) break;
        const invRes = await api.get<Array<{ id: string; balanceDue: number; totalAmount: number; status: string }>>(
          `/billing/student/${item.studentId}/invoices`
        );
        const pendingInv = (invRes.data || []).find((inv) => inv.status !== 'PAID') || invRes.data?.[0];
        if (!pendingInv) continue;

        const payAmount =
          paymentMode === 'INSTALLMENT'
            ? Math.min(remainingToPay, pendingInv.balanceDue || item.totalAmount)
            : pendingInv.balanceDue || item.totalAmount;

        if (payAmount <= 0) continue;

        const payRes = await api.post<{ receiptNumber: string }>('/billing/payments', {
          rentInvoiceId: pendingInv.id,
          amount: payAmount,
          paymentMode,
          transactionReference:
            paymentRef.trim() || `${paymentMode}-${Date.now().toString().slice(-6)}`,
        });

        if (payRes.data?.receiptNumber) {
          receipts.push(payRes.data.receiptNumber);
        }
        remainingToPay -= payAmount;
      }

      setPaymentReceipts(receipts);
      setAssignStep('done');
      setMessage({
        text:
          receipts.length > 0
            ? `Payment recorded via ${paymentMode}! Receipt(s): ${receipts.join(', ')}`
            : `Payment recorded via ${paymentMode}!`,
      });
      onRefreshData();
    } catch (err: any) {
      setMessage({
        text: err.response?.data?.message || 'Payment failed. Please verify payment details.',
        isError: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      await api.post('/allocations/transfer', {
        studentId,
        newBedId,
        remarks: remarks || 'Room transfer',
      });
      setMessage({ text: 'Student transferred successfully!' });
      onRefreshData();
      setTimeout(() => setActiveModal(null), 1500);
    } catch (err: any) {
      setMessage({
        text: err.response?.data?.message || 'Transfer failed.',
        isError: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleVacate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      await api.post('/allocations/vacate', {
        studentId,
        remarks: remarks || 'Student checked out',
      });
      setMessage({ text: 'Bed vacated successfully!' });
      onRefreshData();
      setTimeout(() => setActiveModal(null), 1500);
    } catch (err: any) {
      setMessage({
        text: err.response?.data?.message || 'Vacate failed.',
        isError: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const renderBuildingAndBedSelector = (isTransfer = false) => {
    const currentBedVal = isTransfer ? newBedId : selectedBedIds[0] || '';
    return (
      <>
        {/* Step 1: Choose Building */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Building2 size={15} color="#60a5fa" /> Step 1: Choose Building (10 Boys & 10 Girls)
            </label>
            <div style={{ display: 'flex', gap: '4px' }}>
              {(['BOYS', 'GIRLS', 'ALL'] as const).map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setBuildingGroup(grp)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '6px',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: '1px solid var(--border-color)',
                    background: buildingGroup === grp ? '#1d4ed8' : '#f3f4f6',
                    color: buildingGroup === grp ? '#ffffff' : '#374151',
                  }}
                >
                  {grp === 'BOYS' ? 'Boys (10)' : grp === 'GIRLS' ? 'Girls (10)' : 'All (20)'}
                </button>
              ))}
            </div>
          </div>

          <select
            required
            value={selectedBuildingId}
            onChange={(e) => {
              setSelectedBuildingId(e.target.value);
              setSelectedFloorNumber('ALL');
              setSelectedBedIds([]);
              setNewBedId('');
            }}
            style={inputStyle}
          >
            <option value="">
              {filteredBuildings.length === 0 ? 'No buildings available' : '-- Select a Building --'}
            </option>
            {filteredBuildings.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.code}) — {b.availableBeds} beds available
              </option>
            ))}
          </select>
        </div>

        {/* Step 2: Choose Floor & Available Bed (shown only after building is selected) */}
        {!selectedBuildingId ? (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: '10px',
              background: '#eff6ff',
              border: '1px solid #bfdbfe',
              color: '#1d4ed8',
              fontSize: '0.82rem',
              fontWeight: 500,
            }}
          >
            Select a building above to view its floors and assign an available bed.
          </div>
        ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Floor</label>
            <select
              value={selectedFloorNumber}
              onChange={(e) => setSelectedFloorNumber(e.target.value)}
              style={inputStyle}
            >
              <option value="ALL">All Floors</option>
              {buildingMap?.floors.map((f) => (
                <option key={f.floorId} value={String(f.floorNumber)}>
                  {f.floorName}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <BedDouble size={15} color="#34d399" /> Step 2: Select Available Bed
            </label>
            <select
              required
              value={currentBedVal}
              onChange={(e) => handleBedChange(e.target.value, isTransfer)}
              disabled={loadingMap}
              style={inputStyle}
            >
              <option value="">
                {loadingMap
                  ? 'Loading beds...'
                  : availableBeds.length === 0
                  ? 'No available beds on this floor'
                  : `Select from ${availableBeds.length} available beds`}
              </option>
              {availableBeds.map((b) => (
                <option key={b.id} value={b.id}>
                  Room {b.roomNumber} — {b.bedNumber} ({b.bedCode}) • ₹{b.monthlyRent}/mo
                </option>
              ))}
            </select>
          </div>
        </div>
        )}
      </>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Bed Allocation Engine</h2>
        <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
          Manage student bed assignments across 10 Boys & 10 Girls buildings with automatic GV student IDs
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
        <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ padding: '10px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.15)', color: '#34d399' }}>
              <UserCheck size={24} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Assign Bed</h3>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Pick building, choose bed & generate GV student ID
              </span>
            </div>
          </div>
          <button onClick={() => setActiveModal('assign')} className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
            Assign Student Bed
          </button>
        </div>

        <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ padding: '10px', borderRadius: '10px', background: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa' }}>
              <ArrowRightLeft size={24} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Transfer Room</h3>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Move resident to a new bed</span>
            </div>
          </div>
          <button onClick={() => setActiveModal('transfer')} className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center' }}>
            Transfer Student Bed
          </button>
        </div>

        <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ padding: '10px', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.15)', color: '#f87171' }}>
              <LogOut size={24} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Vacate Bed</h3>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Check out resident & free bed</span>
            </div>
          </div>
          <button onClick={() => setActiveModal('vacate')} className="btn btn-danger" style={{ width: '100%', justifyContent: 'center' }}>
            Vacate & Check Out
          </button>
        </div>
      </div>

      {activeModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '16px' }}>
          <div
            style={{
              background: '#ffffff',
              borderRadius: '18px',
              width: activeModal === 'assign' ? '880px' : '540px',
              maxWidth: '100%',
              maxHeight: '92vh',
              overflowY: 'auto',
              padding: activeModal === 'assign' ? '26px 28px' : '28px',
              display: 'flex',
              flexDirection: 'column',
              gap: '18px',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)',
              color: '#111827',
            }}
          >
            {/* Modal Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                {activeModal === 'assign' && (
                  <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <BedDouble size={20} />
                  </div>
                )}
                <div>
                  <h3 style={{ fontSize: '1.18rem', fontWeight: 700, color: '#111827', lineHeight: 1.2 }}>
                    {activeModal === 'assign' && 'Assign Student to Bed'}
                    {activeModal === 'transfer' && 'Transfer Student Bed'}
                    {activeModal === 'vacate' && 'Vacate Student Bed'}
                  </h3>
                  {activeModal === 'assign' && (
                    <p style={{ fontSize: '0.8rem', color: '#6b7280', marginTop: '2px' }}>
                      Select a building and choose an available bed
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                style={{ background: '#f3f4f6', border: 'none', borderRadius: '8px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#4b5563' }}
              >
                <X size={17} />
              </button>
            </div>

            {message && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: message.isError ? '#fef2f2' : '#ecfdf5',
                  border: `1px solid ${message.isError ? '#fecaca' : '#a7f3d0'}`,
                  color: message.isError ? '#b91c1c' : '#047857',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                }}
              >
                {message.text}
              </div>
            )}

            {activeModal === 'assign' && assignStep === 'select' && (
              <form onSubmit={handleAssign} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {/* 4-Step Progress Stepper */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0', padding: '4px 12px' }}>
                  {[
                    { num: 1, label: 'Select Building', active: true, done: !!selectedBuildingId },
                    { num: 2, label: 'Choose Bed', active: !!selectedBuildingId, done: selectedBedIds.length > 0 },
                    { num: 3, label: 'Assign Student', active: selectedBedIds.length > 0, done: false },
                    { num: 4, label: 'Payment', active: false, done: false },
                  ].map((step, i) => (
                    <React.Fragment key={step.num}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', minWidth: '88px' }}>
                        <div
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '50%',
                            background: step.active ? '#1d4ed8' : '#ffffff',
                            border: `1.5px solid ${step.active ? '#1d4ed8' : '#cbd5e1'}`,
                            color: step.active ? '#ffffff' : '#64748b',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                          }}
                        >
                          {step.done ? <Check size={14} strokeWidth={2.5} /> : step.num}
                        </div>
                        <span style={{ fontSize: '0.74rem', fontWeight: step.active ? 600 : 500, color: step.active ? '#1d4ed8' : '#64748b' }}>
                          {step.label}
                        </span>
                      </div>
                      {i < 3 && (
                        <div
                          style={{
                            flex: 1,
                            height: '1.5px',
                            background: step.done ? '#1d4ed8' : '#e2e8f0',
                            marginBottom: '22px',
                            maxWidth: '90px',
                          }}
                        />
                      )}
                    </React.Fragment>
                  ))}
                </div>

                {/* 2-Column Panel: 1. Select Building | 2. Choose Bed */}
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 1fr) minmax(360px, 1.5fr)', gap: '16px', alignItems: 'stretch' }}>
                  {/* Left Panel: 1. Select Building */}
                  <div style={{ border: '1px solid #e5e7eb', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', background: '#ffffff' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{ fontSize: '0.9rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '7px', color: '#111827' }}>
                        <Building2 size={17} color="#1d4ed8" /> 1. Select Building
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: '4px' }}>
                      {(['BOYS', 'GIRLS', 'ALL'] as const).map((grp) => (
                        <button
                          key={grp}
                          type="button"
                          onClick={() => setBuildingGroup(grp)}
                          style={{
                            flex: 1,
                            padding: '5px 8px',
                            borderRadius: '6px',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            border: '1px solid #e5e7eb',
                            background: buildingGroup === grp ? '#1d4ed8' : '#f3f4f6',
                            color: buildingGroup === grp ? '#ffffff' : '#374151',
                          }}
                        >
                          {grp === 'BOYS' ? 'Boys' : grp === 'GIRLS' ? 'Girls' : 'All'}
                        </button>
                      ))}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#374151' }}>Building Name *</label>
                      <select
                        required
                        value={selectedBuildingId}
                        onChange={(e) => {
                          setSelectedBuildingId(e.target.value);
                          setSelectedFloorNumber('ALL');
                          setSelectedBedIds([]);
                          setBedStudents({});
                        }}
                        style={inputStyle}
                      >
                        <option value="">
                          {filteredBuildings.length === 0 ? 'No buildings available' : '-- Select a Building --'}
                        </option>
                        {filteredBuildings.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} ({b.code}) — {b.availableBeds} free
                          </option>
                        ))}
                      </select>
                    </div>

                    {selectedBuilding ? (
                      <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', color: '#334155', marginTop: 'auto' }}>
                        <Info size={15} color="#1d4ed8" style={{ flexShrink: 0 }} />
                        <span>
                          Total Rooms: <strong>{selectedBuilding.totalRooms}</strong> &nbsp;|&nbsp; Total Beds: <strong>{selectedBuilding.totalBeds}</strong>
                        </span>
                      </div>
                    ) : (
                      <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#eff6ff', border: '1px solid #bfdbfe', fontSize: '0.76rem', color: '#1d4ed8', marginTop: 'auto' }}>
                        Choose a building to load its rooms and available beds.
                      </div>
                    )}
                  </div>

                  {/* Right Panel: 2. Choose Bed */}
                  <div style={{ border: '1px solid #e5e7eb', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', background: '#ffffff' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ fontSize: '0.9rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '7px', color: '#111827' }}>
                        <BedDouble size={17} color="#1d4ed8" /> 2. Choose Bed
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.72rem', color: '#4b5563' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10b981' }} /> Available
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#ef4444' }} /> Occupied
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#9ca3af' }} /> Maintenance
                        </span>
                      </div>
                    </div>

                    {!selectedBuildingId ? (
                      <div style={{ flex: 1, minHeight: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '20px', borderRadius: '10px', background: '#f8fafc', border: '1px dashed #cbd5e1', color: '#64748b', fontSize: '0.84rem' }}>
                        First select a building on the left to view rooms and available beds.
                      </div>
                    ) : loadingMap ? (
                      <div style={{ flex: 1, minHeight: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '0.85rem' }}>
                        Loading rooms & beds...
                      </div>
                    ) : (
                      <>
                        {buildingMap && buildingMap.floors.length > 1 && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#6b7280' }}>Floor:</span>
                            <select
                              value={selectedFloorNumber}
                              onChange={(e) => setSelectedFloorNumber(e.target.value)}
                              style={{ ...inputStyle, padding: '5px 10px', fontSize: '0.78rem', width: 'auto' }}
                            >
                              <option value="ALL">All Floors</option>
                              {buildingMap.floors.map((f) => (
                                <option key={f.floorId} value={String(f.floorNumber)}>
                                  {f.floorName}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))', gap: '10px', maxHeight: '210px', overflowY: 'auto', paddingRight: '4px' }}>
                          {filteredFloors.flatMap((floor) =>
                            floor.rooms.map((room) => {
                              const roomAvailableIds = room.beds
                                .filter((b) => b.status === 'AVAILABLE')
                                .map((b) => b.id);
                              const allRoomSelected =
                                roomAvailableIds.length > 1 &&
                                roomAvailableIds.every((id) => selectedBedIds.includes(id));

                              return (
                                <div
                                  key={room.roomId}
                                  style={{
                                    padding: '10px',
                                    borderRadius: '10px',
                                    border: allRoomSelected ? '1.5px solid #1d4ed8' : '1px solid #e5e7eb',
                                    background: '#ffffff',
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', gap: '4px' }}>
                                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#111827' }}>
                                      Room {room.roomNumber}
                                    </span>
                                    {roomAvailableIds.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => handleSelectRoomBeds(roomAvailableIds, room.monthlyRent || 180000)}
                                        style={{
                                          padding: '2px 6px',
                                          borderRadius: '5px',
                                          border: '1px solid #bfdbfe',
                                          background: allRoomSelected ? '#1d4ed8' : '#eff6ff',
                                          color: allRoomSelected ? '#ffffff' : '#1d4ed8',
                                          fontSize: '0.64rem',
                                          fontWeight: 600,
                                          cursor: 'pointer',
                                        }}
                                      >
                                        {allRoomSelected ? 'Clear' : 'Both'}
                                      </button>
                                    )}
                                  </div>
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                                    {room.beds.map((bed) => {
                                      const isAvailable = bed.status === 'AVAILABLE';
                                      const isOccupied = bed.status === 'OCCUPIED';
                                      const isSelected = selectedBedIds.includes(bed.id);

                                      let bg = '#f1f5f9';
                                      let fg = '#64748b';
                                      let border = '1px solid transparent';

                                      if (isAvailable) {
                                        bg = '#dcfce7';
                                        fg = '#15803d';
                                      } else if (isOccupied) {
                                        bg = '#fee2e2';
                                        fg = '#b91c1c';
                                      }

                                      if (isSelected) {
                                        bg = '#bbf7d0';
                                        fg = '#14532d';
                                        border = '2px solid #1d4ed8';
                                      }

                                      return (
                                        <button
                                          key={bed.id}
                                          type="button"
                                          disabled={!isAvailable}
                                          onClick={() => handleBedChange(bed.id, false)}
                                          title={`Room ${room.roomNumber} - ${bed.bedNumber} (${bed.status})`}
                                          style={{
                                            minWidth: '30px',
                                            height: '28px',
                                            padding: '0 6px',
                                            borderRadius: '6px',
                                            border,
                                            background: bg,
                                            color: fg,
                                            fontWeight: 700,
                                            fontSize: '0.72rem',
                                            cursor: isAvailable ? 'pointer' : 'not-allowed',
                                            opacity: isAvailable ? 1 : 0.75,
                                          }}
                                        >
                                          {bed.bedNumber}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>

                        {selectedBedsInfo.length > 0 && (
                          <div style={{ padding: '9px 12px', borderRadius: '8px', background: '#eff6ff', border: '1px solid #bfdbfe', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: '#1d4ed8', fontWeight: 600 }}>
                            <Check size={15} style={{ flexShrink: 0 }} />
                            <span>
                              Selected {selectedBedsInfo.length > 1 ? `Beds (${selectedBedsInfo.length})` : 'Bed'}:{' '}
                              {selectedBedsInfo.map((b) => `Room ${b.roomNumber} - ${b.bedNumber}`).join(', ')}
                            </span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Step 3: Student Details */}
                {selectedBuildingId && (
                <div style={{ border: '1px solid #e5e7eb', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', background: '#ffffff' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <label style={{ fontSize: '0.9rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '7px', color: '#111827' }}>
                      <User size={17} color="#1d4ed8" /> 3. Student Details
                    </label>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => setStudentMode('new')}
                        style={{
                          padding: '5px 11px',
                          borderRadius: '6px',
                          fontSize: '0.74rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: '1px solid #e5e7eb',
                          background: studentMode === 'new' ? '#1d4ed8' : '#f3f4f6',
                          color: studentMode === 'new' ? '#ffffff' : '#374151',
                        }}
                      >
                        New Student (Auto GV ID)
                      </button>
                      <button
                        type="button"
                        onClick={() => setStudentMode('existing')}
                        style={{
                          padding: '5px 11px',
                          borderRadius: '6px',
                          fontSize: '0.74rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: '1px solid #e5e7eb',
                          background: studentMode === 'existing' ? '#1d4ed8' : '#f3f4f6',
                          color: studentMode === 'existing' ? '#ffffff' : '#374151',
                        }}
                      >
                        Existing ({unassignedStudents.length})
                      </button>
                    </div>
                  </div>

                  {selectedBedsInfo.length > 1 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '300px', overflowY: 'auto', paddingRight: '4px' }}>
                      {selectedBedsInfo.map((b) => {
                        const entry = bedStudents[b.id] || {
                          studentId: '',
                          studentName: '',
                          studentEmail: '',
                          studentPhone: '',
                          dateOfBirth: '',
                          bloodGroup: '',
                          fatherName: '',
                          fatherPhone: '',
                          motherName: '',
                          motherPhone: '',
                          rentAmount: String(b.monthlyRent || 180000),
                          withAc: false,
                          withMess: true,
                        };
                        return (
                          <div
                            key={b.id}
                            style={{
                              padding: '12px 14px',
                              borderRadius: '10px',
                              background: '#f8fafc',
                              border: '1px solid #e2e8f0',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '10px',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#1d4ed8' }}>
                                Room {b.roomNumber} • {b.bedNumber}
                              </span>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  onClick={() => toggleBedMess(b.id, b.monthlyRent || 180000)}
                                  style={{
                                    padding: '4px 9px',
                                    borderRadius: '6px',
                                    border: `1px solid ${entry.withMess !== false ? '#10b981' : '#d1d5db'}`,
                                    background: entry.withMess !== false ? '#ecfdf5' : '#ffffff',
                                    color: entry.withMess !== false ? '#047857' : '#4b5563',
                                    fontSize: '0.72rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                  }}
                                >
                                  {entry.withMess !== false ? '✓ Mess (₹30k)' : 'No Mess (-₹30k)'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleBedAc(b.id, b.monthlyRent || 180000)}
                                  style={{
                                    padding: '4px 9px',
                                    borderRadius: '6px',
                                    border: `1px solid ${entry.withAc ? '#1d4ed8' : '#d1d5db'}`,
                                    background: entry.withAc ? '#eff6ff' : '#ffffff',
                                    color: entry.withAc ? '#1d4ed8' : '#4b5563',
                                    fontSize: '0.72rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                  }}
                                >
                                  {entry.withAc ? '✓ AC (+₹15k)' : '+ AC (+₹15k)'}
                                </button>
                                <input
                                  type="number"
                                  required
                                  value={entry.rentAmount}
                                  onChange={(e) => updateBedStudentField(b.id, 'rentAmount', e.target.value)}
                                  style={{ ...inputStyle, width: '105px', padding: '4px 8px', fontSize: '0.78rem', fontWeight: 700 }}
                                />
                              </div>
                            </div>

                            {studentMode === 'new' ? (
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px' }}>
                                <input
                                  required
                                  value={entry.studentName}
                                  onChange={(e) => updateBedStudentField(b.id, 'studentName', e.target.value)}
                                  placeholder="Student Full Name *"
                                  style={{ ...inputStyle, padding: '7px 10px', fontSize: '0.8rem' }}
                                />
                                <input
                                  type="date"
                                  required
                                  title="Date of Birth *"
                                  value={entry.dateOfBirth}
                                  onChange={(e) => updateBedStudentField(b.id, 'dateOfBirth', e.target.value)}
                                  style={{ ...inputStyle, padding: '7px 10px', fontSize: '0.8rem' }}
                                />
                                <input
                                  required
                                  value={entry.studentPhone}
                                  onChange={(e) => updateBedStudentField(b.id, 'studentPhone', e.target.value)}
                                  placeholder="Student Contact *"
                                  style={{ ...inputStyle, padding: '7px 10px', fontSize: '0.8rem' }}
                                />
                                <input
                                  type="email"
                                  required
                                  value={entry.studentEmail}
                                  onChange={(e) => updateBedStudentField(b.id, 'studentEmail', e.target.value)}
                                  placeholder="Student Email *"
                                  style={{ ...inputStyle, padding: '7px 10px', fontSize: '0.8rem' }}
                                />
                                <select
                                  required
                                  value={entry.bloodGroup}
                                  onChange={(e) => updateBedStudentField(b.id, 'bloodGroup', e.target.value)}
                                  style={{ ...inputStyle, padding: '7px 10px', fontSize: '0.8rem' }}
                                >
                                  <option value="">Blood Group *</option>
                                  {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                                    <option key={bg} value={bg}>{bg}</option>
                                  ))}
                                </select>
                                <input
                                  required
                                  value={entry.fatherName}
                                  onChange={(e) => updateBedStudentField(b.id, 'fatherName', e.target.value)}
                                  placeholder="Father's Name *"
                                  style={{ ...inputStyle, padding: '7px 10px', fontSize: '0.8rem' }}
                                />
                                <input
                                  required
                                  value={entry.fatherPhone}
                                  onChange={(e) => updateBedStudentField(b.id, 'fatherPhone', e.target.value)}
                                  placeholder="Father's Contact *"
                                  style={{ ...inputStyle, padding: '7px 10px', fontSize: '0.8rem' }}
                                />
                                <input
                                  required
                                  value={entry.motherName}
                                  onChange={(e) => updateBedStudentField(b.id, 'motherName', e.target.value)}
                                  placeholder="Mother's Name *"
                                  style={{ ...inputStyle, padding: '7px 10px', fontSize: '0.8rem' }}
                                />
                                <input
                                  required
                                  value={entry.motherPhone}
                                  onChange={(e) => updateBedStudentField(b.id, 'motherPhone', e.target.value)}
                                  placeholder="Mother's Contact *"
                                  style={{ ...inputStyle, padding: '7px 10px', fontSize: '0.8rem' }}
                                />
                              </div>
                            ) : (
                              <select
                                required
                                value={entry.studentId}
                                onChange={(e) => updateBedStudentField(b.id, 'studentId', e.target.value)}
                                style={{ ...inputStyle, padding: '7px 10px', fontSize: '0.8rem' }}
                              >
                                <option value="">
                                  {unassignedStudents.length === 0 ? 'No unassigned students' : 'Select student...'}
                                </option>
                                {unassignedStudents.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.studentCode} — {s.fullName}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : studentMode === 'new' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: '10px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#374151' }}>Student Full Name *</label>
                          <input
                            required
                            value={studentName}
                            onChange={(e) => setStudentName(e.target.value)}
                            placeholder="e.g. Aarav Sharma"
                            style={inputStyle}
                          />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#374151' }}>Date of Birth *</label>
                          <input
                            type="date"
                            required
                            value={dateOfBirth}
                            onChange={(e) => setDateOfBirth(e.target.value)}
                            style={inputStyle}
                          />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#374151' }}>Student Contact *</label>
                          <input
                            required
                            value={studentPhone}
                            onChange={(e) => setStudentPhone(e.target.value)}
                            placeholder="+91 9876543210"
                            style={inputStyle}
                          />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#374151' }}>Email *</label>
                          <input
                            type="email"
                            required
                            value={studentEmail}
                            onChange={(e) => setStudentEmail(e.target.value)}
                            placeholder="student@email.com"
                            style={inputStyle}
                          />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#374151' }}>Blood Group *</label>
                          <select
                            required
                            value={bloodGroup}
                            onChange={(e) => setBloodGroup(e.target.value)}
                            style={inputStyle}
                          >
                            <option value="">Select Blood Group</option>
                            {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                              <option key={bg} value={bg}>{bg}</option>
                            ))}
                          </select>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#374151' }}>Per Bed Cost (₹)</label>
                          <input
                            type="number"
                            required
                            value={rentAmount}
                            onChange={(e) => setRentAmount(e.target.value)}
                            style={inputStyle}
                          />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#374151' }}>Student Photograph</label>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <label
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                padding: '8px 11px',
                                borderRadius: '8px',
                                border: '1px solid #d1d5db',
                                background: '#f9fafb',
                                color: '#374151',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              <Upload size={13} /> {studentPhotoUrl ? 'Change' : 'Upload'}
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  const reader = new FileReader();
                                  reader.onload = () => {
                                    if (typeof reader.result === 'string') setStudentPhotoUrl(reader.result);
                                  };
                                  reader.readAsDataURL(file);
                                }}
                                style={{ display: 'none' }}
                              />
                            </label>
                            {studentPhotoUrl && (
                              <img
                                src={studentPhotoUrl}
                                alt="Student preview"
                                style={{ width: '36px', height: '36px', borderRadius: '6px', objectFit: 'cover', border: '1px solid #d1d5db' }}
                              />
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Parents Details: Both Father and Mother with Contact Details */}
                      <div style={{ padding: '12px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1e3a8a' }}>
                          Parents Details (Required)
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <label style={{ fontSize: '0.74rem', fontWeight: 600, color: '#374151' }}>Father&apos;s Name *</label>
                            <input
                              required
                              value={fatherName}
                              onChange={(e) => setFatherName(e.target.value)}
                              placeholder="Father's full name"
                              style={inputStyle}
                            />
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <label style={{ fontSize: '0.74rem', fontWeight: 600, color: '#374151' }}>Father&apos;s Contact *</label>
                            <input
                              required
                              value={fatherPhone}
                              onChange={(e) => setFatherPhone(e.target.value)}
                              placeholder="+91 9876543210"
                              style={inputStyle}
                            />
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <label style={{ fontSize: '0.74rem', fontWeight: 600, color: '#374151' }}>Mother&apos;s Name *</label>
                            <input
                              required
                              value={motherName}
                              onChange={(e) => setMotherName(e.target.value)}
                              placeholder="Mother's full name"
                              style={inputStyle}
                            />
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <label style={{ fontSize: '0.74rem', fontWeight: 600, color: '#374151' }}>Mother&apos;s Contact *</label>
                            <input
                              required
                              value={motherPhone}
                              onChange={(e) => setMotherPhone(e.target.value)}
                              placeholder="+91 9876543210"
                              style={inputStyle}
                            />
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', padding: '8px 12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <span style={{ fontSize: '0.76rem', color: '#475569' }}>
                          Base: <strong>₹1,80,000/bed</strong> (incl. <strong>₹30,000</strong> Mess) • Optional AC: <strong>+₹15,000/bed</strong>
                        </span>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={toggleSingleMess}
                            style={{
                              padding: '5px 12px',
                              borderRadius: '7px',
                              border: `1px solid ${withMess ? '#10b981' : '#d1d5db'}`,
                              background: withMess ? '#ecfdf5' : '#ffffff',
                              color: withMess ? '#047857' : '#374151',
                              fontSize: '0.76rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            {withMess ? '✓ With Mess (₹30,000)' : 'Without Mess (-₹30,000)'}
                          </button>
                          <button
                            type="button"
                            onClick={toggleSingleAc}
                            style={{
                              padding: '5px 12px',
                              borderRadius: '7px',
                              border: `1px solid ${withAc ? '#1d4ed8' : '#d1d5db'}`,
                              background: withAc ? '#eff6ff' : '#ffffff',
                              color: withAc ? '#1d4ed8' : '#374151',
                              fontSize: '0.76rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            {withAc ? '✓ With AC (+₹15,000)' : '+ Add AC (+₹15,000)'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#374151' }}>Select Student *</label>
                          <select
                            required
                            value={studentId}
                            onChange={(e) => setStudentId(e.target.value)}
                            style={inputStyle}
                          >
                            <option value="">
                              {unassignedStudents.length === 0 ? 'No unassigned students' : 'Search student...'}
                            </option>
                            {unassignedStudents.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.studentCode} — {s.fullName}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#374151' }}>Per Bed Cost (₹)</label>
                          <input
                            type="number"
                            required
                            value={rentAmount}
                            onChange={(e) => setRentAmount(e.target.value)}
                            style={inputStyle}
                          />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#374151' }}>Student Photograph</label>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <label
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                padding: '8px 11px',
                                borderRadius: '8px',
                                border: '1px solid #d1d5db',
                                background: '#f9fafb',
                                color: '#374151',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              <Upload size={13} /> {studentPhotoUrl ? 'Change' : 'Upload'}
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  const reader = new FileReader();
                                  reader.onload = () => {
                                    if (typeof reader.result === 'string') setStudentPhotoUrl(reader.result);
                                  };
                                  reader.readAsDataURL(file);
                                }}
                                style={{ display: 'none' }}
                              />
                            </label>
                            {studentPhotoUrl && (
                              <img
                                src={studentPhotoUrl}
                                alt="Student preview"
                                style={{ width: '36px', height: '36px', borderRadius: '6px', objectFit: 'cover', border: '1px solid #d1d5db' }}
                              />
                            )}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', padding: '8px 12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <span style={{ fontSize: '0.76rem', color: '#475569' }}>
                          Base: <strong>₹1,80,000/bed</strong> (incl. <strong>₹30,000</strong> Mess) • Optional AC: <strong>+₹15,000/bed</strong>
                        </span>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={toggleSingleMess}
                            style={{
                              padding: '5px 12px',
                              borderRadius: '7px',
                              border: `1px solid ${withMess ? '#10b981' : '#d1d5db'}`,
                              background: withMess ? '#ecfdf5' : '#ffffff',
                              color: withMess ? '#047857' : '#374151',
                              fontSize: '0.76rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            {withMess ? '✓ With Mess (₹30,000)' : 'Without Mess (-₹30,000)'}
                          </button>
                          <button
                            type="button"
                            onClick={toggleSingleAc}
                            style={{
                              padding: '5px 12px',
                              borderRadius: '7px',
                              border: `1px solid ${withAc ? '#1d4ed8' : '#d1d5db'}`,
                              background: withAc ? '#eff6ff' : '#ffffff',
                              color: withAc ? '#1d4ed8' : '#374151',
                              fontSize: '0.76rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            {withAc ? '✓ With AC (+₹15,000)' : '+ Add AC (+₹15,000)'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                )}

                {/* Modal Footer */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '4px' }}>
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '10px 18px',
                      borderRadius: '10px',
                      border: '1px solid #d1d5db',
                      background: '#ffffff',
                      color: '#374151',
                      fontWeight: 600,
                      fontSize: '0.875rem',
                      cursor: 'pointer',
                    }}
                  >
                    <X size={15} /> Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={loading || !selectedBuildingId || selectedBedIds.length === 0}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 22px',
                      borderRadius: '10px',
                      border: 'none',
                      background: '#1d4ed8',
                      color: '#ffffff',
                      fontWeight: 600,
                      fontSize: '0.875rem',
                      cursor: loading || !selectedBuildingId || selectedBedIds.length === 0 ? 'not-allowed' : 'pointer',
                      opacity: loading || !selectedBuildingId || selectedBedIds.length === 0 ? 0.55 : 1,
                      boxShadow: '0 4px 12px rgba(29, 78, 216, 0.25)',
                    }}
                  >
                    <Check size={16} />{' '}
                    {loading
                      ? 'Assigning...'
                      : selectedBedIds.length > 1
                      ? `Assign ${selectedBedIds.length} Beds`
                      : 'Assign Bed'}
                  </button>
                </div>
              </form>
            )}

            {activeModal === 'assign' && assignStep === 'payment' && (
              <form onSubmit={handleCompletePayment} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {/* 4-Step Progress Stepper (Payment Active) */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0', padding: '4px 12px' }}>
                  {[
                    { num: 1, label: 'Select Building', active: true, done: true },
                    { num: 2, label: 'Choose Bed', active: true, done: true },
                    { num: 3, label: 'Assign Student', active: true, done: true },
                    { num: 4, label: 'Payment', active: true, done: false },
                  ].map((step, i) => (
                    <React.Fragment key={step.num}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', minWidth: '88px' }}>
                        <div
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '50%',
                            background: '#1d4ed8',
                            border: '1.5px solid #1d4ed8',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                          }}
                        >
                          {step.done ? <Check size={14} strokeWidth={2.5} /> : step.num}
                        </div>
                        <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#1d4ed8' }}>
                          {step.label}
                        </span>
                      </div>
                      {i < 3 && (
                        <div
                          style={{
                            flex: 1,
                            height: '1.5px',
                            background: '#1d4ed8',
                            marginBottom: '22px',
                            maxWidth: '90px',
                          }}
                        />
                      )}
                    </React.Fragment>
                  ))}
                </div>

                {/* Assigned Summary */}
                <div style={{ border: '1px solid #e5e7eb', borderRadius: '12px', padding: '14px 16px', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#111827' }}>
                      Assigned Beds &amp; Payable Summary
                    </span>
                    <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#1d4ed8' }}>
                      Total: ₹{pendingPayments.reduce((s, p) => s + p.totalAmount, 0).toLocaleString()}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {pendingPayments.map((p) => (
                      <div key={p.studentId} style={{ padding: '6px 10px', borderRadius: '8px', background: '#ffffff', border: '1px solid #e2e8f0', fontSize: '0.78rem', color: '#334155' }}>
                        <strong>{p.studentName}</strong> ({p.studentCode}) • {p.bedCode} — <strong>₹{p.totalAmount.toLocaleString()}</strong>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#111827' }}>
                    Select Payment Method *
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px' }}>
                    {(
                      [
                        { id: 'UPI', label: 'UPI', icon: Smartphone, desc: 'GPay / PhonePe / Paytm' },
                        { id: 'CARD', label: 'Card', icon: CreditCard, desc: 'Debit / Credit Card' },
                        { id: 'SCANNER', label: 'Scanner', icon: QrCode, desc: 'Scan QR Code' },
                        { id: 'CASH', label: 'Cash', icon: Banknote, desc: 'Counter Cash' },
                        { id: 'INSTALLMENT', label: 'Installment', icon: CalendarClock, desc: 'Partial Payment' },
                      ] as const
                    ).map((m) => {
                      const Icon = m.icon;
                      const selected = paymentMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPaymentMode(m.id)}
                          style={{
                            padding: '12px 10px',
                            borderRadius: '10px',
                            border: `1.5px solid ${selected ? '#1d4ed8' : '#e5e7eb'}`,
                            background: selected ? '#eff6ff' : '#ffffff',
                            color: selected ? '#1d4ed8' : '#374151',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '4px',
                            cursor: 'pointer',
                            textAlign: 'center',
                          }}
                        >
                          <Icon size={20} />
                          <span style={{ fontSize: '0.84rem', fontWeight: 700 }}>{m.label}</span>
                          <span style={{ fontSize: '0.68rem', color: selected ? '#2563eb' : '#6b7280' }}>{m.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Method-Specific Details */}
                <div style={{ border: '1px solid #e5e7eb', borderRadius: '12px', padding: '14px 16px', background: '#ffffff', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {paymentMode === 'SCANNER' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                      <div style={{ width: '96px', height: '96px', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#f8fafc', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#1d4ed8', flexShrink: 0 }}>
                        <QrCode size={56} />
                        <span style={{ fontSize: '0.62rem', fontWeight: 700, marginTop: '2px' }}>GREEN VIEW QR</span>
                      </div>
                      <div style={{ flex: 1, minWidth: '200px', fontSize: '0.82rem', color: '#475569' }}>
                        <div style={{ fontWeight: 700, color: '#111827', marginBottom: '4px' }}>Scan Hostel QR Code</div>
                        <div>Ask the student/parent to scan the Green View QR code and enter the UTR / transaction reference below.</div>
                      </div>
                    </div>
                  )}

                  {paymentMode === 'INSTALLMENT' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#374151' }}>
                          Installment Amount Paying Now (₹) *
                        </label>
                        <input
                          type="number"
                          required
                          min={1}
                          max={pendingPayments.reduce((s, p) => s + p.totalAmount, 0)}
                          value={installmentAmount}
                          onChange={(e) => setInstallmentAmount(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '10px 12px', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fde68a', fontSize: '0.8rem', color: '#92400e' }}>
                        <div>
                          Remaining Balance:{' '}
                          <strong>
                            ₹
                            {Math.max(
                              0,
                              pendingPayments.reduce((s, p) => s + p.totalAmount, 0) -
                                parseFloat(installmentAmount || '0')
                            ).toLocaleString()}
                          </strong>
                        </div>
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#374151' }}>
                      {paymentMode === 'UPI' || paymentMode === 'SCANNER'
                        ? 'UPI / UTR Transaction Reference'
                        : paymentMode === 'CARD'
                        ? 'Card Auth Code / Last 4 Digits'
                        : paymentMode === 'CASH'
                        ? 'Cash Receipt Note (optional)'
                        : 'Installment Reference / Note (optional)'}
                    </label>
                    <input
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      placeholder={
                        paymentMode === 'UPI' || paymentMode === 'SCANNER'
                          ? 'e.g. UTR412987654321'
                          : paymentMode === 'CARD'
                          ? 'e.g. VISA-4242-AUTH99'
                          : 'Optional reference or note'
                      }
                      style={inputStyle}
                    />
                  </div>
                </div>

                {/* Payment Footer */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '4px' }}>
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    style={{
                      padding: '10px 18px',
                      borderRadius: '10px',
                      border: '1px solid #d1d5db',
                      background: '#ffffff',
                      color: '#374151',
                      fontWeight: 600,
                      fontSize: '0.875rem',
                      cursor: 'pointer',
                    }}
                  >
                    Pay Later / Skip
                  </button>

                  <button
                    type="submit"
                    disabled={loading}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 22px',
                      borderRadius: '10px',
                      border: 'none',
                      background: '#1d4ed8',
                      color: '#ffffff',
                      fontWeight: 600,
                      fontSize: '0.875rem',
                      cursor: loading ? 'not-allowed' : 'pointer',
                      opacity: loading ? 0.6 : 1,
                      boxShadow: '0 4px 12px rgba(29, 78, 216, 0.25)',
                    }}
                  >
                    <Check size={16} />{' '}
                    {loading
                      ? 'Processing Payment...'
                      : paymentMode === 'INSTALLMENT'
                      ? `Pay Installment (₹${Number(installmentAmount || 0).toLocaleString()})`
                      : `Complete Payment (₹${pendingPayments.reduce((s, p) => s + p.totalAmount, 0).toLocaleString()})`}
                  </button>
                </div>
              </form>
            )}

            {activeModal === 'assign' && assignStep === 'done' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center', textAlign: 'center', padding: '16px 8px' }}>
                <div style={{ width: '52px', height: '52px', borderRadius: '50%', background: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Check size={28} strokeWidth={2.5} />
                </div>
                <div>
                  <h4 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#111827' }}>
                    Bed Assigned &amp; Payment Recorded
                  </h4>
                  <p style={{ fontSize: '0.85rem', color: '#6b7280', marginTop: '4px' }}>
                    {paymentReceipts.length > 0
                      ? `Receipt(s): ${paymentReceipts.join(', ')}`
                      : 'Allocation and payment have been saved.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="btn btn-primary"
                  style={{ padding: '10px 28px' }}
                >
                  Done
                </button>
              </div>
            )}

            {activeModal === 'transfer' && (
              <form onSubmit={handleTransfer} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Select Resident Student</label>
                  <select required value={studentId} onChange={(e) => setStudentId(e.target.value)} style={inputStyle}>
                    <option value="">Choose assigned student...</option>
                    {assignedStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.studentCode} — {s.fullName} (Current: {s.assignedBedCode})
                      </option>
                    ))}
                  </select>
                </div>

                {renderBuildingAndBedSelector(true)}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Transfer Reason / Remarks</label>
                  <input value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Moved to Floor 2" style={inputStyle} />
                </div>
                <button type="submit" disabled={loading} className="btn btn-primary" style={{ justifyContent: 'center', marginTop: '8px' }}>
                  {loading ? 'Processing...' : 'Confirm Room Transfer'}
                </button>
              </form>
            )}

            {activeModal === 'vacate' && (
              <form onSubmit={handleVacate} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Select Resident Student</label>
                  <select required value={studentId} onChange={(e) => setStudentId(e.target.value)} style={inputStyle}>
                    <option value="">Choose assigned student...</option>
                    {assignedStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.studentCode} — {s.fullName} (Bed: {s.assignedBedCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Check-Out Remarks</label>
                  <input value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Course completed / Graduated" style={inputStyle} />
                </div>
                <button type="submit" disabled={loading} className="btn btn-danger" style={{ justifyContent: 'center', marginTop: '8px' }}>
                  {loading ? 'Processing...' : 'Confirm Bed Vacation'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
