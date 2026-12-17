import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { Building, BuildingMap } from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import { UserCheck, ArrowRightLeft, LogOut, Building2, BedDouble, Sparkles, Check, Info, X, User, CreditCard, Smartphone, QrCode, Banknote, CalendarClock, Upload, Search } from 'lucide-react';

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

interface ContractCycleItem {
  assignmentId: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  bedCode: string;
  buildingName: string;
  sessionLabel: string;
  contractStartDate: string;
  contractEndDate: string;
  daysRemaining: number;
  contractFee: number;
  totalPaid: number;
  remainingDue: number;
  contractStatus: string;
}

export const AllocationsPage: React.FC<AllocationsPageProps> = ({ buildings, initialIntent, onRefreshData }) => {
  const { t } = useLanguage();
  const [activeModal, setActiveModal] = useState<'assign' | 'transfer' | 'vacate' | 'renew' | null>(null);
  const [contracts, setContracts] = useState<ContractCycleItem[]>([]);
  const [contractQuery, setContractQuery] = useState('');
  const [loadingContracts, setLoadingContracts] = useState(false);
  const [transferFeeAdjustment, setTransferFeeAdjustment] = useState('0');
  const [renewSessionLabel, setRenewSessionLabel] = useState('2027-2028');
  const [renewContractFee, setRenewContractFee] = useState('180000');
  const [renewWithAc, setRenewWithAc] = useState(false);
  const [renewWithMess, setRenewWithMess] = useState(true);
  const [renewDepositAmount, setRenewDepositAmount] = useState('10000');
  const [renewPaymentMode, setRenewPaymentMode] = useState<'UPI' | 'CARD' | 'SCANNER' | 'CASH'>('UPI');
  const [renewTxnRef, setRenewTxnRef] = useState('');
  const [renewKeepSameBed, setRenewKeepSameBed] = useState(true);
  const [vacateDueBalance, setVacateDueBalance] = useState<number | null>(null);

  // Building & Bed selection states (Step 1 & 2)
  const [liveBuildings, setLiveBuildings] = useState<Building[]>(buildings);
  const [buildingGroup, setBuildingGroup] = useState<'BOYS' | 'GIRLS' | 'ALL'>('ALL');
  const [selectedBuildingId, setSelectedBuildingId] = useState('');
  const [buildingMap, setBuildingMap] = useState<BuildingMap | null>(null);
  const [selectedFloorNumber, setSelectedFloorNumber] = useState<string>('ALL');
  const [selectedBlock, setSelectedBlock] = useState<'ALL' | 'A' | 'B' | 'C' | 'D'>('ALL');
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
  const [wholeRoomSingleStudent, setWholeRoomSingleStudent] = useState(false);
  const [contractType, setContractType] = useState<'TEN_MONTH' | 'MONTHLY' | 'CUSTOM'>('TEN_MONTH');
  const [customMonths, setCustomMonths] = useState('3');
  const [remarks, setRemarks] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMap, setLoadingMap] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  // Post-assignment Payment Step states
  const [assignStep, setAssignStep] = useState<'select' | 'payment' | 'done'>('select');
  const [pendingPayments, setPendingPayments] = useState<
    Array<{ studentId: string; studentName: string; studentCode: string; bedCode: string; totalAmount: number }>
  >([]);
  const [studentPaymentForms, setStudentPaymentForms] = useState<
    Record<
      string,
      {
        paymentMode: 'UPI' | 'CARD' | 'SCANNER' | 'CASH' | 'INSTALLMENT';
        amountPaying: string;
        reference: string;
        isPaid: boolean;
        receipt?: {
          receiptNumber: string;
          paidAmount: number;
          remainingBalance: number;
          mode: string;
        };
      }
    >
  >({});
  const [payingStudentId, setPayingStudentId] = useState<string | null>(null);
  const [paymentReceipts, setPaymentReceipts] = useState<string[]>([]);

  useEffect(() => {
    setLiveBuildings(buildings);
  }, [buildings]);

  const filteredBuildings = useMemo(() => {
    const residential = liveBuildings.filter((b) => b.code !== 'MAIN-OFFICE');
    if (buildingGroup === 'BOYS') {
      return residential.filter((b) => b.code.toUpperCase().startsWith('BOYS-') || b.name.toLowerCase().includes('boys'));
    }
    if (buildingGroup === 'GIRLS') {
      return residential.filter((b) => b.code.toUpperCase().startsWith('GIRLS-') || b.name.toLowerCase().includes('girls'));
    }
    return residential;
  }, [liveBuildings, buildingGroup]);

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
      roomId: string;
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
              roomId: `${floor.floorNumber}-${room.roomNumber}`,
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

  const canBookWholeRoom =
    selectedBedsInfo.length === 2 && selectedBedsInfo[0].roomId === selectedBedsInfo[1].roomId;

  useEffect(() => {
    if (!canBookWholeRoom && wholeRoomSingleStudent) {
      setWholeRoomSingleStudent(false);
    }
  }, [canBookWholeRoom, wholeRoomSingleStudent]);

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

  const filteredContracts = useMemo(() => {
    const q = contractQuery.trim().toLowerCase();
    if (!q) return contracts;
    return contracts.filter(
      (c) =>
        c.studentName.toLowerCase().includes(q) ||
        c.studentCode.toLowerCase().includes(q) ||
        c.buildingName.toLowerCase().includes(q) ||
        c.bedCode.toLowerCase().includes(q) ||
        c.sessionLabel.toLowerCase().includes(q)
    );
  }, [contracts, contractQuery]);

  const fetchStudents = async () => {
    try {
      const res = await api.get<StudentSummary[]>('/allocations/students');
      setStudents(res.data || []);
    } catch (err) {
      console.error('Failed to fetch students:', err);
    }
  };

  const fetchContracts = async () => {
    setLoadingContracts(true);
    try {
      const res = await api.get<ContractCycleItem[]>('/allocations/contracts');
      setContracts(res.data || []);
    } catch (err) {
      console.error('Failed to fetch contracts:', err);
    } finally {
      setLoadingContracts(false);
    }
  };

  useEffect(() => {
    fetchContracts();
  }, []);

  useEffect(() => {
    if (activeModal === 'vacate' && studentId) {
      api
        .get<Array<{ pendingAmount?: number; balanceDue?: number }>>(`/billing/student/${studentId}/invoices`)
        .then((res) => {
          const due = (res.data || []).reduce(
            (sum, i) => sum + Number(i.pendingAmount ?? i.balanceDue ?? 0),
            0
          );
          setVacateDueBalance(due);
        })
        .catch(() => setVacateDueBalance(null));
    } else {
      setVacateDueBalance(null);
    }
  }, [activeModal, studentId]);

  useEffect(() => {
    if (initialIntent) {
      setActiveModal(initialIntent.action);
      setBuildingGroup('ALL');
      setSelectedBuildingId(initialIntent.buildingId);
      setSelectedFloorNumber('ALL');
      setSelectedBlock('ALL');
      setSelectedBedIds([]);
      setBedStudents({});
      setAssignStep('select');
      setMessage(null);
    }
  }, [initialIntent]);

  useEffect(() => {
    if (activeModal) {
      fetchStudents();
      api
        .get<Building[]>('/infrastructure/buildings')
        .then((res) => setLiveBuildings(res.data || []))
        .catch(() => {});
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
      setSelectedBlock('ALL');
      setAssignStep('select');
      setPendingPayments([]);
      setStudentPaymentForms({});
      setPayingStudentId(null);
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

  const getMessDelta = (mode: 'TEN_MONTH' | 'MONTHLY' | 'CUSTOM') => (mode === 'MONTHLY' ? 3000 : 30000);
  const getAcDelta = (mode: 'TEN_MONTH' | 'MONTHLY' | 'CUSTOM') => (mode === 'MONTHLY' ? 2000 : 15000);

  const computeRentForConfig = (
    mode: 'TEN_MONTH' | 'MONTHLY' | 'CUSTOM',
    wholeRoom: boolean,
    messOn: boolean,
    acOn: boolean,
    base10MonthRent = 180000,
    monthsCount = 3
  ) => {
    if (mode === 'MONTHLY') {
      const baseMonthlyNoMess = 15000;
      return (wholeRoom ? baseMonthlyNoMess * 2 : baseMonthlyNoMess) + (messOn ? 3000 : 0) + (acOn ? 2000 : 0);
    }
    if (mode === 'CUSTOM') {
      const baseMonthlyNoMess = 15000;
      const perMonth = (wholeRoom ? baseMonthlyNoMess * 2 : baseMonthlyNoMess) + (messOn ? 3000 : 0) + (acOn ? 2000 : 0);
      return perMonth * Math.max(1, monthsCount);
    }
    const baseWithoutMess = Math.max(0, (base10MonthRent || 180000) - 30000);
    return (wholeRoom ? baseWithoutMess * 2 : baseWithoutMess) + (messOn ? 30000 : 0) + (acOn ? 15000 : 0);
  };

  const handleContractTypeChange = (nextMode: 'TEN_MONTH' | 'MONTHLY' | 'CUSTOM') => {
    setContractType(nextMode);
    const monthsNum = Math.max(1, parseInt(customMonths || '3', 10) || 3);
    const base10 = selectedBedsInfo[0]?.monthlyRent || 180000;
    const computed = computeRentForConfig(nextMode, wholeRoomSingleStudent, withMess, withAc, base10, monthsNum);
    setRentAmount(String(computed));
    setBedStudents((prev) => {
      const next = { ...prev };
      for (const b of selectedBedsInfo) {
        const existing = next[b.id];
        if (existing) {
          const bedComputed = computeRentForConfig(
            nextMode,
            false,
            existing.withMess !== false,
            existing.withAc,
            b.monthlyRent || 180000,
            monthsNum
          );
          next[b.id] = { ...existing, rentAmount: String(bedComputed) };
        }
      }
      return next;
    });
  };

  const handleWholeRoomModeChange = (enableWholeRoom: boolean) => {
    setWholeRoomSingleStudent(enableWholeRoom);
    const baseBedRent = selectedBedsInfo[0]?.monthlyRent || 180000;
    const monthsNum = Math.max(1, parseInt(customMonths || '3', 10) || 3);
    setRentAmount(
      String(computeRentForConfig(contractType, enableWholeRoom, withMess, withAc, baseBedRent, monthsNum))
    );
  };

  const toggleSingleAc = () => {
    const nextAc = !withAc;
    setWithAc(nextAc);
    const delta = getAcDelta(contractType);
    const current = parseInt(rentAmount || '0', 10) || 0;
    setRentAmount(String(nextAc ? current + delta : Math.max(0, current - delta)));
  };

  const toggleSingleMess = () => {
    const nextMess = !withMess;
    setWithMess(nextMess);
    const delta = getMessDelta(contractType);
    const current = parseInt(rentAmount || '0', 10) || 0;
    setRentAmount(String(nextMess ? current + delta : Math.max(0, current - delta)));
  };

  const toggleBedAc = (targetBedId: string, baseRent: number) => {
    const delta = getAcDelta(contractType);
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
        rentAmount: String(computeRentForConfig(contractType, false, true, false, baseRent, parseInt(customMonths || '3', 10) || 3)),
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
          rentAmount: String(nextAc ? current + delta : Math.max(0, current - delta)),
        },
      };
    });
  };

  const toggleBedMess = (targetBedId: string, baseRent: number) => {
    const delta = getMessDelta(contractType);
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
        rentAmount: String(computeRentForConfig(contractType, false, true, false, baseRent, parseInt(customMonths || '3', 10) || 3)),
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
          rentAmount: String(nextMess ? current + delta : Math.max(0, current - delta)),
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

      if (selectedBedIds.length === 1 || (canBookWholeRoom && wholeRoomSingleStudent)) {
        const singleBedId = selectedBedIds[0];
        const additionalBedIds = canBookWholeRoom && wholeRoomSingleStudent ? selectedBedIds.slice(1) : [];
        const monthsVal =
          contractType === 'CUSTOM'
            ? Math.max(1, parseInt(customMonths || '1', 10) || 1)
            : contractType === 'MONTHLY'
              ? 1
              : 10;
        const contractLabel =
          contractType === 'MONTHLY'
            ? 'Monthly Contract'
            : contractType === 'CUSTOM'
              ? `Custom Contract (${monthsVal} Months)`
              : '10-Month Contract';
        const optionNote = `${contractLabel}, ${wholeRoomSingleStudent ? 'Whole Room (Both Beds), ' : ''}${withMess ? 'With Mess' : 'Without Mess'}, ${withAc ? 'With AC' : 'Non-AC'}`;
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
                additionalBedIds,
                contractType,
                contractMonths: monthsVal,
              }
            : {
                bedId: singleBedId,
                studentId,
                monthlyRentAmount: parseFloat(rentAmount),
                remarks: remarks || optionNote,
                additionalBedIds,
                contractType,
                contractMonths: monthsVal,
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
          const monthsVal =
            contractType === 'CUSTOM'
              ? Math.max(1, parseInt(customMonths || '1', 10) || 1)
              : contractType === 'MONTHLY'
                ? 1
                : 10;
          const contractLabel =
            contractType === 'MONTHLY'
              ? 'Monthly Contract'
              : contractType === 'CUSTOM'
                ? `Custom Contract (${monthsVal} Months)`
                : '10-Month Contract';
          const optionNote = `${contractLabel}, ${entry.withMess !== false ? 'With Mess' : 'Without Mess'}, ${entry.withAc ? 'With AC' : 'Non-AC'}`;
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
                  contractType,
                  contractMonths: monthsVal,
                }
              : {
                  bedId: targetBedId,
                  studentId: entry.studentId,
                  monthlyRentAmount: parseFloat(entry.rentAmount || rentAmount || '180000'),
                  remarks: remarks || optionNote,
                  contractType,
                  contractMonths: monthsVal,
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

      const initialForms: typeof studentPaymentForms = {};
      for (const item of createdAssignments) {
        initialForms[item.studentId] = {
          paymentMode: 'UPI',
          amountPaying: String(Math.round(item.totalAmount / 2)),
          reference: '',
          isPaid: false,
        };
      }
      setPendingPayments(createdAssignments);
      setStudentPaymentForms(initialForms);
      setPaymentReceipts([]);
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
      setWholeRoomSingleStudent(false);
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

  const updateStudentPaymentForm = (
    targetStudentId: string,
    patch: Partial<(typeof studentPaymentForms)[string]>
  ) => {
    setStudentPaymentForms((prev) => ({
      ...prev,
      [targetStudentId]: {
        ...(prev[targetStudentId] || {
          paymentMode: 'UPI',
          amountPaying: '0',
          reference: '',
          isPaid: false,
        }),
        ...patch,
      },
    }));
  };

  const recordPaymentForItem = async (item: (typeof pendingPayments)[number]) => {
    const form = studentPaymentForms[item.studentId] || {
      paymentMode: 'UPI' as const,
      amountPaying: String(item.totalAmount),
      reference: '',
      isPaid: false,
    };
    if (form.isPaid) return null;

    const invRes = await api.get<Array<{ id: string; balanceDue?: number; pendingAmount?: number; totalAmount: number; status: string }>>(
      `/billing/student/${item.studentId}/invoices`
    );
    const pendingInv = (invRes.data || []).find((inv) => inv.status !== 'PAID') || invRes.data?.[0];
    if (!pendingInv) {
      throw new Error(`No invoice found for ${item.studentName} (${item.studentCode}).`);
    }

    const invoiceDue = Number(pendingInv.pendingAmount ?? pendingInv.balanceDue ?? item.totalAmount);
    const payAmount =
      form.paymentMode === 'INSTALLMENT'
        ? Math.min(invoiceDue, Math.max(1, parseFloat(form.amountPaying || '0')))
        : invoiceDue;

    if (form.paymentMode === 'INSTALLMENT' && (!form.amountPaying || parseFloat(form.amountPaying) <= 0)) {
      throw new Error(`Please enter a valid installment amount for ${item.studentName}.`);
    }

    const payRes = await api.post<{ receiptNumber: string }>('/billing/payments', {
      rentInvoiceId: pendingInv.id,
      amount: payAmount,
      paymentMode: form.paymentMode,
      transactionReference:
        form.reference.trim() || `${form.paymentMode}-${item.studentCode}-${Date.now().toString().slice(-5)}`,
    });

    const receiptNumber = payRes.data?.receiptNumber || 'RECORDED';
    const remainingBalance = Math.max(0, invoiceDue - payAmount);

    updateStudentPaymentForm(item.studentId, {
      isPaid: true,
      receipt: {
        receiptNumber,
        paidAmount: payAmount,
        remainingBalance,
        mode: form.paymentMode,
      },
    });

    return receiptNumber;
  };

  const handlePaySingleStudent = async (item: (typeof pendingPayments)[number]) => {
    setPayingStudentId(item.studentId);
    setMessage(null);
    try {
      const receipt = await recordPaymentForItem(item);
      if (receipt) {
        setPaymentReceipts((prev) => [...prev, receipt]);
      }
      onRefreshData();
    } catch (err: any) {
      setMessage({
        text: err.response?.data?.message || err.message || `Payment failed for ${item.studentName}.`,
        isError: true,
      });
    } finally {
      setPayingStudentId(null);
    }
  };

  const handleCompletePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pendingPayments.length === 0) return;

    const unpaidItems = pendingPayments.filter((item) => !studentPaymentForms[item.studentId]?.isPaid);
    if (unpaidItems.length === 0) {
      setAssignStep('done');
      return;
    }

    setLoading(true);
    setMessage(null);
    const newReceipts: string[] = [...paymentReceipts];

    try {
      for (const item of unpaidItems) {
        const receipt = await recordPaymentForItem(item);
        if (receipt) newReceipts.push(receipt);
      }

      setPaymentReceipts(newReceipts);
      setAssignStep('done');
      setMessage({
        text:
          newReceipts.length > 0
            ? `Payments recorded! Receipt(s): ${newReceipts.join(', ')}`
            : 'All payments recorded!',
      });
      onRefreshData();
    } catch (err: any) {
      setMessage({
        text: err.response?.data?.message || err.message || 'Payment failed. Please verify payment details.',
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
        feeAdjustment: parseFloat(transferFeeAdjustment || '0') || 0,
        updateStudentCode: true,
      });
      setMessage({ text: 'Student shifted to new room/building successfully! Unique GV ID updated.' });
      setTransferFeeAdjustment('0');
      fetchContracts();
      fetchStudents();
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

  const handleRenewContract = async (e: React.FormEvent) => {
    e.preventDefault();
    const deposit = parseFloat(renewDepositAmount || '0');
    const fee = parseFloat(renewContractFee || '180000') || 180000;
    if (!deposit || deposit < 10000) {
      setMessage({
        text: 'Minimum ₹10,000 booking deposit must be paid to reserve and confirm the bed for the next session.',
        isError: true,
      });
      return;
    }
    if (deposit > fee) {
      setMessage({
        text: `Booking deposit cannot exceed the contract fee (₹${fee.toLocaleString()}).`,
        isError: true,
      });
      return;
    }

    setLoading(true);
    setMessage(null);
    try {
      await api.post('/allocations/renew', {
        studentId,
        newBedId: renewKeepSameBed ? null : newBedId || null,
        sessionLabel: renewSessionLabel,
        contractFee: fee,
        bookingDepositAmount: deposit,
        paymentMode: renewPaymentMode,
        transactionReference: renewTxnRef.trim() || null,
        remarks: remarks || `Reserved & Confirmed (${renewSessionLabel}: 1 Aug – 31 May) • Deposit ₹${deposit.toLocaleString()}`,
      });
      setMessage({
        text: `Bed reserved & confirmed for ${renewSessionLabel} (1 Aug – 31 May)! Booking deposit of ₹${deposit.toLocaleString()} recorded.`,
      });
      setRenewTxnRef('');
      fetchContracts();
      fetchStudents();
      onRefreshData();
      setTimeout(() => setActiveModal(null), 1500);
    } catch (err: any) {
      setMessage({
        text: err.response?.data?.message || 'Contract renewal failed.',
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
        remarks: remarks || 'Leaving Hostel Manager / Contract ended',
      });
      setMessage({ text: 'Student checked out, bed freed, and portal access deactivated.' });
      fetchContracts();
      fetchStudents();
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

      {/* 10-Month Academic Contract Cycle (1st Aug – 31st May) & Renewal / Shift / Exit Manager */}
      <div className="glass-panel" style={{ overflowX: 'auto' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h3 style={{ fontSize: '1.02rem', fontWeight: 700, color: '#111827', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CalendarClock size={18} color="#1d4ed8" /> 10-Month Contract Cycle (1st Aug – 31st May)
            </h3>
            <p style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
              Standard ₹1,80,000 / 10-month contract • Renew for next session, shift room/building, or process Hostel Manager exit
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '6px 12px', minWidth: '250px' }}>
              <Search size={15} color="#64748b" />
              <input
                value={contractQuery}
                onChange={(e) => setContractQuery(e.target.value)}
                placeholder="Search contract by name, GV ID, bed, building..."
                style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: '0.82rem', width: '100%', color: '#111827' }}
              />
              {contractQuery && (
                <button
                  type="button"
                  onClick={() => setContractQuery('')}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', display: 'flex', padding: 0 }}
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <span style={{ padding: '4px 12px', borderRadius: '9999px', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', fontSize: '0.76rem', fontWeight: 700 }}>
              {filteredContracts.length} / {contracts.length} Active Contract(s)
            </span>
          </div>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '860px' }}>
          <thead>
            <tr style={{ background: '#eff6ff', borderBottom: '1px solid #dbeafe' }}>
              <th style={{ padding: '11px 16px', fontSize: '0.74rem', fontWeight: 700, color: '#1e3a8a' }}>Student &amp; GV ID</th>
              <th style={{ padding: '11px 16px', fontSize: '0.74rem', fontWeight: 700, color: '#1e3a8a' }}>Building &amp; Bed</th>
              <th style={{ padding: '11px 16px', fontSize: '0.74rem', fontWeight: 700, color: '#1e3a8a' }}>Contract Cycle</th>
              <th style={{ padding: '11px 16px', fontSize: '0.74rem', fontWeight: 700, color: '#1e3a8a' }}>Fee / Due</th>
              <th style={{ padding: '11px 16px', fontSize: '0.74rem', fontWeight: 700, color: '#1e3a8a', textAlign: 'right' }}>End-of-Cycle Actions</th>
            </tr>
          </thead>
          <tbody>
            {loadingContracts ? (
              <tr>
                <td colSpan={5} style={{ padding: '26px', textAlign: 'center', color: '#6b7280', fontSize: '0.85rem' }}>
                  Loading 10-month contract cycles...
                </td>
              </tr>
            ) : filteredContracts.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '26px', textAlign: 'center', color: '#6b7280', fontSize: '0.85rem' }}>
                  {contracts.length === 0
                    ? 'No active student contracts yet. Assign a student bed above to start a 1st Aug – 31st May contract.'
                    : 'No matching contract students found.'}
                </td>
              </tr>
            ) : (
              filteredContracts.map((c) => (
                <tr key={c.assignmentId} style={{ borderBottom: '1px solid #f1f5f9', fontSize: '0.83rem' }}>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ fontWeight: 700, color: '#111827' }}>{c.studentName}</div>
                    <div style={{ fontSize: '0.74rem', color: '#1d4ed8', fontWeight: 600 }}>{c.studentCode}</div>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ fontWeight: 600 }}>{c.buildingName || 'Hostel'}</div>
                    <div style={{ fontSize: '0.74rem', color: '#64748b' }}>{c.bedCode}</div>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ fontWeight: 700, color: '#1e3a8a' }}>{c.sessionLabel} (1 Aug – 31 May)</div>
                    <div style={{ fontSize: '0.74rem', color: c.daysRemaining <= 45 ? '#d97706' : '#059669', fontWeight: 600 }}>
                      {c.daysRemaining > 0 ? `${c.daysRemaining} days left` : 'Contract Ended'}
                    </div>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <div>Contract: <strong>₹{Number(c.contractFee).toLocaleString()}</strong></div>
                    <div style={{ fontSize: '0.74rem', color: c.remainingDue > 0 ? '#d97706' : '#059669', fontWeight: 700 }}>
                      {c.remainingDue > 0 ? `Due: ₹${Number(c.remainingDue).toLocaleString()}` : 'Dues Cleared'}
                    </div>
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        onClick={() => {
                          const baseFee = c.contractFee || 180000;
                          const hasAc = baseFee === 195000 || baseFee === 165000;
                          const hasMess = baseFee >= 180000;
                          setStudentId(c.studentId);
                          setRenewKeepSameBed(true);
                          setRenewWithAc(hasAc);
                          setRenewWithMess(hasMess);
                          setRenewContractFee(String(baseFee));
                          setRenewDepositAmount('10000');
                          setRenewPaymentMode('UPI');
                          setRenewTxnRef('');
                          setActiveModal('renew');
                        }}
                        style={{ padding: '5px 10px', borderRadius: '8px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1d4ed8', fontWeight: 700, fontSize: '0.74rem', cursor: 'pointer' }}
                      >
                        Renew Next Cycle
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStudentId(c.studentId);
                          setTransferFeeAdjustment('0');
                          setActiveModal('transfer');
                        }}
                        style={{ padding: '5px 10px', borderRadius: '8px', border: '1px solid #d1d5db', background: '#ffffff', color: '#374151', fontWeight: 700, fontSize: '0.74rem', cursor: 'pointer' }}
                      >
                        Shift Room / Bldg
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStudentId(c.studentId);
                          setActiveModal('vacate');
                        }}
                        style={{ padding: '5px 10px', borderRadius: '8px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontWeight: 700, fontSize: '0.74rem', cursor: 'pointer' }}
                      >
                        Leaving Hostel Manager
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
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
                    {activeModal === 'transfer' && 'Shift Room / Building'}
                    {activeModal === 'vacate' && 'Leaving Hostel Manager — Check Out'}
                    {activeModal === 'renew' && 'Renew 10-Month Contract (1 Aug – 31 May)'}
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
                          setSelectedBlock('ALL');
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
                        {buildingMap && (buildingMap.floors.length > 1 || selectedBuilding?.code?.toUpperCase() === 'BOYS-B01') && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                            {buildingMap.floors.length > 1 && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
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
                            {selectedBuilding?.code?.toUpperCase() === 'BOYS-B01' && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#6b7280' }}>Block:</span>
                                <select
                                  value={selectedBlock}
                                  onChange={(e) => setSelectedBlock(e.target.value as 'ALL' | 'A' | 'B' | 'C' | 'D')}
                                  style={{ ...inputStyle, padding: '5px 10px', fontSize: '0.78rem', width: 'auto', borderColor: '#93c5fd', background: '#eff6ff', color: '#1d4ed8', fontWeight: 700 }}
                                >
                                  <option value="ALL">All Blocks</option>
                                  <option value="A">Block A</option>
                                  <option value="B">Block B</option>
                                  <option value="C">Block C</option>
                                  <option value="D">Block D</option>
                                </select>
                              </div>
                            )}
                          </div>
                        )}

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))', gap: '10px', maxHeight: '210px', overflowY: 'auto', paddingRight: '4px' }}>
                          {filteredFloors.flatMap((floor) =>
                            floor.rooms
                              .filter((room) => {
                                if (selectedBuilding?.code?.toUpperCase() !== 'BOYS-B01' || selectedBlock === 'ALL') return true;
                                return room.roomNumber.toUpperCase().startsWith(`${selectedBlock}-`);
                              })
                              .map((room) => {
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
                      <User size={17} color="#1d4ed8" /> {t('alloc.step3')}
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

                  {/* Contract Plan Selector: 10-Month / Monthly-Wise / Custom */}
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e3a8a' }}>
                        Contract Type
                      </span>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {(
                          [
                            { id: 'TEN_MONTH', label: '10-Month Contract (₹1,80,000)' },
                            { id: 'MONTHLY', label: 'Monthly-Wise (₹18,000/mo)' },
                            { id: 'CUSTOM', label: 'Custom Contract' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleContractTypeChange(opt.id)}
                            style={{
                              padding: '5px 11px',
                              borderRadius: '7px',
                              border: `1px solid ${contractType === opt.id ? '#1d4ed8' : '#cbd5e1'}`,
                              background: contractType === opt.id ? '#1d4ed8' : '#ffffff',
                              color: contractType === opt.id ? '#ffffff' : '#334155',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {contractType === 'CUSTOM' && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', paddingTop: '4px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#374151' }}>
                            Custom Duration (Months) *
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={36}
                            required
                            value={customMonths}
                            onChange={(e) => {
                              setCustomMonths(e.target.value);
                              const m = Math.max(1, parseInt(e.target.value || '1', 10) || 1);
                              const suggested = computeRentForConfig('CUSTOM', wholeRoomSingleStudent, withMess, withAc, 180000, m);
                              setRentAmount(String(suggested));
                            }}
                            style={inputStyle}
                          />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#374151' }}>
                            Manual Contract Price (₹) *
                          </label>
                          <input
                            type="number"
                            min={0}
                            required
                            value={rentAmount}
                            onChange={(e) => setRentAmount(e.target.value)}
                            style={{ ...inputStyle, fontWeight: 700 }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {canBookWholeRoom && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '10px',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        background: wholeRoomSingleStudent ? '#eff6ff' : '#f8fafc',
                        border: `1px solid ${wholeRoomSingleStudent ? '#93c5fd' : '#e2e8f0'}`,
                      }}
                    >
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e3a8a' }}>
                        Room Occupancy Mode (Room {selectedBedsInfo[0].roomNumber} • Both Beds Selected)
                      </div>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => handleWholeRoomModeChange(false)}
                          style={{
                            padding: '5px 11px',
                            borderRadius: '7px',
                            border: `1px solid ${!wholeRoomSingleStudent ? '#1d4ed8' : '#d1d5db'}`,
                            background: !wholeRoomSingleStudent ? '#1d4ed8' : '#ffffff',
                            color: !wholeRoomSingleStudent ? '#ffffff' : '#374151',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          2 Students (1 per Bed)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleWholeRoomModeChange(true)}
                          style={{
                            padding: '5px 11px',
                            borderRadius: '7px',
                            border: `1px solid ${wholeRoomSingleStudent ? '#1d4ed8' : '#d1d5db'}`,
                            background: wholeRoomSingleStudent ? '#1d4ed8' : '#ffffff',
                            color: wholeRoomSingleStudent ? '#ffffff' : '#374151',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {t('alloc.wholeRoom')}
                        </button>
                      </div>
                    </div>
                  )}

                  {canBookWholeRoom && wholeRoomSingleStudent && (
                    <div
                      style={{
                        padding: '9px 12px',
                        borderRadius: '8px',
                        background: '#ecfdf5',
                        border: '1px solid #a7f3d0',
                        color: '#065f46',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                      }}
                    >
                      Whole Room Mode Active: Both beds ({selectedBedsInfo[0].bedNumber} &amp; {selectedBedsInfo[1].bedNumber}) will be reserved for this single student. Base rental without Mess &amp; AC is doubled (2 × ₹1,50,000 = ₹3,00,000) + optional Mess (₹30k) + optional AC (₹15k).
                    </div>
                  )}

                  {selectedBedsInfo.length > 1 && !(canBookWholeRoom && wholeRoomSingleStudent) ? (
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
                          <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#374151' }}>
                            {wholeRoomSingleStudent ? 'Whole Room Cost (₹)' : 'Per Bed Cost (₹)'}
                          </label>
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
                          {contractType === 'MONTHLY' ? (
                            <>
                              Monthly Base: <strong>₹18,000/mo</strong> (incl. <strong>₹3,000</strong> Mess) • Optional AC: <strong>+₹2,000/mo</strong>
                            </>
                          ) : contractType === 'CUSTOM' ? (
                            <>
                              Custom Contract: <strong>{customMonths || 1} Month(s)</strong> • Manual Price Editable
                            </>
                          ) : (
                            <>
                              Base: <strong>₹1,80,000/bed</strong> (incl. <strong>₹30,000</strong> Mess) • Optional AC: <strong>+₹15,000/bed</strong>
                            </>
                          )}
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
                            {withMess
                              ? `✓ With Mess (${contractType === 'MONTHLY' ? '₹3,000/mo' : '₹30,000'})`
                              : `Without Mess (-${contractType === 'MONTHLY' ? '₹3,000/mo' : '₹30,000'})`}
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
                            {withAc
                              ? `✓ With AC (+${contractType === 'MONTHLY' ? '₹2,000/mo' : '₹15,000'})`
                              : `+ Add AC (+${contractType === 'MONTHLY' ? '₹2,000/mo' : '₹15,000'})`}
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
                          <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#374151' }}>
                            {wholeRoomSingleStudent ? 'Whole Room Cost (₹)' : 'Per Bed Cost (₹)'}
                          </label>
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
                          {contractType === 'MONTHLY' ? (
                            <>
                              Monthly Base: <strong>₹18,000/mo</strong> (incl. <strong>₹3,000</strong> Mess) • Optional AC: <strong>+₹2,000/mo</strong>
                            </>
                          ) : contractType === 'CUSTOM' ? (
                            <>
                              Custom Contract: <strong>{customMonths || 1} Month(s)</strong> • Manual Price Editable
                            </>
                          ) : (
                            <>
                              Base: <strong>₹1,80,000/bed</strong> (incl. <strong>₹30,000</strong> Mess) • Optional AC: <strong>+₹15,000/bed</strong>
                            </>
                          )}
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
                            {withMess
                              ? `✓ With Mess (${contractType === 'MONTHLY' ? '₹3,000/mo' : '₹30,000'})`
                              : `Without Mess (-${contractType === 'MONTHLY' ? '₹3,000/mo' : '₹30,000'})`}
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
                            {withAc
                              ? `✓ With AC (+${contractType === 'MONTHLY' ? '₹2,000/mo' : '₹15,000'})`
                              : `+ Add AC (+${contractType === 'MONTHLY' ? '₹2,000/mo' : '₹15,000'})`}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                  {selectedBedsInfo.length > 0 && (() => {
                    const isMultiSeparate = selectedBedsInfo.length > 1 && !(canBookWholeRoom && wholeRoomSingleStudent);
                    const grandTotal = isMultiSeparate
                      ? selectedBedsInfo.reduce(
                          (sum, b) =>
                            sum + (parseFloat(bedStudents[b.id]?.rentAmount || String(b.monthlyRent || 180000)) || 0),
                          0
                        )
                      : parseFloat(rentAmount || '0') || 0;
                    return (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '8px',
                          padding: '12px 16px',
                          borderRadius: '10px',
                          background: '#eff6ff',
                          border: '1.5px solid #93c5fd',
                        }}
                      >
                        <span style={{ fontSize: '0.9rem', fontWeight: 800, color: '#1e3a8a', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                          {t('alloc.grandTotal')}
                        </span>
                        <span style={{ fontSize: '1.2rem', fontWeight: 900, color: '#1d4ed8' }}>
                          ₹{grandTotal.toLocaleString('en-IN')}
                        </span>
                      </div>
                    );
                  })()}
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

                {/* Per-Student Independent Payment & Installment Cards */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {pendingPayments.map((item, idx) => {
                    const form = studentPaymentForms[item.studentId] || {
                      paymentMode: 'UPI' as const,
                      amountPaying: String(Math.round(item.totalAmount / 2)),
                      reference: '',
                      isPaid: false,
                    };
                    const payingNow =
                      form.paymentMode === 'INSTALLMENT'
                        ? Math.min(item.totalAmount, Math.max(0, parseFloat(form.amountPaying || '0')))
                        : item.totalAmount;
                    const remainingDue = Math.max(0, item.totalAmount - payingNow);

                    return (
                      <div
                        key={item.studentId}
                        style={{
                          border: `1.5px solid ${form.isPaid ? '#a7f3d0' : '#dbeafe'}`,
                          borderRadius: '14px',
                          padding: '16px',
                          background: form.isPaid ? '#ecfdf5' : '#ffffff',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '12px',
                        }}
                      >
                        {/* Student Identity & Fee Header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px' }}>
                          <div>
                            <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#111827' }}>
                              {pendingPayments.length > 1 ? `Student ${idx + 1}: ` : ''}{item.studentName}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: '#475569' }}>
                              ID: <strong style={{ color: '#1d4ed8' }}>{item.studentCode}</strong> • Bed: <strong>{item.bedCode}</strong>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700 }}>TOTAL FEE</div>
                            <div style={{ fontSize: '1.08rem', fontWeight: 800, color: '#1d4ed8' }}>
                              ₹{item.totalAmount.toLocaleString()}
                            </div>
                          </div>
                        </div>

                        {form.isPaid && form.receipt ? (
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', padding: '10px 12px', borderRadius: '10px', background: '#ffffff', border: '1px solid #6ee7b7', fontSize: '0.82rem' }}>
                            <div>
                              <div style={{ fontWeight: 700, color: '#047857' }}>
                                ✓ Payment Recorded ({form.receipt.mode}) • Receipt: {form.receipt.receiptNumber}
                              </div>
                              <div style={{ color: '#334155', marginTop: '2px' }}>
                                Paid Now: <strong>₹{form.receipt.paidAmount.toLocaleString()}</strong> • Remaining Dues:{' '}
                                <strong style={{ color: form.receipt.remainingBalance > 0 ? '#d97706' : '#059669' }}>
                                  ₹{form.receipt.remainingBalance.toLocaleString()}
                                </strong>
                              </div>
                            </div>
                            <span className={`status-badge ${form.receipt.remainingBalance > 0 ? 'pending' : 'paid'}`}>
                              {form.receipt.remainingBalance > 0 ? 'PARTIAL / INSTALLMENT' : 'FULLY PAID'}
                            </span>
                          </div>
                        ) : (
                          <>
                            {/* Per-Student Payment Method Selector */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))', gap: '8px' }}>
                              {(
                                [
                                  { id: 'UPI', label: 'UPI', icon: Smartphone, desc: 'GPay / PhonePe' },
                                  { id: 'CARD', label: 'Card', icon: CreditCard, desc: 'Debit / Credit' },
                                  { id: 'SCANNER', label: 'Scanner', icon: QrCode, desc: 'Scan QR' },
                                  { id: 'CASH', label: 'Cash', icon: Banknote, desc: 'Counter Cash' },
                                  { id: 'INSTALLMENT', label: 'Installment', icon: CalendarClock, desc: 'Partial Pay' },
                                ] as const
                              ).map((m) => {
                                const Icon = m.icon;
                                const selected = form.paymentMode === m.id;
                                return (
                                  <button
                                    key={m.id}
                                    type="button"
                                    onClick={() => updateStudentPaymentForm(item.studentId, { paymentMode: m.id })}
                                    style={{
                                      padding: '10px 8px',
                                      borderRadius: '10px',
                                      border: `1.5px solid ${selected ? '#1d4ed8' : '#e5e7eb'}`,
                                      background: selected ? '#eff6ff' : '#ffffff',
                                      color: selected ? '#1d4ed8' : '#374151',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      alignItems: 'center',
                                      gap: '3px',
                                      cursor: 'pointer',
                                      textAlign: 'center',
                                    }}
                                  >
                                    <Icon size={17} />
                                    <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{m.label}</span>
                                    <span style={{ fontSize: '0.66rem', color: selected ? '#2563eb' : '#6b7280' }}>{m.desc}</span>
                                  </button>
                                );
                              })}
                            </div>

                            {form.paymentMode === 'SCANNER' && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                                <QrCode size={42} color="#1d4ed8" />
                                <div style={{ fontSize: '0.78rem', color: '#475569' }}>
                                  <strong>Scan Hostel QR Code</strong> for {item.studentName} ({item.studentCode}) and enter UTR reference below.
                                </div>
                              </div>
                            )}

                            {form.paymentMode === 'INSTALLMENT' && (
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', alignItems: 'center' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                  <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#374151' }}>
                                    Installment Amount Paying Now (₹) *
                                  </label>
                                  <input
                                    type="number"
                                    min={1}
                                    max={item.totalAmount}
                                    value={form.amountPaying}
                                    onChange={(e) => updateStudentPaymentForm(item.studentId, { amountPaying: e.target.value })}
                                    style={inputStyle}
                                  />
                                </div>
                                <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fde68a', fontSize: '0.8rem', color: '#92400e' }}>
                                  Remaining Dues ({item.studentName}): <strong>₹{remainingDue.toLocaleString()}</strong>
                                </div>
                              </div>
                            )}

                            <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                              <div style={{ flex: 1, minWidth: '200px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#374151' }}>
                                  {form.paymentMode === 'UPI' || form.paymentMode === 'SCANNER'
                                    ? 'UPI / UTR Reference'
                                    : form.paymentMode === 'CARD'
                                    ? 'Card Auth Code'
                                    : 'Reference / Note (optional)'}
                                </label>
                                <input
                                  value={form.reference}
                                  onChange={(e) => updateStudentPaymentForm(item.studentId, { reference: e.target.value })}
                                  placeholder={`Reference for ${item.studentName}...`}
                                  style={inputStyle}
                                />
                              </div>
                              <button
                                type="button"
                                disabled={payingStudentId === item.studentId || loading}
                                onClick={() => handlePaySingleStudent(item)}
                                style={{
                                  padding: '10px 16px',
                                  borderRadius: '10px',
                                  border: '1px solid #1d4ed8',
                                  background: '#eff6ff',
                                  color: '#1d4ed8',
                                  fontWeight: 700,
                                  fontSize: '0.82rem',
                                  cursor: payingStudentId === item.studentId ? 'not-allowed' : 'pointer',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {payingStudentId === item.studentId
                                  ? 'Processing...'
                                  : `Pay ₹${payingNow.toLocaleString()} (${item.studentCode})`}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Payment Footer */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '4px', gap: '10px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setAssignStep('select');
                        setMessage(null);
                      }}
                      style={{
                        padding: '10px 16px',
                        borderRadius: '10px',
                        border: '1px solid #bfdbfe',
                        background: '#eff6ff',
                        color: '#1d4ed8',
                        fontWeight: 700,
                        fontSize: '0.875rem',
                        cursor: 'pointer',
                      }}
                    >
                      ← Back
                    </button>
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
                      {pendingPayments.every((p) => studentPaymentForms[p.studentId]?.isPaid) ? 'Close' : 'Pay Later / Skip'}
                    </button>
                  </div>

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
                      ? 'Processing Payments...'
                      : pendingPayments.every((p) => studentPaymentForms[p.studentId]?.isPaid)
                      ? 'Finish'
                      : `Pay All Remaining (₹${pendingPayments
                          .filter((p) => !studentPaymentForms[p.studentId]?.isPaid)
                          .reduce((sum, p) => {
                            const f = studentPaymentForms[p.studentId];
                            const amt =
                              f?.paymentMode === 'INSTALLMENT'
                                ? Math.min(p.totalAmount, Math.max(0, parseFloat(f.amountPaying || '0')))
                                : p.totalAmount;
                            return sum + amt;
                          }, 0)
                          .toLocaleString()})`}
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
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={() => setAssignStep('payment')}
                    style={{
                      padding: '10px 20px',
                      borderRadius: '10px',
                      border: '1px solid #bfdbfe',
                      background: '#eff6ff',
                      color: '#1d4ed8',
                      fontWeight: 700,
                      fontSize: '0.875rem',
                      cursor: 'pointer',
                    }}
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="btn btn-primary"
                    style={{ padding: '10px 28px' }}
                  >
                    Done
                  </button>
                </div>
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
                  <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Fee Difference / Upgrade Adjustment</label>
                  <select
                    value={transferFeeAdjustment}
                    onChange={(e) => setTransferFeeAdjustment(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="0">Same Contract Fee — Carry Over (₹0 extra)</option>
                    <option value="15000">Upgrade to AC Room (+₹15,000 invoice)</option>
                    <option value="30000">Add Mess Facility (+₹30,000 invoice)</option>
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Transfer Reason / Remarks</label>
                  <input value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Shifted to New 3BHK / AC Room" style={inputStyle} />
                </div>
                <button type="submit" disabled={loading} className="btn btn-primary" style={{ justifyContent: 'center', marginTop: '8px' }}>
                  {loading ? 'Processing...' : 'Confirm Shift & Update GV ID'}
                </button>
              </form>
            )}

            {activeModal === 'renew' && (
              <form onSubmit={handleRenewContract} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Select Resident Student</label>
                  <select required value={studentId} onChange={(e) => setStudentId(e.target.value)} style={inputStyle}>
                    <option value="">Choose student...</option>
                    {assignedStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.studentCode} — {s.fullName} ({s.assignedBedCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Next 10-Month Session *</label>
                    <select value={renewSessionLabel} onChange={(e) => setRenewSessionLabel(e.target.value)} style={inputStyle}>
                      <option value="2027-2028">2027-2028 (1 Aug 2027 – 31 May 2028)</option>
                      <option value="2028-2029">2028-2029 (1 Aug 2028 – 31 May 2029)</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, display: 'block', marginBottom: '4px' }}>10-Month Contract Fee (₹) *</label>
                    <input
                      type="number"
                      required
                      value={renewContractFee}
                      onChange={(e) => setRenewContractFee(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setRenewKeepSameBed(true)}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: `1.5px solid ${renewKeepSameBed ? '#1d4ed8' : '#d1d5db'}`,
                      background: renewKeepSameBed ? '#eff6ff' : '#ffffff',
                      color: renewKeepSameBed ? '#1d4ed8' : '#374151',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                    }}
                  >
                    Keep Current Bed
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenewKeepSameBed(false)}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: `1.5px solid ${!renewKeepSameBed ? '#1d4ed8' : '#d1d5db'}`,
                      background: !renewKeepSameBed ? '#eff6ff' : '#ffffff',
                      color: !renewKeepSameBed ? '#1d4ed8' : '#374151',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                    }}
                  >
                    Shift to New Room / Building
                  </button>
                </div>

                {/* Facility Options: AC & Mess */}
                <div style={{ padding: '12px 14px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1e3a8a' }}>
                      Next Session Facility Options (Auto-calculates Fee)
                    </span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569' }}>
                      Base: ₹1,50,000 • Mess: +₹30,000 • AC: +₹15,000
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px' }}>
                    <div style={{ display: 'flex', gap: '6px', background: '#ffffff', padding: '4px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setRenewWithAc(false);
                          setRenewContractFee(String(150000 + (renewWithMess ? 30000 : 0)));
                        }}
                        style={{
                          flex: 1,
                          padding: '7px 8px',
                          borderRadius: '7px',
                          border: 'none',
                          background: !renewWithAc ? '#eff6ff' : 'transparent',
                          color: !renewWithAc ? '#1d4ed8' : '#64748b',
                          fontWeight: 700,
                          fontSize: '0.74rem',
                          cursor: 'pointer',
                        }}
                      >
                        Remove AC / Non-AC
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRenewWithAc(true);
                          setRenewContractFee(String(150000 + (renewWithMess ? 30000 : 0) + 15000));
                        }}
                        style={{
                          flex: 1,
                          padding: '7px 8px',
                          borderRadius: '7px',
                          border: 'none',
                          background: renewWithAc ? '#1d4ed8' : 'transparent',
                          color: renewWithAc ? '#ffffff' : '#64748b',
                          fontWeight: 700,
                          fontSize: '0.74rem',
                          cursor: 'pointer',
                        }}
                      >
                        Upgrade to AC (+₹15k)
                      </button>
                    </div>

                    <div style={{ display: 'flex', gap: '6px', background: '#ffffff', padding: '4px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setRenewWithMess(false);
                          setRenewContractFee(String(150000 + (renewWithAc ? 15000 : 0)));
                        }}
                        style={{
                          flex: 1,
                          padding: '7px 8px',
                          borderRadius: '7px',
                          border: 'none',
                          background: !renewWithMess ? '#fef2f2' : 'transparent',
                          color: !renewWithMess ? '#dc2626' : '#64748b',
                          fontWeight: 700,
                          fontSize: '0.74rem',
                          cursor: 'pointer',
                        }}
                      >
                        Remove Mess
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRenewWithMess(true);
                          setRenewContractFee(String(150000 + 30000 + (renewWithAc ? 15000 : 0)));
                        }}
                        style={{
                          flex: 1,
                          padding: '7px 8px',
                          borderRadius: '7px',
                          border: 'none',
                          background: renewWithMess ? '#059669' : 'transparent',
                          color: renewWithMess ? '#ffffff' : '#64748b',
                          fontWeight: 700,
                          fontSize: '0.74rem',
                          cursor: 'pointer',
                        }}
                      >
                        Add Mess (+₹30k)
                      </button>
                    </div>
                  </div>
                </div>
                {!renewKeepSameBed && renderBuildingAndBedSelector(true)}

                <div style={{ padding: '12px 14px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #bfdbfe', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e3a8a' }}>
                    Booking Reservation Deposit (Minimum ₹10,000 Required)
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '0.74rem', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Booking Deposit (₹) *</label>
                      <input
                        type="number"
                        required
                        min={10000}
                        max={Number(renewContractFee) || 180000}
                        value={renewDepositAmount}
                        onChange={(e) => setRenewDepositAmount(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.74rem', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Payment Method *</label>
                      <select value={renewPaymentMode} onChange={(e) => setRenewPaymentMode(e.target.value as 'UPI' | 'CARD' | 'SCANNER' | 'CASH')} style={inputStyle}>
                        <option value="UPI">UPI</option>
                        <option value="CARD">Card</option>
                        <option value="SCANNER">QR Scanner</option>
                        <option value="CASH">Cash</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: '0.74rem', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Reference (Optional)</label>
                      <input
                        value={renewTxnRef}
                        onChange={(e) => setRenewTxnRef(e.target.value)}
                        placeholder="UTR / Receipt..."
                        style={inputStyle}
                      />
                    </div>
                  </div>
                  <div style={{ fontSize: '0.76rem', fontWeight: 600, color: Number(renewDepositAmount || 0) >= 10000 ? '#047857' : '#dc2626' }}>
                    {Number(renewDepositAmount || 0) >= 10000
                      ? `✓ Paying ₹${Number(renewDepositAmount || 0).toLocaleString()} reserves & confirms bed for ${renewSessionLabel} (Remaining balance: ₹${Math.max(0, (Number(renewContractFee) || 0) - Number(renewDepositAmount || 0)).toLocaleString()}).`
                      : 'Minimum ₹10,000 must be paid to reserve and confirm the bed for the next session.'}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || Number(renewDepositAmount || 0) < 10000}
                  className="btn btn-primary"
                  style={{ justifyContent: 'center', marginTop: '6px', opacity: Number(renewDepositAmount || 0) < 10000 ? 0.55 : 1 }}
                >
                  {loading ? 'Reserving & Confirming...' : `Pay ₹${Number(renewDepositAmount || 0).toLocaleString()} & Confirm Booking (${renewSessionLabel})`}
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
                {vacateDueBalance !== null && (
                  <div style={{ padding: '10px 12px', borderRadius: '10px', background: vacateDueBalance > 0 ? '#fffbeb' : '#ecfdf5', border: `1px solid ${vacateDueBalance > 0 ? '#fde68a' : '#a7f3d0'}`, color: vacateDueBalance > 0 ? '#92400e' : '#047857', fontSize: '0.82rem', fontWeight: 600 }}>
                    {vacateDueBalance > 0
                      ? `⚠ Remaining Dues: ₹${vacateDueBalance.toLocaleString()} pending. Portal access will be turned OFF and student moved to Past Students upon checkout.`
                      : '✓ All contract dues cleared. Bed will be freed, portal access turned OFF, and student archived in Past Students.'}
                  </div>
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Check-Out Remarks</label>
                  <input value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Completed 10-month cycle / Leaving Hostel Manager" style={inputStyle} />
                </div>
                <button type="submit" disabled={loading} className="btn btn-danger" style={{ justifyContent: 'center', marginTop: '8px' }}>
                  {loading ? 'Processing...' : 'Confirm Leaving Hostel Manager'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
