export interface UserProfile {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'ADMIN' | 'SUPERVISOR' | 'MESS_INCHARGE' | 'WARDEN' | 'STUDENT';
  assignedBuildingIds: string[];
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  user: UserProfile;
}

export interface OccupancyStats {
  totalRooms: number;
  totalBeds: number;
  occupiedBeds: number;
  availableBeds: number;
  maintenanceBeds: number;
  blockedBeds: number;
  occupancyPercentage: number;
}

export interface Bed {
  id: string;
  roomId: string;
  bedCode: string;
  bedNumber: string;
  status: 'AVAILABLE' | 'OCCUPIED' | 'MAINTENANCE' | 'BLOCKED';
  currentStudentId?: string;
  currentStudentName?: string;
  currentStudentRollNumber?: string;
}

export interface RoomMap {
  roomId: string;
  roomNumber: string;
  capacity: number;
  roomType: string;
  monthlyRent: number;
  status: 'AVAILABLE' | 'PARTIALLY_OCCUPIED' | 'FULLY_OCCUPIED' | 'MAINTENANCE';
  beds: Bed[];
}

export interface FloorMap {
  floorId: string;
  floorNumber: number;
  floorName: string;
  rooms: RoomMap[];
}

export interface BuildingMap {
  buildingId: string;
  buildingName: string;
  buildingCode: string;
  stats: OccupancyStats;
  floors: FloorMap[];
}

export interface Hostel {
  id: string;
  name: string;
  address: string;
  contactPhone: string;
  contactEmail: string;
  totalBuildings: number;
  totalRooms: number;
  totalBeds: number;
  occupiedBeds: number;
  occupancyPercentage: number;
}

export interface Building {
  id: string;
  hostelId: string;
  name: string;
  code: string;
  totalFloors: number;
  isActive: boolean;
  totalRooms: number;
  totalBeds: number;
  occupiedBeds: number;
  availableBeds: number;
  maintenanceBeds: number;
  occupancyPercentage: number;
  buildingType?: 'HOSTEL' | 'PG' | 'FLAT';
  hasMess?: boolean;
  photoUrl?: string | null;
  roomPhotos?: string[];
  wardenName?: string | null;
  wardenPhone?: string | null;
  wardenEmail?: string | null;
  totalBlocks?: number;
}

export interface RentInvoice {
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
  status: 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE' | 'CANCELLED';
  invoiceNumber: string;
}

export interface BillingSummary {
  totalBilled: number;
  totalCollected: number;
  totalPending: number;
  totalOverdue: number;
  totalInvoicesCount: number;
  paidInvoicesCount: number;
  overdueInvoicesCount: number;
}

export interface ServiceRequest {
  id: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  buildingId: string;
  buildingName: string;
  roomId: string;
  roomNumber: string;
  category: string;
  priority: string;
  status: 'SUBMITTED' | 'ASSIGNED' | 'IN_PROGRESS' | 'WAITING' | 'RESOLVED' | 'CLOSED' | 'REJECTED';
  title: string;
  description: string;
  attachmentUrl?: string;
  assignedToUserId?: string;
  resolutionNotes?: string;
  createdAt: string;
  resolvedAt?: string;
}
