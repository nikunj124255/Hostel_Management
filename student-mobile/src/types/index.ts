export interface StudentProfile {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
}

export interface StudentBedInfo {
  bedCode: string;
  roomNumber: string;
  buildingName: string;
  monthlyRent: number;
}

export interface RentInvoice {
  id: string;
  invoiceNumber: string;
  billingMonth: number;
  billingYear: number;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  dueDate: string;
  status: string;
}

export interface ServiceRequest {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  createdAt: string;
  resolutionNotes?: string;
}

export interface MessMenuItem {
  day: string;
  mealType: string;
  items: string;
  timing: string;
}
