import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { INITIAL_SEED_DATA, SchoolDatabase } from '../data/seedData';
import {
  AcademicSession,
  Exam,
  ExamMarkRecord,
  FeeChallan,
  FeePaymentEntry,
  FeeStructure,
  Notice,
  Parent,
  ParentRelation,
  ParentStatus,
  PromotionRecord,
  SchoolClass,
  SchoolSettings,
  Section,
  SectionTransferRecord,
  SessionStatus,
  Student,
  StudentEnrollment,
  Subject,
  SubjectFullMarksConfig,
  Teacher,
  TeacherAssignment,
  TeacherCredential,
  TeacherSalaryRecord,
  TeacherStatus,
  TimetableEntry,
} from '../types/school';
import { OFFICIAL_SCHOOL_LOGO, OFFICIAL_SCHOOL_NAME } from '../utils/exportPrint';

const DB_STORAGE_KEY = 'mss_admin_portal_db_v1';
const AUTH_STORAGE_KEY = 'mss_admin_auth_v2';
const LEGACY_AUTH_STORAGE_KEY = 'mss_admin_demo_auth_v1';
const ADMIN_PWD_STORAGE_KEY = 'mss_admin_demo_pwd_v1';
const TEACHER_CREDENTIALS_STORAGE_KEY = 'mss_teacher_credentials_v1';
const SESSIONS_FILTER_STORAGE_KEY = 'mss_sessions_page_filter_v1';
const DEMO_ADMIN_EMAIL = 'admin@test.com';
const DEMO_ADMIN_PASSWORD = '123456';

function loadTeacherCredentials(): Record<string, TeacherCredential> {
  try {
    const raw = localStorage.getItem(TEACHER_CREDENTIALS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, TeacherCredential>;
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return {};
}

function saveTeacherCredential(cred: TeacherCredential): boolean {
  try {
    const current = loadTeacherCredentials();
    current[cred.teacherId] = cred;
    localStorage.setItem(TEACHER_CREDENTIALS_STORAGE_KEY, JSON.stringify(current));
    return true;
  } catch {
    return false;
  }
}

export interface AuthState {
  isAuthenticated: boolean;
  role: 'admin' | null;
  email: string;
  name: string;
}

interface ActionResult {
  ok: boolean;
  message: string;
}

interface SchoolContextValue {
  db: SchoolDatabase;
  auth: AuthState;
  activeSession: AcademicSession | undefined;
  selectedSessionId: string;
  selectedSession: AcademicSession;
  isSelectedSessionReadOnly: boolean;
  isSessionLocked: (sessionId: string) => boolean;
  setSelectedSessionId: (id: string) => void;
  sessionsPageFilter: string;
  setSessionsPageFilter: (value: string) => void;
  login: (email: string, password: string) => Promise<ActionResult>;
  verifyAdminRecoveryEmail: (email: string) => ActionResult;
  resetAdminPasswordByEmail: (email: string, newPassword: string, confirmPassword: string) => Promise<ActionResult>;
  logout: () => void;
  resetDemoData: () => void;

  // Sessions (Module 8)
  addSession: (session: Omit<AcademicSession, 'id'>) => ActionResult;
  updateSession: (session: AcademicSession) => ActionResult;
  deleteSession: (sessionId: string) => ActionResult;
  setActiveSession: (sessionId: string) => ActionResult;
  deactivateSession: (sessionId: string) => ActionResult;
  changeSessionStatus: (sessionId: string, status: SessionStatus) => ActionResult;

  // Students (Module 2)
  generateNextStudentId: () => string;
  addStudent: (
    student: Omit<Student, 'id'>,
    enrollment: { sessionId: string; classId: string; sectionId: string; rollNumber: string }
  ) => ActionResult & { studentId?: string };
  updateStudent: (
    student: Student,
    enrollmentUpdate?: { enrollmentId: string; classId: string; sectionId: string; rollNumber: string },
    newSessionEnrollment?: { sessionId: string; classId: string; sectionId: string; rollNumber: string }
  ) => ActionResult;
  markStudentLeft: (studentId: string) => ActionResult;

  // Parents (Module 3)
  generateNextParentId: () => string;
  addParent: (
    parent: Omit<Parent, 'id' | 'createdAt' | 'hasPassword' | 'status'> & { status?: ParentStatus },
    linkedStudentIds?: string[],
    credentials?: { password: string; confirmPassword: string }
  ) => ActionResult & { parentId?: string };
  updateParent: (
    parent: Parent,
    linkedStudentIds?: string[],
    credentials?: { password?: string; confirmPassword?: string }
  ) => ActionResult;
  updateParentStatus: (parentId: string, status: ParentStatus) => ActionResult;
  deleteParent: (parentId: string) => ActionResult;
  linkStudentToParent: (studentId: string, parentId: string, relation: ParentRelation) => ActionResult;
  linkStudentsToParent: (studentIds: string[], parentId: string, relation: ParentRelation) => ActionResult;
  unlinkStudentFromParent: (studentId: string) => ActionResult;

  // Teachers (Module 4)
  generateNextTeacherId: () => string;
  addTeacher: (
    teacher: Omit<Teacher, 'id' | 'hasPassword'>,
    initialAssignments?: Omit<TeacherAssignment, 'id' | 'teacherId' | 'assignedDate'>[],
    credentials?: { password: string; confirmPassword?: string },
    classIncharge?: { sessionId: string; classId: string; sectionId: string } | null
  ) => ActionResult & { teacherId?: string };
  updateTeacher: (
    teacher: Teacher,
    credentials?: { password?: string; confirmPassword?: string },
    assignmentSync?: {
      classIncharge?: { sessionId: string; classId: string; sectionId: string } | null;
      subjectAssignments?: Omit<TeacherAssignment, 'id' | 'teacherId' | 'assignedDate'>[];
    }
  ) => ActionResult;
  changeTeacherStatus: (teacherId: string, status: TeacherStatus, reason?: string) => ActionResult;
  addTeacherAssignment: (assignment: Omit<TeacherAssignment, 'id' | 'assignedDate'>) => ActionResult;
  removeTeacherAssignment: (assignmentId: string) => ActionResult;
  addTeacherSalary: (salary: Omit<TeacherSalaryRecord, 'id'>) => ActionResult;
  markSalaryPaid: (salaryId: string, method: string) => ActionResult;

  // Classes (Module 5)
  addClass: (cls: Omit<SchoolClass, 'id'>) => ActionResult;
  updateClass: (cls: SchoolClass) => ActionResult;

  // Sections (Module 6)
  addSection: (section: Omit<Section, 'id'>) => ActionResult;
  updateSection: (section: Section) => ActionResult;
  transferStudentSection: (
    studentId: string,
    sessionId: string,
    toSectionId: string,
    reason: string,
    newRollNumber?: string
  ) => ActionResult;

  // Subjects (Module 7)
  addSubject: (subject: Omit<Subject, 'id'>, assignClassIds?: string[]) => ActionResult;
  updateSubject: (subject: Subject, assignClassIds?: string[]) => ActionResult;
  deleteSubject: (subjectId: string) => ActionResult;
  saveSubjectAssignment: (payload: {
    name: string;
    code: string;
    description: string;
    department: string;
    type: 'Core' | 'Elective';
    defaultMaxMarks: number;
    defaultPassMarks?: number;
    status: 'Active' | 'Inactive';
    sessionId: string;
    classId: string;
    sectionId: string;
    teacherId: string;
  }) => ActionResult;
  updateSubjectWithAssignment: (payload: {
    subject: Subject;
    assignmentId: string | null;
    sessionId: string;
    classId: string;
    sectionId: string;
    teacherId: string;
  }) => ActionResult;
  deleteSubjectAssignment: (subjectId: string, assignmentId: string | null) => ActionResult;

  // Promotions (Module 9)
  promoteStudents: (params: {
    fromSessionId: string;
    toSessionId: string;
    items: {
      studentId: string;
      fromClassId: string;
      fromSectionId: string;
      fromRollNumber: string;
      toClassId: string;
      toSectionId: string;
      toRollNumber: string;
      status: PromotionRecord['status'];
      remarks: string;
    }[];
  }) => ActionResult;

  // Fees (Module 11)
  saveFeeStructure: (structure: Omit<FeeStructure, 'id'> & { id?: string }) => ActionResult;
  generateFeeChallan: (
    challan: Omit<FeeChallan, 'id' | 'challanNumber' | 'payments' | 'paidAmount' | 'status'>
  ) => ActionResult & { challan?: FeeChallan };
  recordFeePayment: (
    challanId: string,
    payment: Omit<FeePaymentEntry, 'id' | 'receiptNumber'> & { receiptNumber?: string }
  ) => ActionResult & { updatedChallan?: FeeChallan; paymentEntry?: FeePaymentEntry };
  updateChallanAdjustments: (challanId: string, discount: number, fine: number) => ActionResult;

  // Exams & Results (Module 12)
  addExam: (exam: Omit<Exam, 'id'>) => ActionResult;
  updateExam: (exam: Exam) => ActionResult;
  deleteExam: (examId: string) => ActionResult;
  saveExamMarks: (records: Omit<ExamMarkRecord, 'id'>[]) => ActionResult;
  saveSubjectFullMarks: (payload: {
    sessionId: string;
    classId: string;
    sectionId: string;
    subjectId: string;
    fullMarks: number;
  }) => ActionResult;
  deleteSubjectFullMarks: (configId: string) => ActionResult;

  // Timetable (Module 13)
  addTimetableEntry: (entry: Omit<TimetableEntry, 'id'>) => ActionResult;
  updateTimetableEntry: (entry: TimetableEntry) => ActionResult;
  deleteTimetableEntry: (entryId: string) => ActionResult;

  // Notices (Module 14)
  addNotice: (notice: Omit<Notice, 'id' | 'createdAt'>) => ActionResult;
  updateNotice: (notice: Notice) => ActionResult;
  deleteNotice: (noticeId: string) => ActionResult;
  toggleNoticePublish: (noticeId: string) => ActionResult;

  // Settings (Module 16)
  updateSettings: (settings: SchoolSettings) => ActionResult;
  changeAdminPassword: (currentPassword: string, newPassword: string) => Promise<ActionResult>;
}

const SchoolContext = createContext<SchoolContextValue | null>(null);

function normalizeRelation(raw: unknown): ParentRelation {
  if (raw === 'Father' || raw === 'Guardian' || raw === 'Other') return raw;
  return 'Guardian';
}

function normalizeSessionStatus(raw: unknown): SessionStatus {
  return raw === 'Active' ? 'Active' : 'Inactive';
}

function loadInitialDb(): SchoolDatabase {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SchoolDatabase;
      if (parsed && Array.isArray(parsed.sessions) && Array.isArray(parsed.students)) {
        let activeSeen = false;
        parsed.sessions = parsed.sessions.map((ses) => {
          const normalized = normalizeSessionStatus(ses.status);
          if (normalized === 'Active') {
            if (activeSeen) {
              return { ...ses, status: 'Inactive' as SessionStatus };
            }
            activeSeen = true;
          }
          return {
            ...ses,
            status: normalized,
            description: ses.description || '',
          };
        });
        if (Array.isArray(parsed.parents)) {
          parsed.parents = parsed.parents.map((p) => {
            const legacy = p as unknown as Record<string, unknown>;
            const migratedName =
              (typeof legacy.fullName === 'string' && legacy.fullName) ||
              (typeof legacy.guardianName === 'string' && legacy.guardianName) ||
              (typeof legacy.fatherName === 'string' && legacy.fatherName) ||
              'Parent';
            return {
              id: p.id,
              fullName: migratedName,
              relation: normalizeRelation(legacy.relation),
              cnicOrId: p.cnicOrId || '',
              phone: p.phone || '',
              alternatePhone: p.alternatePhone,
              email: p.email || '',
              occupation: p.occupation || '',
              address: p.address || '',
              status: p.status === 'Inactive' ? ('Inactive' as ParentStatus) : ('Active' as ParentStatus),
              hasPassword: Boolean(p.hasPassword),
              createdAt: p.createdAt || new Date().toISOString().slice(0, 10),
            };
          });
        }
        parsed.students = parsed.students.map((s) => {
          const legacy = s as unknown as Record<string, unknown>;
          return {
            ...s,
            relationToParent: normalizeRelation(legacy.relationToParent),
          };
        });
        const rawAdmin = {
          ...INITIAL_SEED_DATA.settings.adminProfile,
          ...(parsed.settings?.adminProfile || {}),
        } as Record<string, unknown>;
        delete rawAdmin.passwordDemo;
        parsed.settings = {
          ...INITIAL_SEED_DATA.settings,
          ...parsed.settings,
          schoolName: OFFICIAL_SCHOOL_NAME,
          schoolLogo: OFFICIAL_SCHOOL_LOGO,
          adminProfile: rawAdmin as SchoolSettings['adminProfile'],
        };
        parsed.subjectFullMarks = Array.isArray(parsed.subjectFullMarks) ? parsed.subjectFullMarks : [];
        return parsed;
      }
    }
  } catch {
    // Fallback to seed data
  }
  return INITIAL_SEED_DATA;
}

const EMPTY_AUTH: AuthState = {
  isAuthenticated: false,
  role: null,
  email: '',
  name: '',
};

const FALLBACK_SESSION: AcademicSession = {
  id: '',
  name: 'No Session',
  startDate: '',
  endDate: '',
  status: 'Inactive',
  description: '',
};

function loadInitialAuth(): AuthState {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AuthState;
      if (parsed && parsed.isAuthenticated && parsed.role === 'admin' && parsed.email) {
        return parsed;
      }
    }
  } catch {
    // Fallback to unauthenticated state
  }
  return EMPTY_AUTH;
}

export const SchoolProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<SchoolDatabase>(() => loadInitialDb());
  const [auth, setAuth] = useState<AuthState>(() => loadInitialAuth());

  const activeSession = useMemo(() => {
    return db.sessions.find((s) => s.status === 'Active');
  }, [db.sessions]);

  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    () => (db.sessions.find((s) => s.status === 'Active') || db.sessions[0])?.id || ''
  );

  const [sessionsPageFilter, setSessionsPageFilter] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(SESSIONS_FILTER_STORAGE_KEY);
      if (saved && (saved === 'ALL' || db.sessions.some((s) => s.id === saved))) {
        return saved;
      }
    } catch {
      // Ignore storage error
    }
    return 'ALL';
  });

  useEffect(() => {
    if (sessionsPageFilter !== 'ALL' && !db.sessions.some((s) => s.id === sessionsPageFilter)) {
      setSessionsPageFilter('ALL');
    }
  }, [db.sessions, sessionsPageFilter]);

  useEffect(() => {
    try {
      localStorage.setItem(SESSIONS_FILTER_STORAGE_KEY, sessionsPageFilter);
    } catch {
      // Ignore storage error
    }
  }, [sessionsPageFilter]);

  const selectedSession = useMemo(() => {
    return db.sessions.find((s) => s.id === selectedSessionId) || activeSession || db.sessions[0] || FALLBACK_SESSION;
  }, [db.sessions, selectedSessionId, activeSession]);

  const isSessionLocked = useCallback(
    (sessionId: string) => {
      const ses = db.sessions.find((s) => s.id === sessionId);
      if (!ses || ses.status === 'Active') return false;
      const currentActive = db.sessions.find((s) => s.status === 'Active');
      if (!currentActive) return false;
      return Boolean(ses.endDate && currentActive.startDate && ses.endDate < currentActive.startDate);
    },
    [db.sessions]
  );

  const isSelectedSessionReadOnly = selectedSession.id ? isSessionLocked(selectedSession.id) : false;

  useEffect(() => {
    try {
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore quota errors
    }
  }, [db]);

  useEffect(() => {
    if (db.settings.uiPreferences.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [db.settings.uiPreferences.darkMode]);

  const logActivity = useCallback((module: string, action: string, prev: SchoolDatabase): SchoolDatabase['activityLogs'] => {
    const now = new Date();
    const ts = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
    const newLog = {
      id: `ACT-${Date.now()}`,
      timestamp: ts,
      module,
      action,
      actor: prev.settings.adminProfile.name || 'Admin',
    };
    return [newLog, ...prev.activityLogs].slice(0, 25);
  }, []);

  useEffect(() => {
    try {
      if (auth.isAuthenticated) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
      } else {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [auth]);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === AUTH_STORAGE_KEY) {
        setAuth(loadInitialAuth());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Auth (100% Frontend Demo Auth with LocalStorage persistence)
  const login = useCallback(
    async (email: string, password: string): Promise<ActionResult> => {
      const normalized = email.trim().toLowerCase();
      const configuredEmail = (db.settings.adminProfile.email || DEMO_ADMIN_EMAIL).trim().toLowerCase();
      let storedPassword = DEMO_ADMIN_PASSWORD;
      try {
        storedPassword = localStorage.getItem(ADMIN_PWD_STORAGE_KEY) || DEMO_ADMIN_PASSWORD;
      } catch {
        storedPassword = DEMO_ADMIN_PASSWORD;
      }

      const emailMatches = normalized === DEMO_ADMIN_EMAIL || normalized === configuredEmail;
      if (!emailMatches || password !== storedPassword) {
        return { ok: false, message: 'Invalid administrator email or password.' };
      }

      const adminName = db.settings.adminProfile.name || 'Principal Administrator';
      const nextAuth: AuthState = {
        isAuthenticated: true,
        role: 'admin',
        email: normalized,
        name: adminName,
      };
      try {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextAuth));
      } catch {
        // Ignore storage errors
      }
      setAuth(nextAuth);
      setDb((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          adminProfile: {
            ...prev.settings.adminProfile,
            email: normalized,
            name: adminName,
          },
        },
        activityLogs: logActivity('Authentication', `Signed in as ${normalized}.`, prev),
      }));
      return { ok: true, message: 'Signed in to Master School System Admin Portal.' };
    },
    [db.settings.adminProfile.email, db.settings.adminProfile.name, logActivity]
  );

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setAuth(EMPTY_AUTH);
  }, []);

  const resetDemoData = useCallback(() => {
    setDb(INITIAL_SEED_DATA);
    try {
      localStorage.removeItem(ADMIN_PWD_STORAGE_KEY);
      localStorage.removeItem(TEACHER_CREDENTIALS_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    const active = INITIAL_SEED_DATA.sessions.find((s) => s.status === 'Active') || INITIAL_SEED_DATA.sessions[0];
    setSelectedSessionId(active?.id || '');
    setSessionsPageFilter('ALL');
  }, []);

  // Module 8: Academic Sessions (Frontend State + LocalStorage)
  const addSession = useCallback(
    (session: Omit<AcademicSession, 'id'>): ActionResult => {
      const trimmedName = session.name.trim();
      if (!trimmedName || !session.startDate || !session.endDate) {
        return { ok: false, message: 'Session name, start date, and end date are required.' };
      }
      if (session.endDate <= session.startDate) {
        return { ok: false, message: 'End date must be later than start date.' };
      }
      if (db.sessions.some((s) => s.name.trim().toLowerCase() === trimmedName.toLowerCase())) {
        return { ok: false, message: `Academic session "${trimmedName}" already exists.` };
      }

      const newSession: AcademicSession = {
        id: `SES-${Date.now()}`,
        name: trimmedName,
        startDate: session.startDate,
        endDate: session.endDate,
        status: session.status === 'Active' ? 'Active' : 'Inactive',
        description: session.description?.trim() || '',
      };

      setDb((prev) => {
        const updatedSessions =
          newSession.status === 'Active'
            ? prev.sessions.map((s) => (s.status === 'Active' ? { ...s, status: 'Inactive' as SessionStatus } : s))
            : prev.sessions;
        return {
          ...prev,
          sessions: [...updatedSessions, newSession],
          activityLogs: logActivity('Sessions', `Created academic session ${newSession.name} (${newSession.status}).`, prev),
        };
      });
      if (newSession.status === 'Active') {
        setSelectedSessionId(newSession.id);
      }
      return { ok: true, message: `Session ${trimmedName} created successfully.` };
    },
    [db.sessions, logActivity]
  );

  const updateSession = useCallback(
    (session: AcademicSession): ActionResult => {
      const existing = db.sessions.find((s) => s.id === session.id);
      if (!existing) return { ok: false, message: 'Session not found.' };
      const trimmedName = session.name.trim();
      if (!trimmedName || !session.startDate || !session.endDate) {
        return { ok: false, message: 'Session name, start date, and end date are required.' };
      }
      if (session.endDate <= session.startDate) {
        return { ok: false, message: 'End date must be later than start date.' };
      }
      if (db.sessions.some((s) => s.id !== session.id && s.name.trim().toLowerCase() === trimmedName.toLowerCase())) {
        return { ok: false, message: `Another academic session named "${trimmedName}" already exists.` };
      }

      const nextStatus: SessionStatus = session.status === 'Active' ? 'Active' : 'Inactive';
      const updated: AcademicSession = {
        ...session,
        name: trimmedName,
        status: nextStatus,
        description: session.description?.trim() || '',
      };

      setDb((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => {
          if (s.id === updated.id) return updated;
          if (nextStatus === 'Active' && s.status === 'Active') return { ...s, status: 'Inactive' as SessionStatus };
          return s;
        }),
        activityLogs: logActivity('Sessions', `Updated academic session ${updated.name} (${updated.status}).`, prev),
      }));
      if (nextStatus === 'Active') {
        setSelectedSessionId(updated.id);
      }
      return { ok: true, message: `Session ${updated.name} updated successfully.` };
    },
    [db.sessions, logActivity]
  );

  const setActiveSession = useCallback(
    (sessionId: string): ActionResult => {
      const target = db.sessions.find((s) => s.id === sessionId);
      if (!target) return { ok: false, message: 'Session not found.' };
      if (target.status === 'Active') {
        return { ok: true, message: `${target.name} is already the active academic session.` };
      }
      setDb((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.id === sessionId ? { ...s, status: 'Active' } : { ...s, status: 'Inactive' }
        ),
        activityLogs: logActivity(
          'Sessions',
          `Activated session ${target.name}; previous active session set to Inactive with all records preserved.`,
          prev
        ),
      }));
      setSelectedSessionId(sessionId);
      return { ok: true, message: `${target.name} is now the active academic session.` };
    },
    [db.sessions, logActivity]
  );

  const deactivateSession = useCallback(
    (sessionId: string): ActionResult => {
      const target = db.sessions.find((s) => s.id === sessionId);
      if (!target) return { ok: false, message: 'Session not found.' };
      if (target.status === 'Inactive') {
        return { ok: true, message: `Session ${target.name} is already Inactive.` };
      }
      setDb((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => (s.id === sessionId ? { ...s, status: 'Inactive' } : s)),
        activityLogs: logActivity('Sessions', `Deactivated session ${target.name}.`, prev),
      }));
      return { ok: true, message: `Session ${target.name} has been deactivated.` };
    },
    [db.sessions, logActivity]
  );

  const changeSessionStatus = useCallback(
    (sessionId: string, status: SessionStatus): ActionResult => {
      return status === 'Active' ? setActiveSession(sessionId) : deactivateSession(sessionId);
    },
    [setActiveSession, deactivateSession]
  );

  const deleteSession = useCallback(
    (sessionId: string): ActionResult => {
      const target = db.sessions.find((s) => s.id === sessionId);
      if (!target) return { ok: false, message: 'Session not found.' };
      if (target.status === 'Active') {
        return {
          ok: false,
          message: `Cannot delete active session "${target.name}". Deactivate it or activate another session first.`,
        };
      }

      const linkedRecordsCount =
        db.enrollments.filter((e) => e.sessionId === sessionId).length +
        db.studentAttendance.filter((a) => a.sessionId === sessionId).length +
        db.teacherAttendance.filter((a) => a.sessionId === sessionId).length +
        db.feeChallans.filter((c) => c.sessionId === sessionId).length +
        db.exams.filter((e) => e.sessionId === sessionId).length +
        db.examMarks.filter((m) => m.sessionId === sessionId).length +
        db.promotions.filter((p) => p.fromSessionId === sessionId || p.toSessionId === sessionId).length;

      if (linkedRecordsCount > 0) {
        return {
          ok: false,
          message: `Cannot delete session "${target.name}" because ${linkedRecordsCount} historical student, attendance, fee, exam, or promotion record(s) belong to it.`,
        };
      }

      const remaining = db.sessions.filter((s) => s.id !== sessionId);
      setDb((prev) => ({
        ...prev,
        sessions: prev.sessions.filter((s) => s.id !== sessionId),
        classes: prev.classes.filter((c) => c.sessionId !== sessionId),
        sections: prev.sections.filter((s) => s.sessionId !== sessionId),
        feeStructures: prev.feeStructures.filter((f) => f.sessionId !== sessionId),
        subjectFullMarks: prev.subjectFullMarks.filter((f) => f.sessionId !== sessionId),
        activityLogs: logActivity('Sessions', `Deleted academic session ${target.name}.`, prev),
      }));

      if (selectedSessionId === sessionId) {
        const nextSelected = remaining.find((s) => s.status === 'Active') || remaining[0];
        setSelectedSessionId(nextSelected?.id || '');
      }
      return { ok: true, message: `Session ${target.name} deleted successfully.` };
    },
    [
      db.sessions,
      db.enrollments,
      db.studentAttendance,
      db.teacherAttendance,
      db.feeChallans,
      db.exams,
      db.examMarks,
      db.promotions,
      selectedSessionId,
      logActivity,
    ]
  );

  // Module 2: Students
  const generateNextStudentId = useCallback(() => {
    const nums = db.students
      .map((s) => {
        const m = s.id.match(/(\d+)$/);
        return m ? parseInt(m[1], 10) : 1000;
      })
      .filter((n) => !Number.isNaN(n));
    const maxNum = nums.length > 0 ? Math.max(...nums) : 1000;
    return `MSS-STU-${maxNum + 1}`;
  }, [db.students]);

  const addStudent = useCallback(
    (
      studentData: Omit<Student, 'id'>,
      enrollmentData: { sessionId: string; classId: string; sectionId: string; rollNumber: string }
    ): ActionResult & { studentId?: string } => {
      if (!enrollmentData.sessionId || !db.sessions.some((s) => s.id === enrollmentData.sessionId)) {
        return { ok: false, message: 'Please select a valid academic session.' };
      }
      if (isSessionLocked(enrollmentData.sessionId)) {
        return { ok: false, message: 'Cannot enroll a student in a historical past session.' };
      }
      const trimmedRoll = enrollmentData.rollNumber.trim();
      if (trimmedRoll && enrollmentData.sectionId) {
        const dupRoll = db.enrollments.some(
          (e) =>
            e.sessionId === enrollmentData.sessionId &&
            e.sectionId === enrollmentData.sectionId &&
            e.rollNumber.trim().toLowerCase() === trimmedRoll.toLowerCase()
        );
        if (dupRoll) {
          return { ok: false, message: `Roll number "${trimmedRoll}" is already assigned in this section.` };
        }
      }
      const id = generateNextStudentId();
      const newStudent: Student = { ...studentData, id };
      const newEnrollment: StudentEnrollment = {
        id: `ENR-${Date.now()}`,
        studentId: id,
        sessionId: enrollmentData.sessionId,
        classId: enrollmentData.classId,
        sectionId: enrollmentData.sectionId,
        rollNumber: trimmedRoll || id.replace('MSS-STU-', 'R-'),
        status: 'Active',
        enrolledDate: studentData.admissionDate || new Date().toISOString().slice(0, 10),
      };
      const sessionName = db.sessions.find((s) => s.id === enrollmentData.sessionId)?.name || enrollmentData.sessionId;
      setDb((prev) => ({
        ...prev,
        students: [newStudent, ...prev.students],
        enrollments: [newEnrollment, ...prev.enrollments],
        activityLogs: logActivity('Students', `Admitted student ${newStudent.fullName} (${id}) to session ${sessionName}.`, prev),
      }));
      return { ok: true, message: `Student ${newStudent.fullName} added (${id}) in session ${sessionName}.`, studentId: id };
    },
    [db.sessions, db.enrollments, generateNextStudentId, isSessionLocked, logActivity]
  );

  const updateStudent = useCallback(
    (
      student: Student,
      enrollmentUpdate?: { enrollmentId: string; classId: string; sectionId: string; rollNumber: string },
      newSessionEnrollment?: { sessionId: string; classId: string; sectionId: string; rollNumber: string }
    ): ActionResult => {
      if (enrollmentUpdate) {
        const existingEnr = db.enrollments.find((e) => e.id === enrollmentUpdate.enrollmentId);
        if (existingEnr && isSessionLocked(existingEnr.sessionId)) {
          return { ok: false, message: 'Enrollment in historical sessions cannot be modified.' };
        }
        if (existingEnr && enrollmentUpdate.sectionId && enrollmentUpdate.rollNumber.trim()) {
          const dupRoll = db.enrollments.some(
            (e) =>
              e.id !== existingEnr.id &&
              e.sessionId === existingEnr.sessionId &&
              e.sectionId === enrollmentUpdate.sectionId &&
              e.rollNumber.trim().toLowerCase() === enrollmentUpdate.rollNumber.trim().toLowerCase()
          );
          if (dupRoll) {
            return { ok: false, message: `Roll number "${enrollmentUpdate.rollNumber}" already exists in this section.` };
          }
        }
      }

      if (newSessionEnrollment) {
        if (isSessionLocked(newSessionEnrollment.sessionId)) {
          return { ok: false, message: 'Cannot assign enrollment into a historical session.' };
        }
        const alreadyInSession = db.enrollments.some(
          (e) => e.studentId === student.id && e.sessionId === newSessionEnrollment.sessionId
        );
        if (alreadyInSession) {
          return { ok: false, message: 'Student is already enrolled in the selected academic session.' };
        }
        const trimmedRoll = newSessionEnrollment.rollNumber.trim();
        if (trimmedRoll && newSessionEnrollment.sectionId) {
          const dupRoll = db.enrollments.some(
            (e) =>
              e.sessionId === newSessionEnrollment.sessionId &&
              e.sectionId === newSessionEnrollment.sectionId &&
              e.rollNumber.trim().toLowerCase() === trimmedRoll.toLowerCase()
          );
          if (dupRoll) {
            return { ok: false, message: `Roll number "${trimmedRoll}" already exists in that section.` };
          }
        }
      }

      setDb((prev) => {
        let nextTransfers = prev.sectionTransfers;
        let nextEnrollments = prev.enrollments.map((e) => {
          if (enrollmentUpdate && e.id === enrollmentUpdate.enrollmentId) {
            if (enrollmentUpdate.sectionId && e.sectionId && e.sectionId !== enrollmentUpdate.sectionId) {
              const transfer: SectionTransferRecord = {
                id: `STR-${Date.now()}`,
                studentId: student.id,
                sessionId: e.sessionId,
                classId: enrollmentUpdate.classId,
                fromSectionId: e.sectionId,
                toSectionId: enrollmentUpdate.sectionId,
                transferDate: new Date().toISOString().slice(0, 10),
                reason: 'Updated via Student Edit',
              };
              nextTransfers = [transfer, ...nextTransfers];
            }
            return {
              ...e,
              classId: enrollmentUpdate.classId,
              sectionId: enrollmentUpdate.sectionId,
              rollNumber: enrollmentUpdate.rollNumber.trim(),
            };
          }
          return e;
        });

        if (newSessionEnrollment) {
          const createdEnr: StudentEnrollment = {
            id: `ENR-${Date.now()}`,
            studentId: student.id,
            sessionId: newSessionEnrollment.sessionId,
            classId: newSessionEnrollment.classId,
            sectionId: newSessionEnrollment.sectionId,
            rollNumber: newSessionEnrollment.rollNumber.trim() || student.id.replace('MSS-STU-', 'R-'),
            status: 'Active',
            enrolledDate: new Date().toISOString().slice(0, 10),
          };
          nextEnrollments = [createdEnr, ...nextEnrollments];
        }

        return {
          ...prev,
          students: prev.students.map((s) => (s.id === student.id ? student : s)),
          enrollments: nextEnrollments,
          sectionTransfers: nextTransfers,
          activityLogs: logActivity('Students', `Updated record for ${student.fullName} (${student.id}).`, prev),
        };
      });

      return { ok: true, message: `Student ${student.fullName} updated.` };
    },
    [db.enrollments, isSessionLocked, logActivity]
  );

  const markStudentLeft = useCallback(
    (studentId: string): ActionResult => {
      const target = db.students.find((s) => s.id === studentId);
      if (!target) {
        return { ok: false, message: 'Student record not found.' };
      }
      if (target.status === 'Left') {
        return { ok: false, message: `${target.fullName} (${target.id}) is already marked as Left.` };
      }
      setDb((prev) => ({
        ...prev,
        students: prev.students.map((s) => (s.id === studentId ? { ...s, status: 'Left' } : s)),
        activityLogs: logActivity('Students', `Marked student ${target.fullName} (${target.id}) as Left.`, prev),
      }));
      return { ok: true, message: `${target.fullName} (${target.id}) has been marked as Left.` };
    },
    [db.students, logActivity]
  );

  // Module 3: Parents
  const generateNextParentId = useCallback(() => {
    const nums = db.parents
      .map((p) => {
        const m = p.id.match(/(\d+)$/);
        return m ? parseInt(m[1], 10) : 2000;
      })
      .filter((n) => !Number.isNaN(n));
    const maxNum = nums.length > 0 ? Math.max(...nums) : 2000;
    return `MSS-PAR-${maxNum + 1}`;
  }, [db.parents]);

  const addParent = useCallback(
    (
      parentData: Omit<Parent, 'id' | 'createdAt' | 'hasPassword' | 'status'> & { status?: ParentStatus },
      linkedStudentIds: string[] = [],
      credentials?: { password: string; confirmPassword: string }
    ): ActionResult & { parentId?: string } => {
      const normalizedEmail = parentData.email.trim().toLowerCase();
      const dupPhoneOrId = db.parents.some(
        (p) =>
          p.phone.replace(/\s+/g, '') === parentData.phone.replace(/\s+/g, '') ||
          (parentData.cnicOrId && p.cnicOrId.trim() === parentData.cnicOrId.trim())
      );
      if (dupPhoneOrId) {
        return {
          ok: false,
          message: 'A parent profile with this phone number or ID already exists. Link additional children to the existing parent instead.',
        };
      }
      if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return { ok: false, message: 'Please provide a valid email address for the parent record.' };
      }
      const dupEmail = db.parents.some((p) => p.email.trim().toLowerCase() === normalizedEmail);
      if (dupEmail) {
        return {
          ok: false,
          message: 'A parent profile with this email address already exists.',
        };
      }

      if (credentials) {
        if (credentials.password.length < 6) {
          return { ok: false, message: 'Default password must be at least 6 characters long.' };
        }
        if (credentials.password !== credentials.confirmPassword) {
          return { ok: false, message: 'Default password and confirm password do not match.' };
        }
      }

      const id = generateNextParentId();
      const uniqueStudentIds = Array.from(new Set(linkedStudentIds.filter(Boolean)));
      const newParent: Parent = {
        ...parentData,
        email: normalizedEmail,
        id,
        status: parentData.status || 'Active',
        hasPassword: Boolean(credentials?.password),
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setDb((prev) => {
        const linkedIdSet = new Set(uniqueStudentIds);
        const updatedStudents =
          linkedIdSet.size > 0
            ? prev.students.map((s) =>
                linkedIdSet.has(s.id) ? { ...s, parentId: id, relationToParent: newParent.relation } : s
              )
            : prev.students;
        const linkNote = linkedIdSet.size > 0 ? ` and linked ${linkedIdSet.size} student(s)` : '';
        return {
          ...prev,
          parents: [newParent, ...prev.parents],
          students: updatedStudents,
          activityLogs: logActivity('Parents', `Created parent profile ${newParent.fullName} (${id})${linkNote}.`, prev),
        };
      });
      const linkedMsg = uniqueStudentIds.length > 0 ? ` and linked ${uniqueStudentIds.length} student(s)` : '';
      return { ok: true, message: `Parent ${newParent.fullName} registered (${id})${linkedMsg}.`, parentId: id };
    },
    [db.parents, generateNextParentId, logActivity]
  );

  const updateParent = useCallback(
    (
      parent: Parent,
      linkedStudentIds?: string[],
      credentials?: { password?: string; confirmPassword?: string }
    ): ActionResult => {
      const normalizedEmail = parent.email.trim().toLowerCase();
      if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return { ok: false, message: 'Please provide a valid email address.' };
      }
      const dupEmail = db.parents.some(
        (p) => p.id !== parent.id && p.email.trim().toLowerCase() === normalizedEmail
      );
      if (dupEmail) {
        return { ok: false, message: 'Another parent record is already using this email address.' };
      }

      const hasNewPassword = Boolean(credentials?.password);
      if (credentials?.password || credentials?.confirmPassword) {
        if ((credentials.password || '').length < 6) {
          return { ok: false, message: 'Default password must be at least 6 characters long.' };
        }
        if (credentials.password !== credentials.confirmPassword) {
          return { ok: false, message: 'Default password and confirm password do not match.' };
        }
      }

      const updatedParent: Parent = {
        ...parent,
        email: normalizedEmail,
        hasPassword: hasNewPassword ? true : parent.hasPassword,
      };
      setDb((prev) => {
        let nextStudents = prev.students;
        if (linkedStudentIds !== undefined) {
          const desiredSet = new Set(linkedStudentIds.filter(Boolean));
          nextStudents = prev.students.map((s) => {
            if (desiredSet.has(s.id)) {
              return { ...s, parentId: updatedParent.id, relationToParent: updatedParent.relation };
            }
            if (s.parentId === updatedParent.id && !desiredSet.has(s.id) && s.status !== 'Left') {
              return { ...s, parentId: '' };
            }
            return s;
          });
        }
        return {
          ...prev,
          parents: prev.parents.map((p) => (p.id === updatedParent.id ? updatedParent : p)),
          students: nextStudents,
          activityLogs: logActivity('Parents', `Updated parent profile ${updatedParent.fullName} (${updatedParent.id}).`, prev),
        };
      });
      return { ok: true, message: `Parent ${updatedParent.fullName} updated.` };
    },
    [db.parents, logActivity]
  );

  const updateParentStatus = useCallback(
    (parentId: string, status: ParentStatus): ActionResult => {
      const target = db.parents.find((p) => p.id === parentId);
      if (!target) {
        return { ok: false, message: 'Parent record not found.' };
      }
      const currentStatus: ParentStatus = target.status || 'Active';
      if (currentStatus === status) {
        return { ok: false, message: `${target.fullName} (${target.id}) is already ${status}.` };
      }
      setDb((prev) => ({
        ...prev,
        parents: prev.parents.map((p) => (p.id === parentId ? { ...p, status } : p)),
        activityLogs: logActivity(
          'Parents',
          `${status === 'Inactive' ? 'Deactivated' : 'Reactivated'} parent account ${target.fullName} (${target.id}).`,
          prev
        ),
      }));
      return {
        ok: true,
        message:
          status === 'Inactive'
            ? `Parent account ${target.fullName} (${target.id}) has been deactivated.`
            : `Parent account ${target.fullName} (${target.id}) has been reactivated.`,
      };
    },
    [db.parents, logActivity]
  );

  const deleteParent = useCallback(
    (parentId: string): ActionResult => {
      const target = db.parents.find((p) => p.id === parentId);
      if (!target) {
        return { ok: false, message: 'Parent record not found.' };
      }
      setDb((prev) => {
        const unlinkedCount = prev.students.filter((s) => s.parentId === parentId).length;
        const suffix = unlinkedCount > 0 ? ` and unlinked ${unlinkedCount} student(s)` : '';
        return {
          ...prev,
          parents: prev.parents.filter((p) => p.id !== parentId),
          students: prev.students.map((s) => (s.parentId === parentId ? { ...s, parentId: '' } : s)),
          activityLogs: logActivity('Parents', `Removed parent profile ${target.fullName} (${target.id})${suffix}.`, prev),
        };
      });
      return { ok: true, message: `Parent ${target.fullName} (${target.id}) removed.` };
    },
    [db.parents, logActivity]
  );

  const linkStudentToParent = useCallback(
    (studentId: string, parentId: string, relation: ParentRelation): ActionResult => {
      const stu = db.students.find((s) => s.id === studentId);
      const par = db.parents.find((p) => p.id === parentId);
      if (!stu || !par) return { ok: false, message: 'Student or parent record not found.' };
      if ((par.status || 'Active') === 'Inactive') {
        return { ok: false, message: 'Cannot link students to an inactive parent account. Reactivate the parent first.' };
      }
      if (stu.status === 'Left') {
        return { ok: false, message: 'Students marked as Left cannot be linked in new assignments.' };
      }
      if (stu.parentId === parentId) {
        return { ok: false, message: `${stu.fullName} is already linked to ${par.fullName}.` };
      }
      setDb((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.id === studentId ? { ...s, parentId, relationToParent: relation } : s
        ),
        activityLogs: logActivity('Parents', `Linked student ${stu.fullName} (${stu.id}) to parent ${par.fullName}.`, prev),
      }));
      return { ok: true, message: `Linked ${stu.fullName} to ${par.fullName}.` };
    },
    [db.parents, db.students, logActivity]
  );

  const linkStudentsToParent = useCallback(
    (studentIds: string[], parentId: string, relation: ParentRelation): ActionResult => {
      const par = db.parents.find((p) => p.id === parentId);
      if (!par) return { ok: false, message: 'Parent record not found.' };
      if ((par.status || 'Active') === 'Inactive') {
        return { ok: false, message: 'Cannot link students to an inactive parent account. Reactivate the parent first.' };
      }
      const uniqueIds = Array.from(new Set(studentIds.filter(Boolean)));
      if (uniqueIds.length === 0) {
        return { ok: false, message: 'Please select at least one student to link.' };
      }
      const newLinkIds = uniqueIds.filter((id) => {
        const stu = db.students.find((s) => s.id === id);
        return stu && stu.status !== 'Left' && stu.parentId !== parentId;
      });
      if (newLinkIds.length === 0) {
        return { ok: false, message: `No eligible active students selected for linking to ${par.fullName}.` };
      }
      const linkSet = new Set(newLinkIds);
      setDb((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          linkSet.has(s.id) ? { ...s, parentId, relationToParent: relation } : s
        ),
        activityLogs: logActivity('Parents', `Linked ${newLinkIds.length} student(s) to parent ${par.fullName}.`, prev),
      }));
      return { ok: true, message: `Linked ${newLinkIds.length} student(s) to ${par.fullName}.` };
    },
    [db.parents, db.students, logActivity]
  );

  const unlinkStudentFromParent = useCallback(
    (studentId: string): ActionResult => {
      const stu = db.students.find((s) => s.id === studentId);
      if (!stu) return { ok: false, message: 'Student record not found.' };
      if (!stu.parentId) return { ok: false, message: `${stu.fullName} is not linked to any parent.` };
      const par = db.parents.find((p) => p.id === stu.parentId);
      setDb((prev) => ({
        ...prev,
        students: prev.students.map((s) => (s.id === studentId ? { ...s, parentId: '' } : s)),
        activityLogs: logActivity('Parents', `Unlinked student ${stu.fullName} (${stu.id}) from ${par?.fullName || 'parent'}.`, prev),
      }));
      return { ok: true, message: `Unlinked ${stu.fullName} from ${par?.fullName || 'parent profile'}.` };
    },
    [db.parents, db.students, logActivity]
  );

  // Module 4: Teachers
  const generateNextTeacherId = useCallback(() => {
    const nums = db.teachers
      .map((t) => {
        const m = t.id.match(/(\d+)$/);
        return m ? parseInt(m[1], 10) : 3000;
      })
      .filter((n) => !Number.isNaN(n));
    const maxNum = nums.length > 0 ? Math.max(...nums) : 3000;
    return `MSS-TCH-${maxNum + 1}`;
  }, [db.teachers]);

  const addTeacher = useCallback(
    (
      teacherData: Omit<Teacher, 'id' | 'hasPassword'>,
      initialAssignments: Omit<TeacherAssignment, 'id' | 'teacherId' | 'assignedDate'>[] = [],
      credentials?: { password: string; confirmPassword?: string },
      classIncharge?: { sessionId: string; classId: string; sectionId: string } | null
    ): ActionResult & { teacherId?: string } => {
      const normalizedEmail = teacherData.email.trim().toLowerCase();
      if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return { ok: false, message: 'Please provide a valid email address for the teacher.' };
      }
      const dupEmail = db.teachers.some((t) => t.email.trim().toLowerCase() === normalizedEmail);
      if (dupEmail) {
        return { ok: false, message: 'A teacher record with this email address already exists.' };
      }

      if (credentials) {
        if (!credentials.password || credentials.password.length < 6) {
          return { ok: false, message: 'Default password must be at least 6 characters long.' };
        }
        if (credentials.confirmPassword !== undefined && credentials.password !== credentials.confirmPassword) {
          return { ok: false, message: 'Default password and confirm password do not match.' };
        }
      }

      const wantsIncharge = teacherData.teacherType === 'Class Incharge' || teacherData.teacherType === 'Both';
      if (wantsIncharge && classIncharge?.sectionId) {
        if (isSessionLocked(classIncharge.sessionId)) {
          return { ok: false, message: 'Cannot assign Class Incharge in a Closed or Archived session.' };
        }
        const targetSec = db.sections.find(
          (s) =>
            s.id === classIncharge.sectionId &&
            s.classId === classIncharge.classId &&
            s.sessionId === classIncharge.sessionId
        );
        if (!targetSec) {
          return { ok: false, message: 'Selected Class and Section were not found for this Academic Session.' };
        }
        if (targetSec.classTeacherId) {
          const existingIncharge = db.teachers.find((t) => t.id === targetSec.classTeacherId);
          return {
            ok: false,
            message: `${targetSec.name} already has a Class Incharge assigned (${existingIncharge?.fullName || targetSec.classTeacherId}). Only one Class Incharge is allowed per class and section.`,
          };
        }
      }

      const id = generateNextTeacherId();
      const today = new Date().toISOString().slice(0, 10);
      const newTeacher: Teacher = {
        ...teacherData,
        email: normalizedEmail,
        hasPassword: Boolean(credentials?.password),
        id,
      };

      if (credentials?.password) {
        const saved = saveTeacherCredential({
          teacherId: id,
          email: normalizedEmail,
          password: credentials.password,
          updatedAt: new Date().toISOString(),
        });
        if (!saved) {
          return { ok: false, message: 'Unable to save teacher credentials in browser storage.' };
        }
      }

      const uniqueAssignments: Omit<TeacherAssignment, 'id' | 'teacherId' | 'assignedDate'>[] = [];
      initialAssignments.forEach((a) => {
        if (
          a.sessionId &&
          a.classId &&
          a.sectionId &&
          a.subjectId &&
          !isSessionLocked(a.sessionId) &&
          !uniqueAssignments.some(
            (u) =>
              u.sessionId === a.sessionId &&
              u.classId === a.classId &&
              u.sectionId === a.sectionId &&
              u.subjectId === a.subjectId
          )
        ) {
          uniqueAssignments.push(a);
        }
      });

      const assignments: TeacherAssignment[] = uniqueAssignments.map((a, idx) => ({
        ...a,
        id: `TAS-${Date.now()}-${idx}`,
        teacherId: id,
        assignedDate: today,
      }));

      setDb((prev) => ({
        ...prev,
        teachers: [newTeacher, ...prev.teachers],
        sections:
          wantsIncharge && classIncharge?.sectionId
            ? prev.sections.map((s) =>
                s.id === classIncharge.sectionId ? { ...s, classTeacherId: id } : s
              )
            : prev.sections,
        classes:
          assignments.length > 0
            ? prev.classes.map((c) => {
                const extraSubIds = assignments.filter((a) => a.classId === c.id).map((a) => a.subjectId);
                if (extraSubIds.length === 0) return c;
                return { ...c, subjectIds: Array.from(new Set([...c.subjectIds, ...extraSubIds])) };
              })
            : prev.classes,
        teacherAssignments: [...assignments, ...prev.teacherAssignments],
        teacherEmploymentEvents: [
          {
            id: `EMP-${Date.now()}`,
            teacherId: id,
            sessionId: activeSession?.id || selectedSession.id,
            date: teacherData.joiningDate || today,
            eventType: 'Joined',
            description: `Appointed as ${teacherData.specialization} faculty (${teacherData.qualification}).`,
          },
          ...prev.teacherEmploymentEvents,
        ],
        activityLogs: logActivity('Teachers', `Added teacher ${newTeacher.fullName} (${id}).`, prev),
      }));
      return { ok: true, message: `Teacher ${newTeacher.fullName} registered (${id}).`, teacherId: id };
    },
    [activeSession?.id, selectedSession.id, db.teachers, db.sections, generateNextTeacherId, isSessionLocked, logActivity]
  );

  const updateTeacher = useCallback(
    (
      teacher: Teacher,
      credentials?: { password?: string; confirmPassword?: string },
      assignmentSync?: {
        classIncharge?: { sessionId: string; classId: string; sectionId: string } | null;
        subjectAssignments?: Omit<TeacherAssignment, 'id' | 'teacherId' | 'assignedDate'>[];
      }
    ): ActionResult => {
      const normalizedEmail = teacher.email.trim().toLowerCase();
      if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return { ok: false, message: 'Please provide a valid email address for the teacher.' };
      }
      const dupEmail = db.teachers.some(
        (t) => t.id !== teacher.id && t.email.trim().toLowerCase() === normalizedEmail
      );
      if (dupEmail) {
        return { ok: false, message: 'Another teacher record is already using this email address.' };
      }

      const hasNewPassword = Boolean(credentials?.password);
      if (credentials?.password || credentials?.confirmPassword) {
        if ((credentials.password || '').length < 6) {
          return { ok: false, message: 'New password must be at least 6 characters long.' };
        }
        if (credentials.confirmPassword !== undefined && credentials.password !== credentials.confirmPassword) {
          return { ok: false, message: 'New password and confirm password do not match.' };
        }
      }

      const wantsIncharge = teacher.teacherType === 'Class Incharge' || teacher.teacherType === 'Both';
      const ci = assignmentSync?.classIncharge;
      if (assignmentSync && wantsIncharge && ci?.sectionId) {
        const targetSec = db.sections.find(
          (s) => s.id === ci.sectionId && s.classId === ci.classId && s.sessionId === ci.sessionId
        );
        if (!targetSec) {
          return { ok: false, message: 'Selected Class and Section were not found for Class Incharge assignment.' };
        }
        if (targetSec.classTeacherId && targetSec.classTeacherId !== teacher.id) {
          const existingIncharge = db.teachers.find((t) => t.id === targetSec.classTeacherId);
          return {
            ok: false,
            message: `${targetSec.name} already has a Class Incharge assigned (${existingIncharge?.fullName || targetSec.classTeacherId}). Remove or reassign the existing Class Incharge first.`,
          };
        }
      }

      const existingCreds = loadTeacherCredentials();
      const prevCred = existingCreds[teacher.id];
      if (hasNewPassword && credentials?.password) {
        const saved = saveTeacherCredential({
          teacherId: teacher.id,
          email: normalizedEmail,
          password: credentials.password,
          updatedAt: new Date().toISOString(),
        });
        if (!saved) {
          return { ok: false, message: 'Unable to save updated teacher credentials in browser storage.' };
        }
      } else if (prevCred && prevCred.email !== normalizedEmail) {
        saveTeacherCredential({
          ...prevCred,
          email: normalizedEmail,
          updatedAt: new Date().toISOString(),
        });
      }

      const updatedTeacher: Teacher = {
        ...teacher,
        email: normalizedEmail,
        hasPassword: hasNewPassword ? true : Boolean(teacher.hasPassword || prevCred?.password),
      };

      const today = new Date().toISOString().slice(0, 10);

      setDb((prev) => {
        let nextSections = prev.sections;
        if (assignmentSync && 'classIncharge' in assignmentSync) {
          if (!wantsIncharge || !ci || !ci.sectionId) {
            nextSections = prev.sections.map((s) =>
              s.classTeacherId === updatedTeacher.id && !isSessionLocked(s.sessionId)
                ? { ...s, classTeacherId: undefined }
                : s
            );
          } else {
            nextSections = prev.sections.map((s) => {
              if (s.id === ci.sectionId) {
                return { ...s, classTeacherId: updatedTeacher.id };
              }
              if (s.classTeacherId === updatedTeacher.id && !isSessionLocked(s.sessionId)) {
                return { ...s, classTeacherId: undefined };
              }
              return s;
            });
          }
        }

        let nextAssignments = prev.teacherAssignments;
        let nextClasses = prev.classes;
        if (assignmentSync && assignmentSync.subjectAssignments !== undefined) {
          const otherTeachersAssignments = prev.teacherAssignments.filter(
            (a) => a.teacherId !== updatedTeacher.id
          );
          const lockedTeacherAssignments = prev.teacherAssignments.filter(
            (a) => a.teacherId === updatedTeacher.id && isSessionLocked(a.sessionId)
          );
          const existingUnlocked = prev.teacherAssignments.filter(
            (a) => a.teacherId === updatedTeacher.id && !isSessionLocked(a.sessionId)
          );

          const dedupedDraft: Omit<TeacherAssignment, 'id' | 'teacherId' | 'assignedDate'>[] = [];
          assignmentSync.subjectAssignments.forEach((a) => {
            if (
              a.sessionId &&
              a.classId &&
              a.sectionId &&
              a.subjectId &&
              !isSessionLocked(a.sessionId) &&
              !dedupedDraft.some(
                (u) =>
                  u.sessionId === a.sessionId &&
                  u.classId === a.classId &&
                  u.sectionId === a.sectionId &&
                  u.subjectId === a.subjectId
              )
            ) {
              dedupedDraft.push(a);
            }
          });

          const rebuiltUnlocked: TeacherAssignment[] = dedupedDraft.map((a, idx) => {
            const match = existingUnlocked.find(
              (ex) =>
                ex.sessionId === a.sessionId &&
                ex.classId === a.classId &&
                ex.sectionId === a.sectionId &&
                ex.subjectId === a.subjectId
            );
            return (
              match || {
                ...a,
                id: `TAS-${Date.now()}-${idx}`,
                teacherId: updatedTeacher.id,
                assignedDate: today,
              }
            );
          });

          nextAssignments = [...rebuiltUnlocked, ...lockedTeacherAssignments, ...otherTeachersAssignments];
          nextClasses = prev.classes.map((c) => {
            const extraSubIds = rebuiltUnlocked.filter((a) => a.classId === c.id).map((a) => a.subjectId);
            if (extraSubIds.length === 0) return c;
            return { ...c, subjectIds: Array.from(new Set([...c.subjectIds, ...extraSubIds])) };
          });
        }

        return {
          ...prev,
          teachers: prev.teachers.map((t) => (t.id === updatedTeacher.id ? updatedTeacher : t)),
          sections: nextSections,
          classes: nextClasses,
          teacherAssignments: nextAssignments,
          activityLogs: logActivity('Teachers', `Updated teacher profile ${updatedTeacher.fullName} (${updatedTeacher.id}).`, prev),
        };
      });
      return { ok: true, message: `Teacher ${updatedTeacher.fullName} updated.` };
    },
    [db.teachers, db.sections, isSessionLocked, logActivity]
  );

  const changeTeacherStatus = useCallback(
    (teacherId: string, status: TeacherStatus, reason?: string): ActionResult => {
      const teacher = db.teachers.find((t) => t.id === teacherId);
      if (!teacher) return { ok: false, message: 'Teacher not found.' };
      const today = new Date().toISOString().slice(0, 10);
      setDb((prev) => ({
        ...prev,
        teachers: prev.teachers.map((t) =>
          t.id === teacherId
            ? {
                ...t,
                status,
                leavingDate: status === 'Left' ? today : t.leavingDate,
                leavingReason: status === 'Left' ? reason || 'Marked as Left (records preserved)' : t.leavingReason,
              }
            : t
        ),
        teacherEmploymentEvents: [
          {
            id: `EMP-${Date.now()}`,
            teacherId,
            sessionId: activeSession?.id || selectedSession.id,
            date: today,
            eventType: status === 'Left' ? 'Left' : status === 'On Leave' ? 'Leave' : 'Status Change',
            description: `Status updated to ${status}.${reason ? ` Note: ${reason}` : ''}`,
          },
          ...prev.teacherEmploymentEvents,
        ],
        activityLogs: logActivity('Teachers', `Changed status of ${teacher.fullName} to ${status}. All history preserved.`, prev),
      }));
      return { ok: true, message: `${teacher.fullName} marked as ${status}. Historical records preserved.` };
    },
    [activeSession?.id, selectedSession.id, db.teachers, logActivity]
  );

  const addTeacherAssignment = useCallback(
    (assignment: Omit<TeacherAssignment, 'id' | 'assignedDate'>): ActionResult => {
      if (isSessionLocked(assignment.sessionId)) {
        return { ok: false, message: 'Cannot add teacher assignments to a Closed or Archived session.' };
      }
      const dup = db.teacherAssignments.some(
        (a) =>
          a.sessionId === assignment.sessionId &&
          a.teacherId === assignment.teacherId &&
          a.subjectId === assignment.subjectId &&
          a.classId === assignment.classId &&
          a.sectionId === assignment.sectionId
      );
      if (dup) {
        return { ok: false, message: 'This teacher is already assigned to this subject, class, and section.' };
      }
      const newAsg: TeacherAssignment = {
        ...assignment,
        id: `TAS-${Date.now()}`,
        assignedDate: new Date().toISOString().slice(0, 10),
      };
      setDb((prev) => ({
        ...prev,
        teacherAssignments: [newAsg, ...prev.teacherAssignments],
        activityLogs: logActivity('Teachers', `Assigned subject/section to teacher ${assignment.teacherId}.`, prev),
      }));
      return { ok: true, message: 'Teaching assignment added.' };
    },
    [db.teacherAssignments, isSessionLocked, logActivity]
  );

  const removeTeacherAssignment = useCallback(
    (assignmentId: string): ActionResult => {
      const target = db.teacherAssignments.find((a) => a.id === assignmentId);
      if (!target) return { ok: false, message: 'Assignment not found.' };
      if (isSessionLocked(target.sessionId)) {
        return { ok: false, message: 'Closed or Archived session assignments are read-only.' };
      }
      setDb((prev) => ({
        ...prev,
        teacherAssignments: prev.teacherAssignments.filter((a) => a.id !== assignmentId),
      }));
      return { ok: true, message: 'Assignment removed for current session.' };
    },
    [db.teacherAssignments, isSessionLocked]
  );

  const addTeacherSalary = useCallback(
    (salary: Omit<TeacherSalaryRecord, 'id'>): ActionResult => {
      if (isSessionLocked(salary.sessionId)) {
        return { ok: false, message: 'Cannot modify payroll in a Closed or Archived session.' };
      }
      const newSal: TeacherSalaryRecord = { ...salary, id: `SAL-${Date.now()}` };
      setDb((prev) => ({
        ...prev,
        teacherSalaries: [newSal, ...prev.teacherSalaries],
        activityLogs: logActivity('Teachers', `Recorded salary entry (${salary.month}) for ${salary.teacherId}.`, prev),
      }));
      return { ok: true, message: 'Salary record added.' };
    },
    [isSessionLocked, logActivity]
  );

  const markSalaryPaid = useCallback(
    (salaryId: string, method: string): ActionResult => {
      const target = db.teacherSalaries.find((s) => s.id === salaryId);
      if (!target) return { ok: false, message: 'Salary record not found.' };
      if (isSessionLocked(target.sessionId)) {
        return { ok: false, message: 'Closed session salary records are read-only.' };
      }
      const today = new Date().toISOString().slice(0, 10);
      setDb((prev) => ({
        ...prev,
        teacherSalaries: prev.teacherSalaries.map((s) =>
          s.id === salaryId ? { ...s, status: 'Paid', paidDate: today, paymentMethod: method } : s
        ),
        activityLogs: logActivity('Teachers', `Marked ${target.month} salary paid for ${target.teacherId}.`, prev),
      }));
      return { ok: true, message: 'Salary marked as Paid.' };
    },
    [db.teacherSalaries, isSessionLocked, logActivity]
  );

  // Module 5: Classes
  const addClass = useCallback(
    (cls: Omit<SchoolClass, 'id'>): ActionResult => {
      if (isSessionLocked(cls.sessionId)) {
        return { ok: false, message: 'Cannot add classes to a Closed or Archived session.' };
      }
      const dup = db.classes.some(
        (c) => c.sessionId === cls.sessionId && c.name.trim().toLowerCase() === cls.name.trim().toLowerCase()
      );
      if (dup) {
        return { ok: false, message: `Class "${cls.name}" already exists in this academic session.` };
      }
      const newClass: SchoolClass = { ...cls, id: `CLS-${Date.now()}` };
      setDb((prev) => ({
        ...prev,
        classes: [...prev.classes, newClass],
        activityLogs: logActivity('Classes', `Created class ${cls.name}.`, prev),
      }));
      return { ok: true, message: `Class ${cls.name} added.` };
    },
    [db.classes, isSessionLocked, logActivity]
  );

  const updateClass = useCallback(
    (cls: SchoolClass): ActionResult => {
      if (isSessionLocked(cls.sessionId)) {
        return { ok: false, message: 'Closed or Archived session classes are read-only.' };
      }
      setDb((prev) => ({
        ...prev,
        classes: prev.classes.map((c) => (c.id === cls.id ? cls : c)),
        activityLogs: logActivity('Classes', `Updated class ${cls.name}.`, prev),
      }));
      return { ok: true, message: `Class ${cls.name} updated.` };
    },
    [isSessionLocked, logActivity]
  );

  // Module 6: Sections
  const addSection = useCallback(
    (section: Omit<Section, 'id'>): ActionResult => {
      if (isSessionLocked(section.sessionId)) {
        return { ok: false, message: 'Cannot add sections to a Closed or Archived session.' };
      }
      const dup = db.sections.some(
        (s) =>
          s.sessionId === section.sessionId &&
          s.classId === section.classId &&
          s.name.trim().toLowerCase() === section.name.trim().toLowerCase()
      );
      if (dup) {
        return { ok: false, message: `Section "${section.name}" already exists in this class.` };
      }
      const newSec: Section = { ...section, id: `SEC-${Date.now()}` };
      setDb((prev) => ({
        ...prev,
        sections: [...prev.sections, newSec],
        activityLogs: logActivity('Sections', `Added ${section.name} (Room ${section.roomNumber}).`, prev),
      }));
      return { ok: true, message: `${section.name} created.` };
    },
    [db.sections, isSessionLocked, logActivity]
  );

  const updateSection = useCallback(
    (section: Section): ActionResult => {
      if (isSessionLocked(section.sessionId)) {
        return { ok: false, message: 'Closed or Archived session sections are read-only.' };
      }
      setDb((prev) => ({
        ...prev,
        sections: prev.sections.map((s) => (s.id === section.id ? section : s)),
        activityLogs: logActivity('Sections', `Updated ${section.name}.`, prev),
      }));
      return { ok: true, message: `${section.name} updated.` };
    },
    [isSessionLocked, logActivity]
  );

  const transferStudentSection = useCallback(
    (
      studentId: string,
      sessionId: string,
      toSectionId: string,
      reason: string,
      newRollNumber?: string
    ): ActionResult => {
      if (isSessionLocked(sessionId)) {
        return { ok: false, message: 'Cannot transfer sections in a Closed or Archived session.' };
      }
      const stuRecord = db.students.find((s) => s.id === studentId);
      if (stuRecord?.status === 'Left') {
        return { ok: false, message: 'Cannot transfer a student marked as Left.' };
      }
      const enrollment = db.enrollments.find((e) => e.studentId === studentId && e.sessionId === sessionId);
      if (!enrollment) return { ok: false, message: 'Student enrollment not found for this session.' };
      if (enrollment.sectionId === toSectionId) {
        return { ok: false, message: 'Student is already assigned to the selected section.' };
      }
      const targetSection = db.sections.find((s) => s.id === toSectionId);
      if (!targetSection) return { ok: false, message: 'Destination section not found.' };

      const rollToUse = newRollNumber?.trim() || enrollment.rollNumber;
      const dupRoll = db.enrollments.some(
        (e) =>
          e.id !== enrollment.id &&
          e.sessionId === sessionId &&
          e.sectionId === toSectionId &&
          e.rollNumber.toLowerCase() === rollToUse.toLowerCase()
      );
      if (dupRoll) {
        return { ok: false, message: `Roll number "${rollToUse}" already exists in destination section.` };
      }

      const transfer: SectionTransferRecord = {
        id: `STR-${Date.now()}`,
        studentId,
        sessionId,
        classId: targetSection.classId,
        fromSectionId: enrollment.sectionId,
        toSectionId,
        transferDate: new Date().toISOString().slice(0, 10),
        reason: reason || 'Administrative section transfer',
      };

      const stu = db.students.find((s) => s.id === studentId);
      setDb((prev) => ({
        ...prev,
        enrollments: prev.enrollments.map((e) =>
          e.id === enrollment.id
            ? { ...e, classId: targetSection.classId, sectionId: toSectionId, rollNumber: rollToUse }
            : e
        ),
        sectionTransfers: [transfer, ...prev.sectionTransfers],
        activityLogs: logActivity('Sections', `Transferred ${stu?.fullName || studentId} to ${targetSection.name} (history preserved).`, prev),
      }));
      return { ok: true, message: `Student transferred to ${targetSection.name}. Previous section history preserved.` };
    },
    [db.enrollments, db.sections, db.students, isSessionLocked, logActivity]
  );

  // Module 7: Subjects
  const addSubject = useCallback(
    (subject: Omit<Subject, 'id'>, assignClassIds: string[] = []): ActionResult => {
      const dup = db.subjects.some((s) => s.code.trim().toLowerCase() === subject.code.trim().toLowerCase());
      if (dup) return { ok: false, message: `Subject code "${subject.code}" already exists.` };
      const newSub: Subject = { ...subject, id: `SUB-${Date.now()}` };
      setDb((prev) => ({
        ...prev,
        subjects: [...prev.subjects, newSub],
        classes: prev.classes.map((c) =>
          assignClassIds.includes(c.id) && !isSessionLocked(c.sessionId)
            ? { ...c, subjectIds: Array.from(new Set([...c.subjectIds, newSub.id])) }
            : c
        ),
        activityLogs: logActivity('Subjects', `Added subject ${newSub.name} (${newSub.code}).`, prev),
      }));
      return { ok: true, message: `Subject ${newSub.name} added.` };
    },
    [db.subjects, isSessionLocked, logActivity]
  );

  const updateSubject = useCallback(
    (subject: Subject, assignClassIds?: string[]): ActionResult => {
      setDb((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) => (s.id === subject.id ? subject : s)),
        classes: assignClassIds
          ? prev.classes.map((c) => {
              if (c.sessionId !== selectedSessionId || isSessionLocked(c.sessionId)) return c;
              const has = assignClassIds.includes(c.id);
              const nextIds = has
                ? Array.from(new Set([...c.subjectIds, subject.id]))
                : c.subjectIds.filter((id) => id !== subject.id);
              return { ...c, subjectIds: nextIds };
            })
          : prev.classes,
        activityLogs: logActivity('Subjects', `Updated subject ${subject.name} (${subject.code}).`, prev),
      }));
      return { ok: true, message: `Subject ${subject.name} updated.` };
    },
    [isSessionLocked, logActivity, selectedSessionId]
  );

  const deleteSubject = useCallback(
    (subjectId: string): ActionResult => {
      const usedInMarks = db.examMarks.some((m) => m.subjectId === subjectId);
      if (usedInMarks) {
        return { ok: false, message: 'Cannot delete a subject that has historical exam mark records.' };
      }
      const sub = db.subjects.find((s) => s.id === subjectId);
      setDb((prev) => ({
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== subjectId),
        teacherAssignments: prev.teacherAssignments.filter((a) => a.subjectId !== subjectId),
        classes: prev.classes.map((c) =>
          isSessionLocked(c.sessionId) ? c : { ...c, subjectIds: c.subjectIds.filter((id) => id !== subjectId) }
        ),
        activityLogs: logActivity('Subjects', `Deleted subject ${sub?.name || subjectId}.`, prev),
      }));
      return { ok: true, message: 'Subject removed.' };
    },
    [db.examMarks, db.subjects, isSessionLocked, logActivity]
  );

  const saveSubjectAssignment = useCallback(
    (payload: {
      name: string;
      code: string;
      description: string;
      department: string;
      type: 'Core' | 'Elective';
      defaultMaxMarks: number;
      defaultPassMarks?: number;
      status: 'Active' | 'Inactive';
      sessionId: string;
      classId: string;
      sectionId: string;
      teacherId: string;
    }): ActionResult => {
      const trimmedName = payload.name.trim();
      const normalizedCode = payload.code.trim().toUpperCase();
      if (!trimmedName || !normalizedCode) {
        return { ok: false, message: 'Subject name and subject code are required.' };
      }
      if (!payload.sessionId || !payload.classId || !payload.sectionId || !payload.teacherId) {
        return { ok: false, message: 'Please select Academic Session, Class, Section, and Teacher under Assign To.' };
      }

      const validClass = db.classes.find((c) => c.id === payload.classId && c.sessionId === payload.sessionId);
      if (!validClass) {
        return { ok: false, message: 'Selected class does not belong to the chosen academic session.' };
      }
      const validSection = db.sections.find(
        (s) => s.id === payload.sectionId && s.classId === payload.classId && s.sessionId === payload.sessionId
      );
      if (!validSection) {
        return { ok: false, message: 'Selected section does not belong to the chosen class and academic session.' };
      }
      const validTeacher = db.teachers.find((t) => t.id === payload.teacherId);
      if (!validTeacher) {
        return { ok: false, message: 'Selected teacher was not found.' };
      }

      const existingByCode = db.subjects.find(
        (s) => s.code.trim().toUpperCase() === normalizedCode
      );
      if (existingByCode && existingByCode.name.trim().toLowerCase() !== trimmedName.toLowerCase()) {
        return {
          ok: false,
          message: `Subject code "${normalizedCode}" is already used by "${existingByCode.name}". Use a unique code or matching subject name.`,
        };
      }

      const existingByName = !existingByCode
        ? db.subjects.find((s) => s.name.trim().toLowerCase() === trimmedName.toLowerCase())
        : existingByCode;

      const targetSubject = existingByCode || existingByName;
      if (targetSubject) {
        const dupAssignment = db.teacherAssignments.some(
          (a) =>
            a.sessionId === payload.sessionId &&
            a.classId === payload.classId &&
            a.sectionId === payload.sectionId &&
            a.subjectId === targetSubject.id
        );
        if (dupAssignment) {
          return {
            ok: false,
            message: `Duplicate assignment: "${targetSubject.name}" (${targetSubject.code}) is already assigned to ${validClass.name} — ${validSection.name} for this academic session.`,
          };
        }
      }

      const now = Date.now();
      const subjectId = targetSubject ? targetSubject.id : `SUB-${now}`;
      const newAsg: TeacherAssignment = {
        id: `TAS-${now}-${Math.floor(Math.random() * 1000)}`,
        sessionId: payload.sessionId,
        teacherId: payload.teacherId,
        subjectId,
        classId: payload.classId,
        sectionId: payload.sectionId,
        assignedDate: new Date().toISOString().slice(0, 10),
      };

      setDb((prev) => {
        const nextSubjects = targetSubject
          ? prev.subjects.map((s) =>
              s.id === targetSubject.id
                ? {
                    ...s,
                    description: payload.description.trim() || s.description,
                    status: payload.status,
                  }
                : s
            )
          : [
              ...prev.subjects,
              {
                id: subjectId,
                name: trimmedName,
                code: normalizedCode,
                department: payload.department.trim() || 'General',
                type: payload.type,
                defaultMaxMarks: Number(payload.defaultMaxMarks) || 100,
                defaultPassMarks: Number(payload.defaultPassMarks) || 40,
                description: payload.description.trim(),
                status: payload.status,
              },
            ];

        const nextClasses = prev.classes.map((c) =>
          c.id === payload.classId
            ? { ...c, subjectIds: Array.from(new Set([...c.subjectIds, subjectId])) }
            : c
        );

        return {
          ...prev,
          subjects: nextSubjects,
          classes: nextClasses,
          teacherAssignments: [newAsg, ...prev.teacherAssignments],
          activityLogs: logActivity(
            'Subjects',
            `${targetSubject ? 'Assigned' : 'Created & assigned'} subject ${trimmedName} (${normalizedCode}) to ${validClass.name} ${validSection.name} (${validTeacher.fullName}).`,
            prev
          ),
        };
      });

      return {
        ok: true,
        message: `Subject "${trimmedName}" assigned to ${validClass.name} (${validSection.name}) — ${validTeacher.fullName}.`,
      };
    },
    [db.classes, db.sections, db.subjects, db.teacherAssignments, db.teachers, logActivity]
  );

  const updateSubjectWithAssignment = useCallback(
    (payload: {
      subject: Subject;
      assignmentId: string | null;
      sessionId: string;
      classId: string;
      sectionId: string;
      teacherId: string;
    }): ActionResult => {
      const trimmedName = payload.subject.name.trim();
      const normalizedCode = payload.subject.code.trim().toUpperCase();
      if (!trimmedName || !normalizedCode) {
        return { ok: false, message: 'Subject name and subject code are required.' };
      }
      if (!payload.sessionId || !payload.classId || !payload.sectionId || !payload.teacherId) {
        return { ok: false, message: 'Please select Academic Session, Class, Section, and Teacher under Assign To.' };
      }

      const dupCode = db.subjects.some(
        (s) => s.id !== payload.subject.id && s.code.trim().toUpperCase() === normalizedCode
      );
      if (dupCode) {
        return { ok: false, message: `Subject code "${normalizedCode}" already exists on another subject.` };
      }

      const validClass = db.classes.find((c) => c.id === payload.classId && c.sessionId === payload.sessionId);
      if (!validClass) {
        return { ok: false, message: 'Selected class does not belong to the chosen academic session.' };
      }
      const validSection = db.sections.find(
        (s) => s.id === payload.sectionId && s.classId === payload.classId && s.sessionId === payload.sessionId
      );
      if (!validSection) {
        return { ok: false, message: 'Selected section does not belong to the chosen class and academic session.' };
      }
      const validTeacher = db.teachers.find((t) => t.id === payload.teacherId);
      if (!validTeacher) {
        return { ok: false, message: 'Selected teacher was not found.' };
      }

      const dupAssignment = db.teacherAssignments.some(
        (a) =>
          a.id !== payload.assignmentId &&
          a.sessionId === payload.sessionId &&
          a.classId === payload.classId &&
          a.sectionId === payload.sectionId &&
          a.subjectId === payload.subject.id
      );
      if (dupAssignment) {
        return {
          ok: false,
          message: `Duplicate assignment: "${trimmedName}" is already assigned to ${validClass.name} — ${validSection.name} for this academic session.`,
        };
      }

      const updatedSub: Subject = {
        ...payload.subject,
        name: trimmedName,
        code: normalizedCode,
        department: payload.subject.department.trim() || 'General',
        description: payload.subject.description.trim(),
        status: payload.subject.status || 'Active',
      };

      setDb((prev) => {
        const oldAssignment = payload.assignmentId
          ? prev.teacherAssignments.find((a) => a.id === payload.assignmentId)
          : undefined;

        const nextAssignments = payload.assignmentId
          ? prev.teacherAssignments.map((a) =>
              a.id === payload.assignmentId
                ? {
                    ...a,
                    sessionId: payload.sessionId,
                    classId: payload.classId,
                    sectionId: payload.sectionId,
                    teacherId: payload.teacherId,
                  }
                : a
            )
          : [
              {
                id: `TAS-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                sessionId: payload.sessionId,
                teacherId: payload.teacherId,
                subjectId: updatedSub.id,
                classId: payload.classId,
                sectionId: payload.sectionId,
                assignedDate: new Date().toISOString().slice(0, 10),
              },
              ...prev.teacherAssignments,
            ];

        const nextClasses = prev.classes.map((c) => {
          let ids = c.subjectIds;
          if (oldAssignment && oldAssignment.classId === c.id && oldAssignment.classId !== payload.classId) {
            const stillUsedInOldClass = nextAssignments.some(
              (a) => a.classId === oldAssignment.classId && a.subjectId === updatedSub.id
            );
            if (!stillUsedInOldClass) {
              ids = ids.filter((id) => id !== updatedSub.id);
            }
          }
          if (c.id === payload.classId) {
            ids = Array.from(new Set([...ids, updatedSub.id]));
          }
          return ids === c.subjectIds ? c : { ...c, subjectIds: ids };
        });

        return {
          ...prev,
          subjects: prev.subjects.map((s) => (s.id === updatedSub.id ? updatedSub : s)),
          classes: nextClasses,
          teacherAssignments: nextAssignments,
          activityLogs: logActivity(
            'Subjects',
            `Updated subject ${updatedSub.name} (${updatedSub.code}) assignment to ${validClass.name} ${validSection.name} (${validTeacher.fullName}).`,
            prev
          ),
        };
      });

      return { ok: true, message: `Subject "${trimmedName}" and assignment updated.` };
    },
    [db.classes, db.sections, db.subjects, db.teacherAssignments, db.teachers, logActivity]
  );

  const deleteSubjectAssignment = useCallback(
    (subjectId: string, assignmentId: string | null): ActionResult => {
      const sub = db.subjects.find((s) => s.id === subjectId);
      if (!sub) return { ok: false, message: 'Subject not found.' };

      const otherAssignments = db.teacherAssignments.filter(
        (a) => a.subjectId === subjectId && a.id !== assignmentId
      );
      const usedInMarks = db.examMarks.some((m) => m.subjectId === subjectId);

      if (!assignmentId) {
        if (usedInMarks) {
          return { ok: false, message: 'Cannot delete a subject that has historical exam mark records.' };
        }
        setDb((prev) => ({
          ...prev,
          subjects: prev.subjects.filter((s) => s.id !== subjectId),
          classes: prev.classes.map((c) =>
            isSessionLocked(c.sessionId) ? c : { ...c, subjectIds: c.subjectIds.filter((id) => id !== subjectId) }
          ),
          activityLogs: logActivity('Subjects', `Deleted subject ${sub.name} (${sub.code}).`, prev),
        }));
        return { ok: true, message: `Subject "${sub.name}" removed.` };
      }

      const targetAsg = db.teacherAssignments.find((a) => a.id === assignmentId);
      const shouldRemoveCatalogSubject = otherAssignments.length === 0 && !usedInMarks;

      setDb((prev) => {
        const nextAssignments = prev.teacherAssignments.filter((a) => a.id !== assignmentId);
        const nextClasses = prev.classes.map((c) => {
          if (shouldRemoveCatalogSubject) {
            return { ...c, subjectIds: c.subjectIds.filter((id) => id !== subjectId) };
          }
          if (targetAsg && c.id === targetAsg.classId) {
            const stillInClass = nextAssignments.some((a) => a.classId === c.id && a.subjectId === subjectId);
            if (!stillInClass) {
              return { ...c, subjectIds: c.subjectIds.filter((id) => id !== subjectId) };
            }
          }
          return c;
        });

        return {
          ...prev,
          subjects: shouldRemoveCatalogSubject ? prev.subjects.filter((s) => s.id !== subjectId) : prev.subjects,
          classes: nextClasses,
          teacherAssignments: nextAssignments,
          activityLogs: logActivity(
            'Subjects',
            shouldRemoveCatalogSubject
              ? `Deleted subject ${sub.name} (${sub.code}) and its assignment.`
              : `Removed assignment for ${sub.name} (${sub.code}).`,
            prev
          ),
        };
      });

      return {
        ok: true,
        message: shouldRemoveCatalogSubject
          ? `Subject "${sub.name}" and its assignment removed.`
          : `Subject assignment for "${sub.name}" removed.`,
      };
    },
    [db.examMarks, db.subjects, db.teacherAssignments, isSessionLocked, logActivity]
  );

  // Module 9: Student Promotion
  const promoteStudents = useCallback(
    ({
      fromSessionId,
      toSessionId,
      items,
    }: {
      fromSessionId: string;
      toSessionId: string;
      items: {
        studentId: string;
        fromClassId: string;
        fromSectionId: string;
        fromRollNumber: string;
        toClassId: string;
        toSectionId: string;
        toRollNumber: string;
        status: PromotionRecord['status'];
        remarks: string;
      }[];
    }): ActionResult => {
      if (fromSessionId === toSessionId) {
        return { ok: false, message: 'Source and destination academic sessions must be different.' };
      }
      if (isSessionLocked(toSessionId)) {
        return { ok: false, message: 'Destination session is Closed or Archived and cannot accept new enrollments.' };
      }

      const duplicateStudents = items.filter((item) =>
        db.promotions.some(
          (p) => p.studentId === item.studentId && p.fromSessionId === fromSessionId && p.toSessionId === toSessionId
        )
      );
      if (duplicateStudents.length > 0) {
        return {
          ok: false,
          message: `Duplicate promotion prevented: ${duplicateStudents.length} selected student(s) already have a promotion record for this session transition.`,
        };
      }

      const today = new Date().toISOString().slice(0, 10);
      const newPromotions: PromotionRecord[] = [];
      const newEnrollments: StudentEnrollment[] = [];

      items.forEach((item, idx) => {
        newPromotions.push({
          id: `PRM-${Date.now()}-${idx}`,
          studentId: item.studentId,
          fromSessionId,
          toSessionId,
          fromClassId: item.fromClassId,
          fromSectionId: item.fromSectionId,
          fromRollNumber: item.fromRollNumber,
          toClassId: item.toClassId,
          toSectionId: item.toSectionId,
          toRollNumber: item.toRollNumber,
          status: item.status,
          promotedDate: today,
          remarks: item.remarks,
        });

        if (item.status === 'Promoted' || item.status === 'Retained') {
          newEnrollments.push({
            id: `ENR-${Date.now()}-${idx}`,
            studentId: item.studentId,
            sessionId: toSessionId,
            classId: item.toClassId,
            sectionId: item.toSectionId,
            rollNumber: item.toRollNumber,
            status: 'Active',
            enrolledDate: today,
          });
        }
      });

      setDb((prev) => ({
        ...prev,
        promotions: [...newPromotions, ...prev.promotions],
        // Preserve historical enrollments completely; only update status label on source session enrollment without overwriting class/section/roll
        enrollments: [
          ...newEnrollments,
          ...prev.enrollments.map((enr) => {
            const match = items.find((i) => i.studentId === enr.studentId && enr.sessionId === fromSessionId);
            return match ? { ...enr, status: match.status } : enr;
          }),
        ],
        students: prev.students.map((stu) => {
          const match = items.find((i) => i.studentId === stu.id);
          if (!match) return stu;
          if (match.status === 'Left School') return { ...stu, status: 'Left' };
          if (match.status === 'Transferred') return { ...stu, status: 'Transferred' };
          return stu;
        }),
        activityLogs: logActivity(
          'Student Promotion',
          `Processed ${items.length} student promotion decision(s) to new session.`,
          prev
        ),
      }));

      return { ok: true, message: `Successfully processed ${items.length} student(s). Historical records preserved.` };
    },
    [db.promotions, isSessionLocked, logActivity]
  );

  // Module 11: Fees
  const saveFeeStructure = useCallback(
    (structure: Omit<FeeStructure, 'id'> & { id?: string }): ActionResult => {
      if (isSessionLocked(structure.sessionId)) {
        return { ok: false, message: 'Cannot modify fee structures in a Closed or Archived session.' };
      }
      setDb((prev) => {
        const existingIdx = prev.feeStructures.findIndex(
          (f) => f.id === structure.id || (f.sessionId === structure.sessionId && f.classId === structure.classId)
        );
        let next = [...prev.feeStructures];
        if (existingIdx >= 0) {
          next[existingIdx] = { ...next[existingIdx], ...structure };
        } else {
          next.push({ ...structure, id: `FS-${Date.now()}` });
        }
        return {
          ...prev,
          feeStructures: next,
          activityLogs: logActivity('Fees Management', `Saved fee structure for class ${structure.classId}.`, prev),
        };
      });
      return { ok: true, message: 'Fee structure saved.' };
    },
    [isSessionLocked, logActivity]
  );

  const computeChallanStatus = (totalAmount: number, paidAmount: number, dueDate: string): FeeChallan['status'] => {
    if (paidAmount >= totalAmount && totalAmount > 0) return 'Paid';
    if (paidAmount > 0) return 'Partially Paid';
    const today = new Date().toISOString().slice(0, 10);
    if (dueDate && dueDate < today) return 'Overdue';
    return 'Unpaid';
  };

  const generateFeeChallan = useCallback(
    (
      challanData: Omit<FeeChallan, 'id' | 'challanNumber' | 'payments' | 'paidAmount' | 'status'>
    ): ActionResult & { challan?: FeeChallan } => {
      if (isSessionLocked(challanData.sessionId)) {
        return { ok: false, message: 'Cannot generate fees in a Closed or Archived session.' };
      }
      const targetStudent = db.students.find((s) => s.id === challanData.studentId);
      if (targetStudent?.status === 'Left') {
        return { ok: false, message: 'Cannot generate a new fee record for a student marked as Left.' };
      }
      if (challanData.totalAmount <= 0) {
        return { ok: false, message: 'Fee amount must be greater than zero.' };
      }
      const normalizedType = (challanData.feeType || 'Tuition Fee').trim().toLowerCase();
      const normalizedMonth = challanData.month.trim().toLowerCase();
      const dup = db.feeChallans.some(
        (c) =>
          c.sessionId === challanData.sessionId &&
          c.studentId === challanData.studentId &&
          (c.feeType || 'Tuition Fee').trim().toLowerCase() === normalizedType &&
          c.month.trim().toLowerCase() === normalizedMonth
      );
      if (dup) {
        return {
          ok: false,
          message: `A ${challanData.feeType || 'fee'} record for ${challanData.month} already exists for this student in this session.`,
        };
      }
      const num = 250000 + db.feeChallans.length + Math.floor(Math.random() * 900);
      const initialStatus = computeChallanStatus(challanData.totalAmount, 0, challanData.dueDate);
      const newChallan: FeeChallan = {
        ...challanData,
        feeType: challanData.feeType?.trim() || 'Tuition Fee',
        description: challanData.description?.trim() || '',
        id: `CH-${Date.now()}-${Math.floor(Math.random() * 100)}`,
        challanNumber: `${db.settings.feeSettings.challanPrefix}-${num}`,
        paidAmount: 0,
        status: initialStatus,
        payments: [],
      };
      setDb((prev) => ({
        ...prev,
        feeChallans: [newChallan, ...prev.feeChallans],
        activityLogs: logActivity(
          'Fees Management',
          `Generated ${newChallan.feeType} (${newChallan.challanNumber}) for ${challanData.studentId}.`,
          prev
        ),
      }));
      return { ok: true, message: `Fee record ${newChallan.challanNumber} generated.`, challan: newChallan };
    },
    [db.feeChallans, db.settings.feeSettings.challanPrefix, isSessionLocked, logActivity]
  );

  const recordFeePayment = useCallback(
    (
      challanId: string,
      payment: Omit<FeePaymentEntry, 'id' | 'receiptNumber'> & { receiptNumber?: string }
    ): ActionResult & { updatedChallan?: FeeChallan; paymentEntry?: FeePaymentEntry } => {
      const target = db.feeChallans.find((c) => c.id === challanId);
      if (!target) return { ok: false, message: 'Fee record not found.' };
      if (isSessionLocked(target.sessionId)) {
        return { ok: false, message: 'Cannot record payments for a Closed or Archived session.' };
      }
      if (payment.amount <= 0) return { ok: false, message: 'Payment amount must be greater than zero.' };
      const existingPaid = target.payments.reduce((sum, p) => sum + p.amount, 0);
      const effectivePaid = Math.max(target.paidAmount, existingPaid);
      const remaining = Math.max(0, target.totalAmount - effectivePaid);
      if (remaining <= 0) {
        return { ok: false, message: 'This fee record is already fully paid.' };
      }
      if (payment.amount > remaining) {
        return { ok: false, message: `Amount exceeds remaining outstanding balance (${remaining}).` };
      }
      const generatedReceipt = `RCPT-${Math.floor(100000 + Math.random() * 900000)}`;
      const customTxn = payment.transactionNumber?.trim() || payment.receiptNumber?.trim();
      const newEntry: FeePaymentEntry = {
        id: `PAY-${Date.now()}-${Math.floor(Math.random() * 100)}`,
        amount: payment.amount,
        date: payment.date,
        method: payment.method,
        receiptNumber: customTxn || generatedReceipt,
        transactionNumber: customTxn || undefined,
        note: payment.note,
      };
      const nextPayments = [...target.payments, newEntry];
      const newPaid = nextPayments.reduce((sum, p) => sum + p.amount, 0);
      const newStatus = computeChallanStatus(target.totalAmount, newPaid, target.dueDate);
      const updatedChallan: FeeChallan = {
        ...target,
        paidAmount: newPaid,
        status: newStatus,
        payments: nextPayments,
      };
      setDb((prev) => ({
        ...prev,
        feeChallans: prev.feeChallans.map((c) => (c.id === challanId ? updatedChallan : c)),
        activityLogs: logActivity(
          'Fees Management',
          `Recorded payment ${newEntry.receiptNumber} (${payment.amount}) for ${target.challanNumber}.`,
          prev
        ),
      }));
      return {
        ok: true,
        message: `Payment recorded (Receipt ${newEntry.receiptNumber}).`,
        updatedChallan,
        paymentEntry: newEntry,
      };
    },
    [db.feeChallans, isSessionLocked, logActivity]
  );

  const updateChallanAdjustments = useCallback(
    (challanId: string, discount: number, fine: number): ActionResult => {
      const target = db.feeChallans.find((c) => c.id === challanId);
      if (!target) return { ok: false, message: 'Challan not found.' };
      if (isSessionLocked(target.sessionId)) {
        return { ok: false, message: 'Closed session fee challans are read-only.' };
      }
      const nextTotal = Math.max(0, target.tuitionAmount + target.otherCharges - discount + fine);
      const nextStatus = computeChallanStatus(nextTotal, target.paidAmount, target.dueDate);
      setDb((prev) => ({
        ...prev,
        feeChallans: prev.feeChallans.map((c) =>
          c.id === challanId ? { ...c, discount, fine, totalAmount: nextTotal, status: nextStatus } : c
        ),
      }));
      return { ok: true, message: 'Discount/fine updated.' };
    },
    [db.feeChallans, isSessionLocked]
  );

  // Module 12: Exams & Results
  const addExam = useCallback(
    (exam: Omit<Exam, 'id'>): ActionResult => {
      if (isSessionLocked(exam.sessionId)) {
        return { ok: false, message: 'Cannot create exams in a Closed or Archived session.' };
      }
      const newExam: Exam = { ...exam, id: `EXM-${Date.now()}` };
      setDb((prev) => ({
        ...prev,
        exams: [newExam, ...prev.exams],
        activityLogs: logActivity('Exams & Results', `Created exam "${newExam.name}".`, prev),
      }));
      return { ok: true, message: `Exam "${newExam.name}" created.` };
    },
    [isSessionLocked, logActivity]
  );

  const updateExam = useCallback(
    (exam: Exam): ActionResult => {
      if (isSessionLocked(exam.sessionId)) {
        return { ok: false, message: 'Closed or Archived session exams are read-only.' };
      }
      setDb((prev) => ({
        ...prev,
        exams: prev.exams.map((e) => (e.id === exam.id ? exam : e)),
        activityLogs: logActivity('Exams & Results', `Updated exam "${exam.name}".`, prev),
      }));
      return { ok: true, message: `Exam "${exam.name}" updated.` };
    },
    [isSessionLocked, logActivity]
  );

  const deleteExam = useCallback(
    (examId: string): ActionResult => {
      const target = db.exams.find((e) => e.id === examId);
      if (!target) return { ok: false, message: 'Exam not found.' };
      if (isSessionLocked(target.sessionId)) {
        return { ok: false, message: 'Cannot delete exams from a Closed or Archived session.' };
      }
      setDb((prev) => ({
        ...prev,
        exams: prev.exams.filter((e) => e.id !== examId),
        examMarks: prev.examMarks.filter((m) => m.examId !== examId),
        activityLogs: logActivity('Exams & Results', `Deleted exam "${target.name}".`, prev),
      }));
      return { ok: true, message: 'Exam deleted.' };
    },
    [db.exams, isSessionLocked, logActivity]
  );

  const saveExamMarks = useCallback(
    (_records: Omit<ExamMarkRecord, 'id'>[]): ActionResult => {
      return {
        ok: false,
        message: 'Administrator permissions do not allow adding, editing, or deleting obtained marks.',
      };
    },
    []
  );

  const saveSubjectFullMarks = useCallback(
    (payload: {
      sessionId: string;
      classId: string;
      sectionId: string;
      subjectId: string;
      fullMarks: number;
    }): ActionResult => {
      if (!payload.sessionId || !payload.classId || !payload.sectionId || !payload.subjectId) {
        return { ok: false, message: 'Academic Session, Class, Section, and Subject are required.' };
      }
      if (isSessionLocked(payload.sessionId)) {
        return { ok: false, message: 'Cannot configure full marks in a Closed or Archived session.' };
      }
      const parsedFullMarks = Number(payload.fullMarks);
      if (!Number.isFinite(parsedFullMarks) || parsedFullMarks < 1 || parsedFullMarks > 1000) {
        return { ok: false, message: 'Full Marks must be a valid number between 1 and 1000.' };
      }

      const cls = db.classes.find((c) => c.id === payload.classId && c.sessionId === payload.sessionId);
      const sec = db.sections.find(
        (s) => s.id === payload.sectionId && s.classId === payload.classId && s.sessionId === payload.sessionId
      );
      const sub = db.subjects.find((s) => s.id === payload.subjectId);
      if (!cls || !sec || !sub) {
        return { ok: false, message: 'Selected Class, Section, or Subject is invalid for this session.' };
      }

      const today = new Date().toISOString().slice(0, 10);
      setDb((prev) => {
        const list = prev.subjectFullMarks || [];
        const existingIdx = list.findIndex(
          (item) =>
            item.sessionId === payload.sessionId &&
            item.classId === payload.classId &&
            item.sectionId === payload.sectionId &&
            item.subjectId === payload.subjectId
        );

        const nextConfigs = [...list];
        if (existingIdx >= 0) {
          nextConfigs[existingIdx] = {
            ...nextConfigs[existingIdx],
            fullMarks: parsedFullMarks,
            updatedAt: today,
          };
        } else {
          nextConfigs.unshift({
            id: `SFM-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            sessionId: payload.sessionId,
            classId: payload.classId,
            sectionId: payload.sectionId,
            subjectId: payload.subjectId,
            fullMarks: parsedFullMarks,
            updatedAt: today,
          });
        }

        // Sync existing marks maxMarks and prevent obtainedMarks from exceeding Full Marks
        const nextMarks = prev.examMarks.map((m) => {
          if (
            m.sessionId === payload.sessionId &&
            m.classId === payload.classId &&
            m.sectionId === payload.sectionId &&
            m.subjectId === payload.subjectId
          ) {
            return {
              ...m,
              maxMarks: parsedFullMarks,
              obtainedMarks: Math.min(m.obtainedMarks, parsedFullMarks),
            };
          }
          return m;
        });

        return {
          ...prev,
          subjectFullMarks: nextConfigs,
          examMarks: nextMarks,
          activityLogs: logActivity(
            'Exams & Results',
            `Configured Full Marks (${parsedFullMarks}) for ${sub.name} in ${cls.name} ${sec.name}.`,
            prev
          ),
        };
      });

      return {
        ok: true,
        message: `Full Marks set to ${parsedFullMarks} for ${sub.name} (${cls.name} · ${sec.name}).`,
      };
    },
    [db.classes, db.sections, db.subjects, isSessionLocked, logActivity]
  );

  const deleteSubjectFullMarks = useCallback(
    (configId: string): ActionResult => {
      const target = (db.subjectFullMarks || []).find((c) => c.id === configId);
      if (!target) return { ok: false, message: 'Full marks configuration not found.' };
      if (isSessionLocked(target.sessionId)) {
        return { ok: false, message: 'Cannot remove configuration from a Closed or Archived session.' };
      }
      setDb((prev) => ({
        ...prev,
        subjectFullMarks: (prev.subjectFullMarks || []).filter((c) => c.id !== configId),
        activityLogs: logActivity('Exams & Results', 'Removed subject full marks override.', prev),
      }));
      return { ok: true, message: 'Subject full marks configuration removed.' };
    },
    [db.subjectFullMarks, isSessionLocked, logActivity]
  );

  // Module 13: Timetable (with strict conflict detection)
  const validateTimetableConflict = useCallback(
    (entry: Omit<TimetableEntry, 'id'>, ignoreId?: string): string | null => {
      const sameDayEntries = db.timetable.filter(
        (t) => t.sessionId === entry.sessionId && t.day === entry.day && t.id !== ignoreId
      );

      const timeOverlaps = (aStart: string, aEnd: string, bStart: string, bEnd: string, pA: number, pB: number) => {
        if (pA === pB) return true;
        return aStart < bEnd && bStart < aEnd;
      };

      for (const existing of sameDayEntries) {
        if (!timeOverlaps(entry.startTime, entry.endTime, existing.startTime, existing.endTime, entry.periodNumber, existing.periodNumber)) {
          continue;
        }
        if (existing.sectionId === entry.sectionId) {
          return `Section conflict: This class/section already has Period ${existing.periodNumber} (${existing.startTime}–${existing.endTime}) scheduled on ${entry.day}.`;
        }
        if (existing.teacherId === entry.teacherId) {
          const teacher = db.teachers.find((t) => t.id === entry.teacherId);
          return `Teacher conflict: ${teacher?.fullName || 'Selected teacher'} is already assigned to another section during Period ${existing.periodNumber} (${existing.startTime}–${existing.endTime}) on ${entry.day}.`;
        }
        if (existing.room.trim().toLowerCase() === entry.room.trim().toLowerCase()) {
          return `Classroom conflict: Room ${entry.room} is already occupied during Period ${existing.periodNumber} on ${entry.day}.`;
        }
      }
      return null;
    },
    [db.teachers, db.timetable]
  );

  const addTimetableEntry = useCallback(
    (entry: Omit<TimetableEntry, 'id'>): ActionResult => {
      if (isSessionLocked(entry.sessionId)) {
        return { ok: false, message: 'Cannot modify timetables in a Closed or Archived session.' };
      }
      if (entry.startTime >= entry.endTime) {
        return { ok: false, message: 'End time must be after start time.' };
      }
      const conflict = validateTimetableConflict(entry);
      if (conflict) return { ok: false, message: conflict };

      const newEntry: TimetableEntry = { ...entry, id: `TT-${Date.now()}` };
      setDb((prev) => ({
        ...prev,
        timetable: [...prev.timetable, newEntry],
        activityLogs: logActivity('Timetable', `Added ${entry.day} Period ${entry.periodNumber} timetable slot.`, prev),
      }));
      return { ok: true, message: 'Timetable entry added.' };
    },
    [isSessionLocked, logActivity, validateTimetableConflict]
  );

  const updateTimetableEntry = useCallback(
    (entry: TimetableEntry): ActionResult => {
      if (isSessionLocked(entry.sessionId)) {
        return { ok: false, message: 'Closed or Archived session timetables are read-only.' };
      }
      if (entry.startTime >= entry.endTime) {
        return { ok: false, message: 'End time must be after start time.' };
      }
      const conflict = validateTimetableConflict(entry, entry.id);
      if (conflict) return { ok: false, message: conflict };

      setDb((prev) => ({
        ...prev,
        timetable: prev.timetable.map((t) => (t.id === entry.id ? entry : t)),
        activityLogs: logActivity('Timetable', `Updated ${entry.day} Period ${entry.periodNumber} timetable slot.`, prev),
      }));
      return { ok: true, message: 'Timetable entry updated.' };
    },
    [isSessionLocked, logActivity, validateTimetableConflict]
  );

  const deleteTimetableEntry = useCallback(
    (entryId: string): ActionResult => {
      const target = db.timetable.find((t) => t.id === entryId);
      if (!target) return { ok: false, message: 'Entry not found.' };
      if (isSessionLocked(target.sessionId)) {
        return { ok: false, message: 'Closed or Archived session timetables are read-only.' };
      }
      setDb((prev) => ({
        ...prev,
        timetable: prev.timetable.filter((t) => t.id !== entryId),
      }));
      return { ok: true, message: 'Timetable entry deleted.' };
    },
    [db.timetable, isSessionLocked]
  );

  // Module 14: Notices
  const addNotice = useCallback(
    (notice: Omit<Notice, 'id' | 'createdAt'>): ActionResult => {
      const newNotice: Notice = {
        ...notice,
        id: `NTC-${Date.now()}`,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setDb((prev) => ({
        ...prev,
        notices: [newNotice, ...prev.notices],
        activityLogs: logActivity('Notices & Messages', `Created notice "${newNotice.title}" for ${newNotice.audience}.`, prev),
      }));
      return { ok: true, message: `Notice "${newNotice.title}" saved.` };
    },
    [logActivity]
  );

  const updateNotice = useCallback(
    (notice: Notice): ActionResult => {
      setDb((prev) => ({
        ...prev,
        notices: prev.notices.map((n) => (n.id === notice.id ? notice : n)),
        activityLogs: logActivity('Notices & Messages', `Updated notice "${notice.title}".`, prev),
      }));
      return { ok: true, message: 'Notice updated.' };
    },
    [logActivity]
  );

  const deleteNotice = useCallback(
    (noticeId: string): ActionResult => {
      setDb((prev) => ({
        ...prev,
        notices: prev.notices.filter((n) => n.id !== noticeId),
      }));
      return { ok: true, message: 'Notice deleted.' };
    },
    []
  );

  const toggleNoticePublish = useCallback(
    (noticeId: string): ActionResult => {
      const target = db.notices.find((n) => n.id === noticeId);
      if (!target) return { ok: false, message: 'Notice not found.' };
      const nextStatus = target.status === 'Published' ? 'Unpublished' : 'Published';
      setDb((prev) => ({
        ...prev,
        notices: prev.notices.map((n) => (n.id === noticeId ? { ...n, status: nextStatus } : n)),
        activityLogs: logActivity('Notices & Messages', `${nextStatus} notice "${target.title}".`, prev),
      }));
      return { ok: true, message: `Notice ${nextStatus.toLowerCase()}.` };
    },
    [db.notices, logActivity]
  );

  // Module 16: Settings (100% Frontend LocalStorage)
  const updateSettings = useCallback(
    (settings: SchoolSettings): ActionResult => {
      setDb((prev) => ({
        ...prev,
        settings: {
          ...settings,
          schoolName: OFFICIAL_SCHOOL_NAME,
          schoolLogo: OFFICIAL_SCHOOL_LOGO,
        },
        activityLogs: logActivity('Settings', 'Updated Master School System configuration.', prev),
      }));
      setAuth((prev) =>
        prev.isAuthenticated
          ? {
              ...prev,
              email: settings.adminProfile.email.trim().toLowerCase() || prev.email,
              name: settings.adminProfile.name.trim() || prev.name,
            }
          : prev
      );
      return { ok: true, message: 'Settings saved successfully.' };
    },
    [logActivity]
  );

  const changeAdminPassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<ActionResult> => {
      let storedPassword = DEMO_ADMIN_PASSWORD;
      try {
        storedPassword = localStorage.getItem(ADMIN_PWD_STORAGE_KEY) || DEMO_ADMIN_PASSWORD;
      } catch {
        storedPassword = DEMO_ADMIN_PASSWORD;
      }
      if (currentPassword !== storedPassword) {
        return { ok: false, message: 'Current password is incorrect.' };
      }
      if (newPassword.length < 6) {
        return { ok: false, message: 'New password must be at least 6 characters long.' };
      }
      try {
        localStorage.setItem(ADMIN_PWD_STORAGE_KEY, newPassword);
      } catch {
        return { ok: false, message: 'Unable to save password in browser storage.' };
      }
      setDb((prev) => ({
        ...prev,
        activityLogs: logActivity('Settings', 'Updated administrator portal demo password.', prev),
      }));
      return { ok: true, message: 'Administrator password updated in local storage.' };
    },
    [logActivity]
  );

  const verifyAdminRecoveryEmail = useCallback(
    (email: string): ActionResult => {
      const normalized = email.trim().toLowerCase();
      if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
        return { ok: false, message: 'Please enter a valid email address.' };
      }
      const configuredEmail = (db.settings.adminProfile.email || DEMO_ADMIN_EMAIL).trim().toLowerCase();
      const matches = normalized === DEMO_ADMIN_EMAIL || normalized === configuredEmail;
      if (!matches) {
        return { ok: false, message: 'No administrator account found with this email address.' };
      }
      return { ok: true, message: 'Administrator email verified.' };
    },
    [db.settings.adminProfile.email]
  );

  const resetAdminPasswordByEmail = useCallback(
    async (email: string, newPassword: string, confirmPassword: string): Promise<ActionResult> => {
      const emailCheck = verifyAdminRecoveryEmail(email);
      if (!emailCheck.ok) return emailCheck;
      if (!newPassword || newPassword.length < 6) {
        return { ok: false, message: 'New password must be at least 6 characters long.' };
      }
      if (newPassword !== confirmPassword) {
        return { ok: false, message: 'New password and confirm password do not match.' };
      }
      try {
        localStorage.setItem(ADMIN_PWD_STORAGE_KEY, newPassword);
      } catch {
        return { ok: false, message: 'Unable to save updated password in browser storage.' };
      }
      setDb((prev) => ({
        ...prev,
        activityLogs: logActivity('Authentication', `Reset administrator password for ${email.trim().toLowerCase()}.`, prev),
      }));
      return { ok: true, message: 'Password updated successfully. You can now log in with your new password.' };
    },
    [logActivity, verifyAdminRecoveryEmail]
  );

  return (
    <SchoolContext.Provider
      value={{
        db,
        auth,
        activeSession,
        selectedSessionId,
        selectedSession,
        isSelectedSessionReadOnly,
        isSessionLocked,
        setSelectedSessionId,
        sessionsPageFilter,
        setSessionsPageFilter,
        login,
        verifyAdminRecoveryEmail,
        resetAdminPasswordByEmail,
        logout,
        resetDemoData,
        addSession,
        updateSession,
        deleteSession,
        setActiveSession,
        deactivateSession,
        changeSessionStatus,
        generateNextStudentId,
        addStudent,
        updateStudent,
        markStudentLeft,
        generateNextParentId,
        addParent,
        updateParent,
        updateParentStatus,
        deleteParent,
        linkStudentToParent,
        linkStudentsToParent,
        unlinkStudentFromParent,
        generateNextTeacherId,
        addTeacher,
        updateTeacher,
        changeTeacherStatus,
        addTeacherAssignment,
        removeTeacherAssignment,
        addTeacherSalary,
        markSalaryPaid,
        addClass,
        updateClass,
        addSection,
        updateSection,
        transferStudentSection,
        addSubject,
        updateSubject,
        deleteSubject,
        saveSubjectAssignment,
        updateSubjectWithAssignment,
        deleteSubjectAssignment,
        promoteStudents,
        saveFeeStructure,
        generateFeeChallan,
        recordFeePayment,
        updateChallanAdjustments,
        addExam,
        updateExam,
        deleteExam,
        saveExamMarks,
        saveSubjectFullMarks,
        deleteSubjectFullMarks,
        addTimetableEntry,
        updateTimetableEntry,
        deleteTimetableEntry,
        addNotice,
        updateNotice,
        deleteNotice,
        toggleNoticePublish,
        updateSettings,
        changeAdminPassword,
      }}
    >
      {children}
    </SchoolContext.Provider>
  );
};

export function useSchool() {
  const ctx = useContext(SchoolContext);
  if (!ctx) throw new Error('useSchool must be used within SchoolProvider');
  return ctx;
}
