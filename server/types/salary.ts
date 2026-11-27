export type PaymentStatus = 'Pending' | 'Partially Paid' | 'Paid';
export type PayrollStatus = 'Draft' | 'Finalized';

export interface TeacherRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  specialization: string;
  qualification: string;
  baseSalary: number;
  joiningDate: string;
  status: string;
  updatedAt: string;
}

export interface SalaryStructureRecord {
  id: string;
  teacherId: string;
  employeeId: string;
  teacherName: string;
  designation: string;
  basicSalary: number;
  effectiveFrom: string;
  notes: string;
  totalAllowances: number;
  totalDeductions: number;
  estimatedNetSalary: number;
  createdAt: string;
  updatedAt: string;
}

export interface AllowanceItemRecord {
  id: string;
  teacherId: string;
  salaryStructureId: string;
  name: string;
  amount: number;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeductionItemRecord {
  id: string;
  teacherId: string;
  salaryStructureId: string;
  name: string;
  amount: number;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface SalaryComponentSnapshot {
  name: string;
  amount: number;
  description: string;
}

export interface MonthlyPayrollRecord {
  id: string;
  teacherId: string;
  employeeId: string;
  teacherName: string;
  designation: string;
  month: number;
  year: number;
  basicSalary: number;
  totalAllowances: number;
  allowancesSnapshot: SalaryComponentSnapshot[];
  bonus: number;
  totalDeductions: number;
  deductionsSnapshot: SalaryComponentSnapshot[];
  netSalary: number;
  amountPaid: number;
  remainingBalance: number;
  paymentStatus: PaymentStatus;
  payrollStatus: PayrollStatus;
  lastPaymentDate: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SalaryPaymentRecord {
  id: string;
  payrollId: string;
  teacherId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  referenceNumber: string;
  notes: string;
  createdBy: string;
  createdAt: string;
}

export interface SalaryDashboardSummary {
  month: number | null;
  year: number | null;
  totalTeachers: number;
  configuredTeachers: number;
  totalMonthlySalary: number;
  totalSalaryPaid: number;
  totalSalaryPending: number;
  totalAllowances: number;
  totalDeductions: number;
  totalBonuses: number;
  payrollCount: number;
  paidCount: number;
  partialCount: number;
  pendingCount: number;
}
