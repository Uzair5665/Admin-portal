import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Printer,
  Search,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useToast } from '../context/ToastContext';
import { Teacher, TeacherAssignment, TeacherStatus, TeacherType } from '../types/school';
import { exportToCsv, formatCurrency, formatDateShort } from '../utils/exportPrint';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  Pagination,
  PrintPreviewModal,
  StatusLabel,
} from '../components/ui/CommonUI';

const TEACHER_TABS = [
  'Overview',
  'Personal Information',
  'Teaching Assignments',
  'Attendance History',
  'Salary History',
  'Employment History',
] as const;

type TeacherTab = (typeof TEACHER_TABS)[number];

type DraftSubjectAssignment = Omit<TeacherAssignment, 'id' | 'teacherId' | 'assignedDate'>;

function formatTeacherTypeLabel(type: TeacherType): string {
  if (type === 'Both') return 'Both (Class Incharge + Subject Teacher)';
  return type;
}

export const TeachersPage: React.FC = () => {
  const {
    db,
    activeSession,
    selectedSession,
    selectedSessionId,
    isSelectedSessionReadOnly,
    isSessionLocked,
    generateNextTeacherId,
    addTeacher,
    updateTeacher,
    changeTeacherStatus,
    addTeacherAssignment,
    removeTeacherAssignment,
    addTeacherSalary,
    markSalaryPaid,
  } = useSchool();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [teacherTypeFilter, setTeacherTypeFilter] = useState<'all' | TeacherType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TeacherStatus>('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [formOpen, setFormOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [profileTeacher, setProfileTeacher] = useState<Teacher | null>(null);
  const [profileTab, setProfileTab] = useState<TeacherTab>('Overview');
  const [leaveConfirmTeacher, setLeaveConfirmTeacher] = useState<Teacher | null>(null);
  const [leaveReason, setLeaveReason] = useState('');
  const [printOpen, setPrintOpen] = useState(false);

  // Teacher Registration / Edit Form State
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [dateOfBirth, setDateOfBirth] = useState('1988-05-10');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [defaultPassword, setDefaultPassword] = useState('');
  const [showDefaultPassword, setShowDefaultPassword] = useState(false);
  const [teacherType, setTeacherType] = useState<TeacherType>('Subject Teacher');
  const [formError, setFormError] = useState('');
  const [address, setAddress] = useState('');
  const [qualification, setQualification] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [experienceYears, setExperienceYears] = useState(5);
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().slice(0, 10));
  const [baseSalary, setBaseSalary] = useState(70000);
  const [status, setStatus] = useState<TeacherStatus>('Active');

  // Class Incharge Assignment State (when teacherType is 'Class Incharge' or 'Both')
  const [inchargeSessionId, setInchargeSessionId] = useState('');
  const [inchargeClassId, setInchargeClassId] = useState('');
  const [inchargeSectionId, setInchargeSectionId] = useState('');

  // Subject Teacher Assignment Builder State (when teacherType is 'Subject Teacher' or 'Both')
  const [draftAssignments, setDraftAssignments] = useState<DraftSubjectAssignment[]>([]);
  const [subAsgSessionId, setSubAsgSessionId] = useState('');
  const [subAsgClassId, setSubAsgClassId] = useState('');
  const [subAsgSectionId, setSubAsgSectionId] = useState('');
  const [subAsgSubjectId, setSubAsgSubjectId] = useState('');

  // Assignment Quick Add in Profile
  const [asgSubjectId, setAsgSubjectId] = useState('');
  const [asgClassId, setAsgClassId] = useState('');
  const [asgSectionId, setAsgSectionId] = useState('');

  // Salary Quick Add in Profile
  const [salMonth, setSalMonth] = useState('November 2025');
  const [salAllowances, setSalAllowances] = useState(4000);
  const [salDeductions, setSalDeductions] = useState(0);

  const unlockedSessions = useMemo(
    () => db.sessions.filter((s) => !isSessionLocked(s.id)),
    [db.sessions, isSessionLocked]
  );

  const defaultEditableSessionId = useMemo(() => {
    if (selectedSessionId && !isSessionLocked(selectedSessionId)) return selectedSessionId;
    if (activeSession && !isSessionLocked(activeSession.id)) return activeSession.id;
    return unlockedSessions[0]?.id || db.sessions[0]?.id || '';
  }, [selectedSessionId, activeSession, unlockedSessions, db.sessions, isSessionLocked]);

  const sessionClasses = useMemo(
    () => db.classes.filter((c) => c.sessionId === selectedSessionId).sort((a, b) => a.numericLevel - b.numericLevel),
    [db.classes, selectedSessionId]
  );
  const sessionSections = useMemo(
    () => db.sections.filter((s) => s.sessionId === selectedSessionId),
    [db.sections, selectedSessionId]
  );

  // Modal dynamic options for Class Incharge
  const inchargeClasses = useMemo(
    () => db.classes.filter((c) => c.sessionId === inchargeSessionId).sort((a, b) => a.numericLevel - b.numericLevel),
    [db.classes, inchargeSessionId]
  );
  const inchargeSections = useMemo(
    () => db.sections.filter((s) => s.sessionId === inchargeSessionId && s.classId === inchargeClassId),
    [db.sections, inchargeSessionId, inchargeClassId]
  );

  const selectedInchargeConflictTeacher = useMemo(() => {
    if (!inchargeSectionId) return null;
    const sec = db.sections.find((s) => s.id === inchargeSectionId);
    if (!sec?.classTeacherId) return null;
    if (editingTeacher && sec.classTeacherId === editingTeacher.id) return null;
    return db.teachers.find((t) => t.id === sec.classTeacherId) || null;
  }, [db.sections, db.teachers, inchargeSectionId, editingTeacher]);

  // Modal dynamic options for Subject Teacher assignments
  const subAsgClasses = useMemo(
    () => db.classes.filter((c) => c.sessionId === subAsgSessionId).sort((a, b) => a.numericLevel - b.numericLevel),
    [db.classes, subAsgSessionId]
  );
  const subAsgSections = useMemo(
    () => db.sections.filter((s) => s.sessionId === subAsgSessionId && s.classId === subAsgClassId),
    [db.sections, subAsgSessionId, subAsgClassId]
  );

  const teacherRows = useMemo(() => {
    return db.teachers
      .map((teacher) => {
        const sessionIncharge = db.sections.filter(
          (s) => s.classTeacherId === teacher.id && s.sessionId === selectedSessionId
        );
        const fallbackIncharge =
          sessionIncharge.length > 0
            ? sessionIncharge
            : db.sections.filter((s) => s.classTeacherId === teacher.id && !isSessionLocked(s.sessionId));
        const inchargeSections = fallbackIncharge;

        const assignments = db.teacherAssignments.filter(
          (a) =>
            a.teacherId === teacher.id &&
            (a.sessionId === selectedSessionId || !isSessionLocked(a.sessionId))
        );

        const resolvedType: TeacherType =
          teacher.teacherType ||
          (inchargeSections.length > 0 && assignments.length > 0
            ? 'Both'
            : inchargeSections.length > 0
              ? 'Class Incharge'
              : 'Subject Teacher');

        const classIds = Array.from(
          new Set([
            ...inchargeSections.map((s) => s.classId),
            ...assignments.map((a) => a.classId),
          ])
        );
        const classNames = classIds
          .map((id) => db.classes.find((c) => c.id === id)?.name)
          .filter((v): v is string => Boolean(v));

        const sectionIds = Array.from(
          new Set([
            ...inchargeSections.map((s) => s.id),
            ...assignments.map((a) => a.sectionId),
          ])
        );
        const sectionLabels = sectionIds
          .map((id) => {
            const sec = db.sections.find((s) => s.id === id);
            if (!sec) return null;
            const cls = db.classes.find((c) => c.id === sec.classId);
            const isIncharge = inchargeSections.some((inc) => inc.id === id);
            const prefix = classIds.length > 1 && cls ? `${cls.name} ` : '';
            return isIncharge ? `${prefix}${sec.name} (Incharge)` : `${prefix}${sec.name}`;
          })
          .filter((v): v is string => Boolean(v));

        const subjectIds = Array.from(new Set(assignments.map((a) => a.subjectId)));
        const subjectNames = subjectIds
          .map((id) => db.subjects.find((s) => s.id === id)?.name)
          .filter((v): v is string => Boolean(v));

        const sessionIds = Array.from(
          new Set([
            ...inchargeSections.map((s) => s.sessionId),
            ...assignments.map((a) => a.sessionId),
          ])
        );
        const sessionNames = sessionIds
          .map((id) => db.sessions.find((s) => s.id === id)?.name)
          .filter((v): v is string => Boolean(v));

        return {
          teacher,
          resolvedType,
          inchargeSections,
          assignments,
          subjectIds,
          classNames,
          sectionLabels,
          subjectNames,
          sessionNames,
        };
      })
      .filter(({ teacher, resolvedType, subjectIds, classNames, sectionLabels, subjectNames, sessionNames }) => {
        if (teacherTypeFilter !== 'all' && resolvedType !== teacherTypeFilter) return false;
        if (statusFilter !== 'all' && teacher.status !== statusFilter) return false;
        if (subjectFilter !== 'all' && !subjectIds.includes(subjectFilter)) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const match =
            teacher.fullName.toLowerCase().includes(q) ||
            teacher.id.toLowerCase().includes(q) ||
            teacher.email.toLowerCase().includes(q) ||
            teacher.qualification.toLowerCase().includes(q) ||
            teacher.specialization.toLowerCase().includes(q) ||
            teacher.phone.toLowerCase().includes(q) ||
            formatTeacherTypeLabel(resolvedType).toLowerCase().includes(q) ||
            classNames.some((c) => c.toLowerCase().includes(q)) ||
            sectionLabels.some((s) => s.toLowerCase().includes(q)) ||
            subjectNames.some((s) => s.toLowerCase().includes(q)) ||
            sessionNames.some((s) => s.toLowerCase().includes(q));
          if (!match) return false;
        }
        return true;
      });
  }, [
    db.teachers,
    db.sections,
    db.classes,
    db.teacherAssignments,
    db.subjects,
    db.sessions,
    selectedSessionId,
    isSessionLocked,
    teacherTypeFilter,
    statusFilter,
    subjectFilter,
    search,
  ]);

  const totalPages = Math.max(1, Math.ceil(teacherRows.length / pageSize));
  const paginatedRows = teacherRows.slice((page - 1) * pageSize, page * pageSize);

  const openAddModal = () => {
    const sesId = defaultEditableSessionId;
    const firstCls = db.classes
      .filter((c) => c.sessionId === sesId)
      .sort((a, b) => a.numericLevel - b.numericLevel)[0];
    const firstSec = db.sections.find((s) => s.sessionId === sesId && s.classId === firstCls?.id);

    setEditingTeacher(null);
    setFullName('');
    setGender('Male');
    setDateOfBirth('1988-05-10');
    setPhone('');
    setEmail('');
    setDefaultPassword('');
    setShowDefaultPassword(false);
    setTeacherType('Subject Teacher');
    setFormError('');
    setAddress('');
    setQualification('');
    setSpecialization('');
    setExperienceYears(5);
    setJoiningDate(new Date().toISOString().slice(0, 10));
    setBaseSalary(70000);
    setStatus('Active');

    setInchargeSessionId(sesId);
    setInchargeClassId(firstCls?.id || '');
    setInchargeSectionId('');

    setDraftAssignments([]);
    setSubAsgSessionId(sesId);
    setSubAsgClassId(firstCls?.id || '');
    setSubAsgSectionId(firstSec?.id || '');
    setSubAsgSubjectId('');

    setFormOpen(true);
  };

  const openEditModal = (t: Teacher) => {
    const existingIncharge =
      db.sections.find((s) => s.classTeacherId === t.id && s.sessionId === selectedSessionId) ||
      db.sections.find((s) => s.classTeacherId === t.id && !isSessionLocked(s.sessionId));

    const existingAssignments = db.teacherAssignments
      .filter((a) => a.teacherId === t.id && !isSessionLocked(a.sessionId))
      .map((a) => ({
        sessionId: a.sessionId,
        classId: a.classId,
        sectionId: a.sectionId,
        subjectId: a.subjectId,
      }));

    const inferredType: TeacherType =
      t.teacherType ||
      (existingIncharge && existingAssignments.length > 0
        ? 'Both'
        : existingIncharge
          ? 'Class Incharge'
          : 'Subject Teacher');

    const ciSesId = existingIncharge?.sessionId || defaultEditableSessionId;
    const ciFirstCls = db.classes
      .filter((c) => c.sessionId === ciSesId)
      .sort((a, b) => a.numericLevel - b.numericLevel)[0];

    const subSesId = defaultEditableSessionId;
    const subFirstCls = db.classes
      .filter((c) => c.sessionId === subSesId)
      .sort((a, b) => a.numericLevel - b.numericLevel)[0];
    const subFirstSec = db.sections.find((s) => s.sessionId === subSesId && s.classId === subFirstCls?.id);

    setEditingTeacher(t);
    setFullName(t.fullName);
    setGender(t.gender);
    setDateOfBirth(t.dateOfBirth);
    setPhone(t.phone);
    setEmail(t.email);
    setDefaultPassword('');
    setShowDefaultPassword(false);
    setTeacherType(inferredType);
    setFormError('');
    setAddress(t.address);
    setQualification(t.qualification);
    setSpecialization(t.specialization);
    setExperienceYears(t.experienceYears);
    setJoiningDate(t.joiningDate);
    setBaseSalary(t.baseSalary);
    setStatus(t.status);

    setInchargeSessionId(ciSesId);
    setInchargeClassId(existingIncharge?.classId || ciFirstCls?.id || '');
    setInchargeSectionId(existingIncharge?.id || '');

    setDraftAssignments(existingAssignments);
    setSubAsgSessionId(subSesId);
    setSubAsgClassId(subFirstCls?.id || '');
    setSubAsgSectionId(subFirstSec?.id || '');
    setSubAsgSubjectId('');

    setFormOpen(true);
  };

  const openProfile = (t: Teacher) => {
    const firstCls = sessionClasses[0];
    const firstSec = sessionSections.find((s) => s.classId === firstCls?.id);
    setProfileTeacher(t);
    setProfileTab('Overview');
    setAsgSubjectId(db.subjects[0]?.id || '');
    setAsgClassId(firstCls?.id || '');
    setAsgSectionId(firstSec?.id || '');
  };

  const handleAddDraftAssignment = () => {
    setFormError('');
    if (!subAsgSessionId || !subAsgClassId || !subAsgSectionId || !subAsgSubjectId) {
      const msg = 'Please select Academic Session, Class, Section, and Subject before adding.';
      setFormError(msg);
      showToast('error', 'Incomplete Assignment', msg);
      return;
    }
    const exists = draftAssignments.some(
      (a) =>
        a.sessionId === subAsgSessionId &&
        a.classId === subAsgClassId &&
        a.sectionId === subAsgSectionId &&
        a.subjectId === subAsgSubjectId
    );
    if (exists) {
      const msg = 'This subject assignment is already added for this teacher.';
      setFormError(msg);
      showToast('error', 'Duplicate Assignment', msg);
      return;
    }
    setDraftAssignments((prev) => [
      ...prev,
      {
        sessionId: subAsgSessionId,
        classId: subAsgClassId,
        sectionId: subAsgSectionId,
        subjectId: subAsgSubjectId,
      },
    ]);
    setSubAsgSubjectId('');
  };

  const handleRemoveDraftAssignment = (idx: number) => {
    setDraftAssignments((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!fullName.trim() || !phone.trim() || !qualification.trim() || !normalizedEmail) {
      const msg = 'Teacher name, phone, email address, and qualification are required.';
      setFormError(msg);
      showToast('error', 'Validation Error', msg);
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      const msg = 'Please enter a valid email address format.';
      setFormError(msg);
      showToast('error', 'Invalid Email', msg);
      return;
    }

    const duplicateEmail = db.teachers.some(
      (t) => t.id !== editingTeacher?.id && t.email.trim().toLowerCase() === normalizedEmail
    );
    if (duplicateEmail) {
      const msg = 'This email address is already registered to another teacher.';
      setFormError(msg);
      showToast('error', 'Duplicate Email', msg);
      return;
    }

    if (!editingTeacher) {
      if (!defaultPassword || defaultPassword.length < 6) {
        const msg = 'Default password is required and must be at least 6 characters.';
        setFormError(msg);
        showToast('error', 'Password Required', msg);
        return;
      }
    } else if (defaultPassword && defaultPassword.length < 6) {
      const msg = 'New password must be at least 6 characters.';
      setFormError(msg);
      showToast('error', 'Invalid Password', msg);
      return;
    }

    const needsIncharge = teacherType === 'Class Incharge' || teacherType === 'Both';
    const needsSubjects = teacherType === 'Subject Teacher' || teacherType === 'Both';

    if (needsIncharge) {
      if (!editingTeacher && (!inchargeClassId || !inchargeSectionId)) {
        const msg = 'Please select both Class and Section for the Class Incharge assignment.';
        setFormError(msg);
        showToast('error', 'Class Incharge Required', msg);
        return;
      }
      if (inchargeSectionId && selectedInchargeConflictTeacher) {
        const msg = `Selected section already has a Class Incharge assigned (${selectedInchargeConflictTeacher.fullName}). Choose another section or remove the existing Class Incharge first.`;
        setFormError(msg);
        showToast('error', 'Class Incharge Conflict', msg);
        return;
      }
    }

    let finalSubjectAssignments: DraftSubjectAssignment[] = [];
    if (needsSubjects) {
      finalSubjectAssignments = [...draftAssignments];
      if (subAsgSessionId && subAsgClassId && subAsgSectionId && subAsgSubjectId) {
        const alreadyInList = finalSubjectAssignments.some(
          (a) =>
            a.sessionId === subAsgSessionId &&
            a.classId === subAsgClassId &&
            a.sectionId === subAsgSectionId &&
            a.subjectId === subAsgSubjectId
        );
        if (!alreadyInList) {
          finalSubjectAssignments.push({
            sessionId: subAsgSessionId,
            classId: subAsgClassId,
            sectionId: subAsgSectionId,
            subjectId: subAsgSubjectId,
          });
        }
      }
    }

    const classInchargePayload =
      needsIncharge && inchargeSessionId && inchargeClassId && inchargeSectionId
        ? { sessionId: inchargeSessionId, classId: inchargeClassId, sectionId: inchargeSectionId }
        : null;

    if (editingTeacher) {
      const res = updateTeacher(
        {
          ...editingTeacher,
          fullName: fullName.trim(),
          gender,
          dateOfBirth,
          phone: phone.trim(),
          email: normalizedEmail,
          teacherType,
          address: address.trim(),
          qualification: qualification.trim(),
          specialization: specialization.trim(),
          experienceYears: Number(experienceYears) || 0,
          joiningDate,
          baseSalary: Number(baseSalary) || 0,
          status,
        },
        defaultPassword ? { password: defaultPassword } : undefined,
        {
          classIncharge: classInchargePayload,
          subjectAssignments: needsSubjects ? finalSubjectAssignments : [],
        }
      );
      if (res.ok) {
        showToast('success', 'Teacher Updated', res.message);
        setFormOpen(false);
      } else {
        setFormError(res.message);
        showToast('error', 'Update Failed', res.message);
      }
    } else {
      const res = addTeacher(
        {
          fullName: fullName.trim(),
          gender,
          dateOfBirth,
          phone: phone.trim(),
          email: normalizedEmail,
          teacherType,
          address: address.trim(),
          qualification: qualification.trim(),
          specialization: specialization.trim() || qualification.trim(),
          experienceYears: Number(experienceYears) || 0,
          joiningDate,
          baseSalary: Number(baseSalary) || 0,
          status,
        },
        finalSubjectAssignments,
        { password: defaultPassword },
        classInchargePayload
      );
      if (res.ok) {
        showToast('success', 'Teacher Added', res.message);
        setFormOpen(false);
      } else {
        setFormError(res.message);
        showToast('error', 'Registration Failed', res.message);
      }
    }
  };

  const handleExportCsv = () => {
    exportToCsv(
      `master_school_teachers_${selectedSession.name}.csv`,
      [
        'Teacher Name',
        'Email',
        'Teacher Type',
        'Assigned Class',
        'Assigned Section',
        'Assigned Subjects',
        'Academic Session',
        'Status',
      ],
      teacherRows.map(({ teacher, resolvedType, classNames, sectionLabels, subjectNames, sessionNames }) => [
        teacher.fullName,
        teacher.email,
        formatTeacherTypeLabel(resolvedType),
        classNames.join(', ') || '—',
        sectionLabels.join(', ') || '—',
        subjectNames.join(', ') || '—',
        sessionNames.join(', ') || '—',
        teacher.status,
      ])
    );
    showToast('success', 'Export Complete', `Exported ${teacherRows.length} teacher records.`);
  };

  const currency = db.settings.feeSettings.currencySymbol;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Teachers Management</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Class Incharges, multi-subject & multi-section faculty assignments · Left teachers retain full historical payroll & records
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => setPrintOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Printer className="h-3.5 w-3.5" /> Print Records
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950"
          >
            <Plus className="h-4 w-4" /> Add Teacher
          </button>
        </div>
      </div>

      {/* Unified Faculty Workspace */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, class, subject..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <select
            value={teacherTypeFilter}
            onChange={(e) => {
              setTeacherTypeFilter(e.target.value as 'all' | TeacherType);
              setPage(1);
            }}
            aria-label="Filter by teacher type"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="all">All Teacher Types</option>
            <option value="Class Incharge">Class Incharge</option>
            <option value="Subject Teacher">Subject Teacher</option>
            <option value="Both">Both (Class Incharge + Subject Teacher)</option>
          </select>
          <select
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by subject"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="all">All Assigned Subjects</option>
            {db.subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>{sub.name} ({sub.code})</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | TeacherStatus);
              setPage(1);
            }}
            aria-label="Filter by teacher status"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="all">All Statuses</option>
            <option value="Active">Active</option>
            <option value="On Leave">On Leave</option>
            <option value="Left">Left (Preserved History)</option>
          </select>
        </div>

        {teacherRows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<UserCheck className="h-6 w-6" />}
              title="No teachers match your search"
              description="Try clearing filters or add a new faculty member."
            />
          </div>
        ) : (
          <>
            {/* Mobile Teacher Cards */}
            <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
              {paginatedRows.map(({ teacher, resolvedType, classNames, sectionLabels, subjectNames, sessionNames }) => (
                <div key={teacher.id} className="space-y-3 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-semibold text-blue-800 dark:text-blue-300">{teacher.id}</p>
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{teacher.fullName}</p>
                      <p className="truncate text-[11px] text-slate-500">{teacher.email}</p>
                      <p className="text-[11px] font-medium text-blue-900 dark:text-blue-300">
                        {formatTeacherTypeLabel(resolvedType)}
                      </p>
                    </div>
                    <StatusLabel status={teacher.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px] dark:bg-slate-800/50">
                    <div>
                      <span className="text-slate-500">Class:</span>{' '}
                      <strong>{classNames.length > 0 ? classNames.join(', ') : '—'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Section:</span>{' '}
                      <strong>{sectionLabels.length > 0 ? sectionLabels.join(', ') : '—'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Session:</span>{' '}
                      <strong>{sessionNames.length > 0 ? sessionNames.join(', ') : '—'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Phone:</span>{' '}
                      <strong>{teacher.phone}</strong>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-500">Subjects:</span>{' '}
                      <strong>{subjectNames.length > 0 ? subjectNames.join(', ') : '—'}</strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openProfile(teacher)}
                      className="flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                    >
                      <Eye className="h-3.5 w-3.5" /> Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(teacher)}
                      className="flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                    {teacher.status !== 'Left' && (
                      <button
                        type="button"
                        onClick={() => {
                          setLeaveConfirmTeacher(teacher);
                          setLeaveReason('');
                        }}
                        className="flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
                      >
                        <UserX className="h-3.5 w-3.5" /> Mark Left
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop / Tablet Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Teacher Name</th>
                    <th className="px-4 py-3 font-semibold">Email</th>
                    <th className="px-4 py-3 font-semibold">Teacher Type</th>
                    <th className="px-4 py-3 font-semibold">Assigned Class</th>
                    <th className="px-4 py-3 font-semibold">Assigned Section</th>
                    <th className="px-4 py-3 font-semibold">Assigned Subjects</th>
                    <th className="px-4 py-3 font-semibold">Academic Session</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginatedRows.map(({ teacher, resolvedType, classNames, sectionLabels, subjectNames, sessionNames }) => (
                    <tr key={teacher.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{teacher.fullName}</p>
                        <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {teacher.id} · {teacher.qualification}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        {teacher.email || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-block rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300">
                          {formatTeacherTypeLabel(resolvedType)}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">
                        {classNames.length > 0 ? classNames.join(', ') : '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        {sectionLabels.length > 0 ? sectionLabels.join(', ') : '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        {subjectNames.length > 0 ? subjectNames.join(', ') : '—'}
                      </td>
                      <td className="px-4 py-3 font-medium tabular-nums text-slate-700 dark:text-slate-300">
                        {sessionNames.length > 0 ? sessionNames.join(', ') : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <StatusLabel status={teacher.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openProfile(teacher)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                          >
                            <Eye className="h-3.5 w-3.5" /> Profile
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(teacher)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Edit
                          </button>
                          {teacher.status !== 'Left' && (
                            <button
                              type="button"
                              onClick={() => {
                                setLeaveConfirmTeacher(teacher);
                                setLeaveReason('');
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
                            >
                              <UserX className="h-3.5 w-3.5" /> Mark Left
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} totalPages={totalPages} totalItems={teacherRows.length} pageSize={pageSize} onPageChange={setPage} />
          </>
        )}
      </div>

      {/* Add / Edit Teacher Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingTeacher ? `Edit Teacher — ${editingTeacher.id}` : `Add New Teacher (${generateNextTeacherId()})`}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveTeacher} className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2" noValidate>
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 sm:col-span-2 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
              <span>{formError}</span>
            </div>
          )}

          <div className="sm:col-span-2">
            <label className="mb-1 block font-semibold">Full Name *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold">Gender</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">Date of Birth</label>
            <input
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold">Phone *</label>
            <input
              type="text"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teacher@masterschool.edu"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold">
              {editingTeacher ? 'Reset Password (Optional)' : 'Default Password *'}
            </label>
            <div className="relative">
              <input
                type={showDefaultPassword ? 'text' : 'password'}
                required={!editingTeacher}
                value={defaultPassword}
                onChange={(e) => setDefaultPassword(e.target.value)}
                placeholder={editingTeacher ? 'Leave blank to keep existing' : 'Minimum 6 characters'}
                className="w-full rounded-lg border border-slate-300 py-2 pl-3 pr-9 dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="button"
                onClick={() => setShowDefaultPassword((v) => !v)}
                aria-label={showDefaultPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                {showDefaultPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold">Teacher Type *</label>
            <select
              required
              value={teacherType}
              onChange={(e) => setTeacherType(e.target.value as TeacherType)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-medium dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="Class Incharge">Class Incharge</option>
              <option value="Subject Teacher">Subject Teacher</option>
              <option value="Both">Both (Class Incharge + Subject Teacher)</option>
            </select>
          </div>

          {/* Conditional Class Incharge Assignment */}
          {(teacherType === 'Class Incharge' || teacherType === 'Both') && (
            <div className="space-y-3 rounded-lg border border-blue-200 bg-blue-50/50 p-3.5 sm:col-span-2 dark:border-blue-900/50 dark:bg-blue-950/20">
              <div>
                <h4 className="font-bold text-slate-900 dark:text-slate-100">Class Incharge Assignment</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Only one Class Incharge can be assigned to a particular class and section for an academic session.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold">Academic Session</label>
                  <select
                    value={inchargeSessionId}
                    onChange={(e) => {
                      const nextSes = e.target.value;
                      setInchargeSessionId(nextSes);
                      const nextCls = db.classes
                        .filter((c) => c.sessionId === nextSes)
                        .sort((a, b) => a.numericLevel - b.numericLevel)[0];
                      setInchargeClassId(nextCls?.id || '');
                      setInchargeSectionId('');
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800"
                  >
                    {unlockedSessions.map((ses) => (
                      <option key={ses.id} value={ses.id}>
                        {ses.name} {ses.status === 'Active' ? '(Active)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">
                    Assign Class {editingTeacher ? '' : '*'}
                  </label>
                  <select
                    value={inchargeClassId}
                    onChange={(e) => {
                      setInchargeClassId(e.target.value);
                      setInchargeSectionId('');
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="">Select Class</option>
                    {inchargeClasses.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">
                    Assign Section {editingTeacher ? '' : '*'}
                  </label>
                  <select
                    value={inchargeSectionId}
                    onChange={(e) => setInchargeSectionId(e.target.value)}
                    disabled={!inchargeClassId}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="">
                      {editingTeacher ? '— None / Remove Incharge —' : 'Select Section'}
                    </option>
                    {inchargeSections.map((sec) => {
                      const assignedTeacher = sec.classTeacherId
                        ? db.teachers.find((t) => t.id === sec.classTeacherId)
                        : null;
                      const isOtherTeacher = Boolean(
                        sec.classTeacherId && (!editingTeacher || sec.classTeacherId !== editingTeacher.id)
                      );
                      return (
                        <option key={sec.id} value={sec.id}>
                          {sec.name}
                          {isOtherTeacher
                            ? ` (Incharge: ${assignedTeacher?.fullName || sec.classTeacherId})`
                            : sec.classTeacherId === editingTeacher?.id
                              ? ' (Current)'
                              : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>
              {selectedInchargeConflictTeacher && (
                <p className="flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  This section is currently assigned to {selectedInchargeConflictTeacher.fullName}. Select another section or remove their incharge assignment first.
                </p>
              )}
            </div>
          )}

          {/* Conditional Subject Teacher Assignments */}
          {(teacherType === 'Subject Teacher' || teacherType === 'Both') && (
            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3.5 sm:col-span-2 dark:border-slate-800 dark:bg-slate-800/40">
              <div>
                <h4 className="font-bold text-slate-900 dark:text-slate-100">Subject Teacher Assignment</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Assign one or more subjects across classes, sections, and academic sessions.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold">Academic Session</label>
                  <select
                    value={subAsgSessionId}
                    onChange={(e) => {
                      const nextSes = e.target.value;
                      setSubAsgSessionId(nextSes);
                      const nextCls = db.classes
                        .filter((c) => c.sessionId === nextSes)
                        .sort((a, b) => a.numericLevel - b.numericLevel)[0];
                      const nextSec = db.sections.find(
                        (s) => s.sessionId === nextSes && s.classId === nextCls?.id
                      );
                      setSubAsgClassId(nextCls?.id || '');
                      setSubAsgSectionId(nextSec?.id || '');
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                  >
                    {unlockedSessions.map((ses) => (
                      <option key={ses.id} value={ses.id}>
                        {ses.name} {ses.status === 'Active' ? '(Active)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold">Class</label>
                  <select
                    value={subAsgClassId}
                    onChange={(e) => {
                      const nextClsId = e.target.value;
                      setSubAsgClassId(nextClsId);
                      const nextSec = db.sections.find(
                        (s) => s.sessionId === subAsgSessionId && s.classId === nextClsId
                      );
                      setSubAsgSectionId(nextSec?.id || '');
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="">Select Class</option>
                    {subAsgClasses.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold">Section</label>
                  <select
                    value={subAsgSectionId}
                    onChange={(e) => setSubAsgSectionId(e.target.value)}
                    disabled={!subAsgClassId}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="">Select Section</option>
                    {subAsgSections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold">Subject</label>
                  <select
                    value={subAsgSubjectId}
                    onChange={(e) => setSubAsgSubjectId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="">Select Subject</option>
                    {db.subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name} ({sub.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={handleAddDraftAssignment}
                    className="flex w-full items-center justify-center gap-1 rounded-lg bg-blue-900 px-3 py-1.5 font-semibold text-white hover:bg-blue-950"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                </div>
              </div>

              {draftAssignments.length > 0 && (
                <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                  <table className="w-full text-left text-[11px]">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-1.5 font-semibold">Session</th>
                        <th className="px-3 py-1.5 font-semibold">Class</th>
                        <th className="px-3 py-1.5 font-semibold">Section</th>
                        <th className="px-3 py-1.5 font-semibold">Subject</th>
                        <th className="px-3 py-1.5 text-right font-semibold">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {draftAssignments.map((asg, idx) => {
                        const ses = db.sessions.find((s) => s.id === asg.sessionId);
                        const cls = db.classes.find((c) => c.id === asg.classId);
                        const sec = db.sections.find((s) => s.id === asg.sectionId);
                        const sub = db.subjects.find((s) => s.id === asg.subjectId);
                        return (
                          <tr key={`${asg.sessionId}-${asg.classId}-${asg.sectionId}-${asg.subjectId}`}>
                            <td className="px-3 py-1.5 font-medium">{ses?.name || asg.sessionId}</td>
                            <td className="px-3 py-1.5">{cls?.name || asg.classId}</td>
                            <td className="px-3 py-1.5">{sec?.name || asg.sectionId}</td>
                            <td className="px-3 py-1.5 font-semibold">
                              {sub ? `${sub.name} (${sub.code})` : asg.subjectId}
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleRemoveDraftAssignment(idx)}
                                aria-label="Remove subject assignment"
                                className="text-red-600 hover:text-red-800 dark:text-red-400"
                              >
                                <Trash2 className="inline h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="mb-1 block font-semibold">Qualification *</label>
            <input
              type="text"
              required
              value={qualification}
              onChange={(e) => setQualification(e.target.value)}
              placeholder="e.g., M.Phil Mathematics"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Specialization</label>
            <input
              type="text"
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Joining Date</label>
            <input
              type="date"
              value={joiningDate}
              onChange={(e) => setJoiningDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Base Monthly Salary ({currency.trim()})</label>
            <input
              type="number"
              min={0}
              value={baseSalary}
              onChange={(e) => setBaseSalary(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Experience (Years)</label>
            <input
              type="number"
              min={0}
              value={experienceYears}
              onChange={(e) => setExperienceYears(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TeacherStatus)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="Active">Active</option>
              <option value="On Leave">On Leave</option>
              <option value="Left">Left</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block font-semibold">Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 font-semibold">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2 font-semibold text-white hover:bg-blue-950">
              {editingTeacher ? 'Save Changes' : 'Register Teacher'}
            </button>
          </div>
        </form>
      </Modal>

      {/* 6-Tab Teacher Profile Modal */}
      <Modal
        open={Boolean(profileTeacher)}
        onClose={() => setProfileTeacher(null)}
        title={profileTeacher ? `${profileTeacher.fullName} (${profileTeacher.id})` : ''}
        subtitle="Faculty Profile, Multi-Subject Assignments, Salary & Preserved Employment History"
        maxWidth="max-w-4xl"
      >
        {profileTeacher && (() => {
          const currentTeacher = db.teachers.find((t) => t.id === profileTeacher.id) || profileTeacher;
          const allAssignments = db.teacherAssignments.filter((a) => a.teacherId === currentTeacher.id);
          const sessionAssignments = allAssignments.filter((a) => a.sessionId === selectedSessionId);
          const inchargeList = db.sections.filter((s) => s.classTeacherId === currentTeacher.id);
          const resolvedType: TeacherType =
            currentTeacher.teacherType ||
            (inchargeList.length > 0 && allAssignments.length > 0
              ? 'Both'
              : inchargeList.length > 0
                ? 'Class Incharge'
                : 'Subject Teacher');
          const salaries = db.teacherSalaries.filter((s) => s.teacherId === currentTeacher.id);
          const attendance = db.teacherAttendance.filter((a) => a.teacherId === currentTeacher.id);
          const empEvents = db.teacherEmploymentEvents.filter((e) => e.teacherId === currentTeacher.id);

          return (
            <div className="space-y-5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <div>
                  <p className="font-mono font-bold text-blue-900 dark:text-blue-300">{currentTeacher.id}</p>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{currentTeacher.fullName}</h3>
                  <p className="text-slate-500">
                    {formatTeacherTypeLabel(resolvedType)} · {currentTeacher.qualification}
                  </p>
                </div>
                <StatusLabel status={currentTeacher.status} />
              </div>

              <div className="flex gap-1.5 overflow-x-auto border-b border-slate-200 pb-2 sm:flex-wrap dark:border-slate-800">
                {TEACHER_TABS.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setProfileTab(tab)}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      profileTab === tab ? 'bg-blue-900 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {profileTab === 'Overview' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
                    <p className="text-slate-500">Active Session Slots ({selectedSession.name})</p>
                    <p className="mt-1 text-lg font-bold tabular-nums">{sessionAssignments.length}</p>
                    <p className="text-slate-500">{allAssignments.length} lifetime assignments</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
                    <p className="text-slate-500">Monthly Base Salary</p>
                    <p className="mt-1 text-lg font-bold tabular-nums">{formatCurrency(currentTeacher.baseSalary, currency)}</p>
                    <p className="text-slate-500">{salaries.length} payroll entries</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
                    <p className="text-slate-500">Attendance Logs</p>
                    <p className="mt-1 text-lg font-bold tabular-nums">{attendance.length}</p>
                    <p className="text-slate-500">{attendance.filter((a) => a.status === 'Present').length} Present</p>
                  </div>
                </div>
              )}

              {profileTab === 'Personal Information' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><span className="text-slate-500">Teacher ID:</span> <strong className="font-mono">{currentTeacher.id}</strong></div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><span className="text-slate-500">Teacher Type:</span> <strong>{formatTeacherTypeLabel(resolvedType)}</strong></div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><span className="text-slate-500">Joining Date:</span> <strong>{formatDateShort(currentTeacher.joiningDate)}</strong></div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><span className="text-slate-500">Phone:</span> <strong>{currentTeacher.phone}</strong></div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><span className="text-slate-500">Email:</span> <strong>{currentTeacher.email}</strong></div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><span className="text-slate-500">Credential Status:</span> <strong>{currentTeacher.hasPassword ? 'Password Configured' : 'Default Not Set'}</strong></div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><span className="text-slate-500">Qualification:</span> <strong>{currentTeacher.qualification}</strong></div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><span className="text-slate-500">Experience:</span> <strong>{currentTeacher.experienceYears} years</strong></div>
                  <div className="rounded-lg border border-slate-200 p-3 sm:col-span-2 dark:border-slate-800"><span className="text-slate-500">Address:</span> <strong>{currentTeacher.address || '—'}</strong></div>
                </div>
              )}

              {profileTab === 'Teaching Assignments' && (
                <div className="space-y-4">
                  {!isSelectedSessionReadOnly && currentTeacher.status !== 'Left' && (
                    <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-800/40">
                      <select
                        value={asgSubjectId}
                        onChange={(e) => setAsgSubjectId(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                      >
                        {db.subjects.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                      <select
                        value={asgClassId}
                        onChange={(e) => {
                          setAsgClassId(e.target.value);
                          const firstSec = sessionSections.find((s) => s.classId === e.target.value);
                          setAsgSectionId(firstSec?.id || '');
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                      >
                        {sessionClasses.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                      <select
                        value={asgSectionId}
                        onChange={(e) => setAsgSectionId(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                      >
                        {sessionSections.filter((s) => s.classId === asgClassId).map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (!asgSubjectId || !asgClassId || !asgSectionId) return;
                          const res = addTeacherAssignment({
                            sessionId: selectedSessionId,
                            teacherId: currentTeacher.id,
                            subjectId: asgSubjectId,
                            classId: asgClassId,
                            sectionId: asgSectionId,
                          });
                          showToast(res.ok ? 'success' : 'error', res.ok ? 'Assigned' : 'Error', res.message);
                        }}
                        className="rounded-lg bg-blue-900 px-3 py-1.5 font-semibold text-white hover:bg-blue-950"
                      >
                        + Assign ({selectedSession.name})
                      </button>
                    </div>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[460px] text-left">
                      <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                        <tr>
                          <th className="px-3 py-2">Session</th>
                          <th className="px-3 py-2">Subject</th>
                          <th className="px-3 py-2">Class</th>
                          <th className="px-3 py-2">Section</th>
                          <th className="px-3 py-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {allAssignments.map((a) => {
                          const ses = db.sessions.find((s) => s.id === a.sessionId);
                          const sub = db.subjects.find((s) => s.id === a.subjectId);
                          const cls = db.classes.find((c) => c.id === a.classId);
                          const sec = db.sections.find((s) => s.id === a.sectionId);
                          const locked = isSessionLocked(a.sessionId);
                          return (
                            <tr key={a.id}>
                              <td className="px-3 py-2 font-semibold">{ses?.name}</td>
                              <td className="px-3 py-2">{sub?.name} ({sub?.code})</td>
                              <td className="px-3 py-2">{cls?.name}</td>
                              <td className="px-3 py-2">{sec?.name}</td>
                              <td className="px-3 py-2 text-right">
                                {!locked && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const res = removeTeacherAssignment(a.id);
                                      showToast(res.ok ? 'success' : 'error', 'Assignment', res.message);
                                    }}
                                    className="text-red-600 hover:underline"
                                  >
                                    <Trash2 className="inline h-3.5 w-3.5" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {profileTab === 'Attendance History' && (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[440px] text-left">
                    <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                      <tr>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Session</th>
                        <th className="px-3 py-2">Check-In</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {attendance.map((a) => (
                        <tr key={a.id}>
                          <td className="px-3 py-2 tabular-nums">{formatDateShort(a.date)}</td>
                          <td className="px-3 py-2">{db.sessions.find((s) => s.id === a.sessionId)?.name}</td>
                          <td className="px-3 py-2 font-mono tabular-nums">{a.checkInTime || '—'}</td>
                          <td className="px-3 py-2"><StatusLabel status={a.status} /></td>
                          <td className="px-3 py-2 text-slate-500">{a.remarks || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {profileTab === 'Salary History' && (
                <div className="space-y-4">
                  {!isSelectedSessionReadOnly && currentTeacher.status !== 'Left' && (
                    <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-800/40">
                      <input
                        type="text"
                        value={salMonth}
                        onChange={(e) => setSalMonth(e.target.value)}
                        placeholder="Month (e.g., December 2025)"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                      />
                      <input
                        type="number"
                        value={salAllowances}
                        onChange={(e) => setSalAllowances(Number(e.target.value))}
                        placeholder="Allowances"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-800"
                      />
                      <input
                        type="number"
                        value={salDeductions}
                        onChange={(e) => setSalDeductions(Number(e.target.value))}
                        placeholder="Deductions"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-800"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const net = Math.max(0, currentTeacher.baseSalary + salAllowances - salDeductions);
                          const res = addTeacherSalary({
                            sessionId: selectedSessionId,
                            teacherId: currentTeacher.id,
                            month: salMonth,
                            baseSalary: currentTeacher.baseSalary,
                            allowances: salAllowances,
                            deductions: salDeductions,
                            netSalary: net,
                            status: 'Pending',
                          });
                          showToast(res.ok ? 'success' : 'error', 'Payroll', res.message);
                        }}
                        className="rounded-lg bg-blue-900 px-3 py-1.5 font-semibold text-white hover:bg-blue-950"
                      >
                        + Add Payroll ({selectedSession.name})
                      </button>
                    </div>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[560px] text-left">
                      <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                        <tr>
                          <th className="px-3 py-2">Session / Month</th>
                          <th className="px-3 py-2 text-right">Base</th>
                          <th className="px-3 py-2 text-right">Allowances</th>
                          <th className="px-3 py-2 text-right">Deductions</th>
                          <th className="px-3 py-2 text-right">Net Salary</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {salaries.map((sal) => {
                          const ses = db.sessions.find((s) => s.id === sal.sessionId);
                          const locked = isSessionLocked(sal.sessionId);
                          return (
                            <tr key={sal.id}>
                              <td className="px-3 py-2 font-medium">{ses?.name} · {sal.month}</td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums">{formatCurrency(sal.baseSalary, currency)}</td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums">{formatCurrency(sal.allowances, currency)}</td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums">{formatCurrency(sal.deductions, currency)}</td>
                              <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">{formatCurrency(sal.netSalary, currency)}</td>
                              <td className="px-3 py-2"><StatusLabel status={sal.status} /></td>
                              <td className="px-3 py-2 text-right">
                                {sal.status === 'Pending' && !locked ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const res = markSalaryPaid(sal.id, 'Bank Transfer');
                                      showToast(res.ok ? 'success' : 'error', 'Salary Paid', res.message);
                                    }}
                                    className="rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                                  >
                                    Mark Paid
                                  </button>
                                ) : (
                                  <span className="text-slate-400 tabular-nums">{sal.paidDate ? formatDateShort(sal.paidDate) : '—'}</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {profileTab === 'Employment History' && (
                <div className="space-y-2.5">
                  {empEvents.map((ev) => (
                    <div key={ev.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{ev.eventType}</span>
                        <span className="tabular-nums text-slate-500">{formatDateShort(ev.date)}</span>
                      </div>
                      <p className="mt-1 text-slate-600 dark:text-slate-400">{ev.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Mark Teacher Left Confirmation (Never Permanently Deletes!) */}
      <ConfirmDialog
        open={Boolean(leaveConfirmTeacher)}
        onClose={() => setLeaveConfirmTeacher(null)}
        onConfirm={() => {
          if (!leaveConfirmTeacher) return;
          const res = changeTeacherStatus(leaveConfirmTeacher.id, 'Left', leaveReason || 'Left Master School System');
          showToast(res.ok ? 'success' : 'error', 'Teacher Status Updated', res.message);
        }}
        title={`Mark ${leaveConfirmTeacher?.fullName || 'Teacher'} as Left?`}
        message="Teachers are never permanently deleted. Changing status to Left preserves all past teaching assignments, salary records, and attendance history across all academic sessions."
        confirmLabel="Confirm Left Status"
        danger
      />

      {/* Print Preview */}
      <PrintPreviewModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        title={`Faculty Directory — Session ${selectedSession.name}`}
      >
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b-2 border-slate-300 bg-slate-100">
              <th className="p-2">Teacher Name</th>
              <th className="p-2">Email</th>
              <th className="p-2">Teacher Type</th>
              <th className="p-2">Assigned Class</th>
              <th className="p-2">Assigned Section</th>
              <th className="p-2">Assigned Subjects</th>
              <th className="p-2">Academic Session</th>
              <th className="p-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {teacherRows.map(({ teacher, resolvedType, classNames, sectionLabels, subjectNames, sessionNames }) => (
              <tr key={teacher.id} className="border-b border-slate-200">
                <td className="p-2 font-semibold">{teacher.fullName}</td>
                <td className="p-2">{teacher.email}</td>
                <td className="p-2">{formatTeacherTypeLabel(resolvedType)}</td>
                <td className="p-2">{classNames.join(', ') || '—'}</td>
                <td className="p-2">{sectionLabels.join(', ') || '—'}</td>
                <td className="p-2">{subjectNames.join(', ') || '—'}</td>
                <td className="p-2 tabular-nums">{sessionNames.join(', ') || '—'}</td>
                <td className="p-2">{teacher.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </PrintPreviewModal>
    </div>
  );
};
