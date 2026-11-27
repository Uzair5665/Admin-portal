export type SessionStatus = 'Active' | 'Inactive';

export interface AcademicSession {
  id: string;
  name: string; // e.g., "2026-2027"
  startDate: string;
  endDate: string;
  status: SessionStatus;
  description: string;
}

export type StudentStatus = 'Active' | 'Left' | 'Transferred';
export type EnrollmentStatus = 'Active' | 'Promoted' | 'Retained' | 'Left School' | 'Transferred';

export type ParentRelation = 'Father' | 'Guardian' | 'Other';

export interface Student {
  id: string; // Permanent ID, e.g., "MSS-STU-1001"
  fullName: string;
  gender: 'Male' | 'Female' | 'Other';
  dateOfBirth: string;
  bloodGroup: string;
  photoUrl?: string;
  admissionDate: string;
  parentId?: string;
  relationToParent: ParentRelation;
  phone: string;
  email: string;
  address: string;
  emergencyContact: string;
  status: StudentStatus;
  medicalNotes?: string;
}

export interface StudentEnrollment {
  id: string;
  studentId: string;
  sessionId: string;
  classId: string;
  sectionId: string;
  rollNumber: string;
  status: EnrollmentStatus;
  enrolledDate: string;
}

export interface SectionTransferRecord {
  id: string;
  studentId: string;
  sessionId: string;
  classId: string;
  fromSectionId: string;
  toSectionId: string;
  transferDate: string;
  reason: string;
}

export interface PromotionRecord {
  id: string;
  studentId: string;
  fromSessionId: string;
  toSessionId: string;
  fromClassId: string;
  fromSectionId: string;
  fromRollNumber: string;
  toClassId: string;
  toSectionId: string;
  toRollNumber: string;
  status: 'Promoted' | 'Retained' | 'Left School' | 'Transferred';
  promotedDate: string;
  remarks: string;
}

export type ParentStatus = 'Active' | 'Inactive';

export interface Parent {
  id: string; // Unique ID, e.g., "MSS-PAR-2001"
  fullName: string;
  relation: ParentRelation;
  cnicOrId: string;
  phone: string;
  alternatePhone?: string;
  email: string;
  occupation: string;
  address: string;
  status: ParentStatus;
  hasPassword?: boolean;
  createdAt: string;
}

export type TeacherStatus = 'Active' | 'On Leave' | 'Left';
export type TeacherType = 'Class Incharge' | 'Subject Teacher' | 'Both';

export interface Teacher {
  id: string; // Unique ID, e.g., "MSS-TCH-3001"
  fullName: string;
  gender: 'Male' | 'Female' | 'Other';
  dateOfBirth: string;
  phone: string;
  email: string;
  hasPassword?: boolean;
  teacherType?: TeacherType;
  address: string;
  qualification: string;
  specialization: string;
  experienceYears: number;
  joiningDate: string;
  baseSalary: number;
  status: TeacherStatus;
  leavingDate?: string;
  leavingReason?: string;
}

export interface TeacherCredential {
  teacherId: string;
  email: string;
  password: string;
  updatedAt: string;
}

export interface TeacherAssignment {
  id: string;
  sessionId: string;
  teacherId: string;
  subjectId: string;
  classId: string;
  sectionId: string;
  assignedDate: string;
}

export interface TeacherSalaryRecord {
  id: string;
  sessionId: string;
  teacherId: string;
  month: string; // e.g., "2025-10"
  baseSalary: number;
  allowances: number;
  deductions: number;
  netSalary: number;
  status: 'Paid' | 'Pending';
  paidDate?: string;
  paymentMethod?: string;
}

export interface TeacherEmploymentEvent {
  id: string;
  teacherId: string;
  sessionId: string;
  date: string;
  eventType: 'Joined' | 'Status Change' | 'Promotion' | 'Salary Revision' | 'Leave' | 'Left';
  description: string;
}

export interface SchoolClass {
  id: string;
  sessionId: string;
  name: string;
  numericLevel: number;
  monthlyFee: number;
  subjectIds: string[];
  description: string;
}

export interface Section {
  id: string;
  sessionId: string;
  classId: string;
  name: string;
  roomNumber: string;
  capacity: number;
  classTeacherId?: string;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  department: string;
  type: 'Core' | 'Elective';
  defaultMaxMarks: number;
  defaultPassMarks?: number;
  description: string;
  status?: 'Active' | 'Inactive';
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Leave';

export interface StudentAttendanceRecord {
  id: string;
  sessionId: string;
  studentId: string;
  classId: string;
  sectionId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  remarks?: string;
}

export interface TeacherAttendanceRecord {
  id: string;
  sessionId: string;
  teacherId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  checkInTime?: string;
  remarks?: string;
}

export interface FeeStructure {
  id: string;
  sessionId: string;
  classId: string;
  tuitionFee: number;
  admissionFee: number;
  examFee: number;
  libraryFee: number;
  sportsLabFee: number;
  dueDayOfMonth: number;
}

export interface FeePaymentEntry {
  id: string;
  amount: number;
  date: string;
  method: 'Cash' | 'Bank Transfer' | 'Online' | 'Cheque' | 'Card';
  receiptNumber: string;
  transactionNumber?: string;
  note?: string;
}

export type FeeStatus = 'Paid' | 'Partial' | 'Partially Paid' | 'Pending' | 'Unpaid' | 'Overdue';

export interface FeeChallan {
  id: string;
  challanNumber: string;
  sessionId: string;
  studentId: string;
  classId: string;
  sectionId: string;
  feeType?: string;
  description?: string;
  month: string; // e.g., "November 2025"
  issueDate: string;
  dueDate: string;
  tuitionAmount: number;
  otherCharges: number;
  discount: number;
  fine: number;
  totalAmount: number;
  paidAmount: number;
  status: FeeStatus;
  payments: FeePaymentEntry[];
}

export interface ExamSubjectConfig {
  subjectId: string;
  maxMarks: number;
  passMarks?: number;
  examDate: string;
}

export interface SubjectFullMarksConfig {
  id: string;
  sessionId: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  fullMarks: number;
  updatedAt: string;
}

export interface Exam {
  id: string;
  sessionId: string;
  name: string;
  term: 'First Term' | 'Mid Term' | 'Final Term' | 'Monthly Test';
  startDate: string;
  endDate: string;
  classIds: string[];
  subjects: ExamSubjectConfig[];
  status: 'Scheduled' | 'Ongoing' | 'Completed' | 'Published';
}

export interface ExamMarkRecord {
  id: string;
  sessionId: string;
  examId: string;
  studentId: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  obtainedMarks: number;
  maxMarks: number;
  remarks?: string;
}

export type Weekday = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';

export interface TimetableEntry {
  id: string;
  sessionId: string;
  classId: string;
  sectionId: string;
  day: Weekday;
  periodNumber: number;
  startTime: string; // HH:MM
  endTime: string;   // HH:MM
  subjectId: string;
  teacherId: string;
  room: string;
}

export type NoticeCategory = 'General' | 'Academic' | 'Examination' | 'Fee' | 'Holiday' | 'Events';
export type NoticeAudience = 'All' | 'Teachers' | 'Parents' | 'Students';
export type NoticeStatus = 'Published' | 'Unpublished';

export interface Notice {
  id: string;
  sessionId: string;
  title: string;
  category: NoticeCategory;
  audience: NoticeAudience;
  content: string;
  publishDate: string;
  status: NoticeStatus;
  createdBy: string;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  module: string;
  action: string;
  actor: string;
}

export interface SchoolSettings {
  schoolName: 'Master School System'; // Enforced constant
  schoolLogo: string;
  tagline: string;
  phone: string;
  secondaryPhone: string;
  email: string;
  website: string;
  address: string;
  city: string;
  principalName: string;
  establishedYear: string;
  academicSettings: {
    defaultWorkingDays: number;
    defaultPassPercentage: number;
    defaultSectionCapacity: number;
    rollNumberPrefix: string;
    autoGenerateStudentId: boolean;
  };
  feeSettings: {
    currencySymbol: string;
    lateFeePerDay: number;
    graceDays: number;
    challanPrefix: string;
  };
  examSettings: {
    gradeAPlusMin: number;
    gradeAMin: number;
    gradeBMin: number;
    gradeCMin: number;
    gradeDMin: number;
  };
  attendanceSettings: {
    schoolStartTime: string;
    lateAfterMinutes: number;
    minimumAttendancePercent: number;
  };
  adminProfile: {
    name: string;
    email: string;
    role: string;
  };
  uiPreferences: {
    darkMode: boolean;
    compactTables: boolean;
    showBreadcrumbs: boolean;
  };
}
