import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Download,
  Edit3,
  Eye,
  GraduationCap,
  Plus,
  Printer,
  Search,
  Upload,
  UserX,
  XCircle,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useToast } from '../context/ToastContext';
import { Student, StudentStatus } from '../types/school';
import { calculateGrade, exportToCsv, formatCurrency, formatDateShort } from '../utils/exportPrint';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  Pagination,
  PrintPreviewModal,
  StatusLabel,
} from '../components/ui/CommonUI';

const PROFILE_TABS = [
  'Overview',
  'Personal Information',
  'Parent Information',
  'Academic History',
  'Attendance History',
  'Fee History',
  'Exams and Results',
  'Promotion History',
] as const;

type ProfileTab = (typeof PROFILE_TABS)[number];

export const StudentsPage: React.FC = () => {
  const {
    db,
    activeSession,
    selectedSession,
    selectedSessionId,
    isSelectedSessionReadOnly,
    isSessionLocked,
    generateNextStudentId,
    addStudent,
    updateStudent,
    markStudentLeft,
  } = useSchool();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [sessionFilter, setSessionFilter] = useState<string>(selectedSessionId || 'all');
  const [classFilter, setClassFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'name' | 'id' | 'roll' | 'admissionDate'>('id');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  useEffect(() => {
    setSessionFilter(selectedSessionId || 'all');
    setClassFilter('all');
    setSectionFilter('all');
    setPage(1);
  }, [selectedSessionId]);

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [profileStudent, setProfileStudent] = useState<Student | null>(null);
  const [profileTab, setProfileTab] = useState<ProfileTab>('Overview');
  const [printOpen, setPrintOpen] = useState(false);
  const [confirmLeftStudent, setConfirmLeftStudent] = useState<Student | null>(null);

  const renderStudentStatusBadge = (studentStatus: StudentStatus) => {
    if (studentStatus === 'Left') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-red-700 dark:border-red-800/70 dark:bg-red-950/40 dark:text-red-300">
          <XCircle className="h-3.5 w-3.5 shrink-0" />
          <span>Left</span>
        </span>
      );
    }
    return <StatusLabel status={studentStatus} />;
  };

  // Form State
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [dateOfBirth, setDateOfBirth] = useState('2012-01-15');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [admissionDate, setAdmissionDate] = useState(new Date().toISOString().slice(0, 10));
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [status, setStatus] = useState<StudentStatus>('Active');
  const [photoUrl, setPhotoUrl] = useState('');

  const [assignSessionId, setAssignSessionId] = useState('');
  const [assignClassId, setAssignClassId] = useState('');
  const [assignSectionId, setAssignSectionId] = useState('');
  const [assignRollNumber, setAssignRollNumber] = useState('');
  const [editingEnrollmentId, setEditingEnrollmentId] = useState('');

  const filterSessionClasses = useMemo(() => {
    const list =
      sessionFilter === 'all'
        ? db.classes
        : db.classes.filter((c) => c.sessionId === sessionFilter);
    return [...list].sort((a, b) => a.numericLevel - b.numericLevel);
  }, [db.classes, sessionFilter]);

  const filterSessionSections = useMemo(
    () => (sessionFilter === 'all' ? db.sections : db.sections.filter((s) => s.sessionId === sessionFilter)),
    [db.sections, sessionFilter]
  );

  const modalClasses = useMemo(
    () => db.classes.filter((c) => c.sessionId === assignSessionId).sort((a, b) => a.numericLevel - b.numericLevel),
    [db.classes, assignSessionId]
  );

  const modalSections = useMemo(
    () => db.sections.filter((s) => s.sessionId === assignSessionId),
    [db.sections, assignSessionId]
  );

  const activeFilterSession = useMemo(
    () => (sessionFilter === 'all' ? undefined : db.sessions.find((s) => s.id === sessionFilter)),
    [db.sessions, sessionFilter]
  );

  const combinedRows = useMemo(() => {
    return db.students
      .map((student) => {
        const studentEnrollments = db.enrollments.filter((e) => e.studentId === student.id);
        const enrollment =
          sessionFilter === 'all'
            ? studentEnrollments.find((e) => e.sessionId === selectedSessionId) || studentEnrollments[0]
            : studentEnrollments.find((e) => e.sessionId === sessionFilter);
        const enrollmentSession = enrollment
          ? db.sessions.find((s) => s.id === enrollment.sessionId)
          : undefined;
        const cls = enrollment ? db.classes.find((c) => c.id === enrollment.classId) : undefined;
        const sec = enrollment ? db.sections.find((s) => s.id === enrollment.sectionId) : undefined;
        const parent = db.parents.find((p) => p.id === student.parentId);
        return { student, enrollment, enrollmentSession, cls, sec, parent };
      })
      .filter((row) => {
        if (sessionFilter !== 'all' && !row.enrollment) return false;
        if (classFilter !== 'all' && row.enrollment?.classId !== classFilter) return false;
        if (sectionFilter !== 'all' && row.enrollment?.sectionId !== sectionFilter) return false;
        if (statusFilter !== 'all' && row.student.status !== statusFilter) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const match =
            row.student.fullName.toLowerCase().includes(q) ||
            row.student.id.toLowerCase().includes(q) ||
            (row.enrollment?.rollNumber || '').toLowerCase().includes(q) ||
            (row.parent?.fullName || '').toLowerCase().includes(q) ||
            row.student.phone.toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortBy === 'name') cmp = a.student.fullName.localeCompare(b.student.fullName);
        else if (sortBy === 'id') cmp = a.student.id.localeCompare(b.student.id);
        else if (sortBy === 'roll') cmp = (a.enrollment?.rollNumber || '').localeCompare(b.enrollment?.rollNumber || '');
        else cmp = a.student.admissionDate.localeCompare(b.student.admissionDate);
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [db.students, db.enrollments, db.sessions, db.classes, db.sections, db.parents, sessionFilter, selectedSessionId, classFilter, sectionFilter, statusFilter, search, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(combinedRows.length / pageSize));
  const paginatedRows = combinedRows.slice((page - 1) * pageSize, page * pageSize);

  const openAddModal = () => {
    const defaultSessionId =
      (sessionFilter !== 'all' && !isSessionLocked(sessionFilter) ? sessionFilter : '') ||
      activeSession?.id ||
      db.sessions.find((s) => !isSessionLocked(s.id))?.id ||
      db.sessions[0]?.id ||
      '';
    const clsList = db.classes
      .filter((c) => c.sessionId === defaultSessionId)
      .sort((a, b) => a.numericLevel - b.numericLevel);
    const firstCls = clsList[0];
    const firstSec = db.sections.find((s) => s.sessionId === defaultSessionId && s.classId === firstCls?.id);
    setEditingStudent(null);
    setFullName('');
    setGender('Male');
    setDateOfBirth('2012-01-15');
    setBloodGroup('O+');
    setAdmissionDate(new Date().toISOString().slice(0, 10));
    setPhone('');
    setEmail('');
    setAddress('');
    setEmergencyContact('');
    setStatus('Active');
    setPhotoUrl('');
    setAssignSessionId(defaultSessionId);
    setAssignClassId(firstCls?.id || '');
    setAssignSectionId(firstSec?.id || '');
    setAssignRollNumber('');
    setEditingEnrollmentId('');
    setFormOpen(true);
  };

  const openEditModal = (student: Student) => {
    const preferredSessionId =
      sessionFilter !== 'all'
        ? sessionFilter
        : db.enrollments.find((e) => e.studentId === student.id && e.sessionId === selectedSessionId)?.sessionId ||
          db.enrollments.find((e) => e.studentId === student.id)?.sessionId ||
          selectedSessionId;
    const enr = db.enrollments.find((e) => e.studentId === student.id && e.sessionId === preferredSessionId);
    const clsList = db.classes
      .filter((c) => c.sessionId === preferredSessionId)
      .sort((a, b) => a.numericLevel - b.numericLevel);
    const fallbackClsId = enr?.classId || clsList[0]?.id || '';
    const fallbackSecId =
      enr?.sectionId ||
      db.sections.find((s) => s.sessionId === preferredSessionId && s.classId === fallbackClsId)?.id ||
      '';
    setEditingStudent(student);
    setFullName(student.fullName);
    setGender(student.gender);
    setDateOfBirth(student.dateOfBirth);
    setBloodGroup(student.bloodGroup);
    setAdmissionDate(student.admissionDate);
    setPhone(student.phone);
    setEmail(student.email);
    setAddress(student.address);
    setEmergencyContact(student.emergencyContact);
    setStatus(student.status);
    setPhotoUrl(student.photoUrl || '');
    setAssignSessionId(preferredSessionId);
    setAssignClassId(fallbackClsId);
    setAssignSectionId(fallbackSecId);
    setAssignRollNumber(enr?.rollNumber || '');
    setEditingEnrollmentId(enr?.id || '');
    setFormOpen(true);
  };

  const handleModalSessionChange = (nextSessionId: string) => {
    setAssignSessionId(nextSessionId);
    const clsList = db.classes
      .filter((c) => c.sessionId === nextSessionId)
      .sort((a, b) => a.numericLevel - b.numericLevel);
    if (editingStudent) {
      const existingEnr = db.enrollments.find(
        (e) => e.studentId === editingStudent.id && e.sessionId === nextSessionId
      );
      if (existingEnr) {
        setEditingEnrollmentId(existingEnr.id);
        setAssignClassId(existingEnr.classId);
        setAssignSectionId(existingEnr.sectionId);
        setAssignRollNumber(existingEnr.rollNumber);
        return;
      }
      setEditingEnrollmentId('');
      setAssignRollNumber('');
    }
    const firstCls = clsList[0];
    const firstSec = db.sections.find((s) => s.sessionId === nextSessionId && s.classId === firstCls?.id);
    setAssignClassId(firstCls?.id || '');
    setAssignSectionId(firstSec?.id || '');
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      showToast('error', 'Validation Error', 'Student full name is required.');
      return;
    }
    if (!phone.trim() || !address.trim()) {
      showToast('error', 'Validation Error', 'Contact phone and residential address are required.');
      return;
    }

    if (!assignSessionId) {
      showToast('error', 'Academic Session Required', 'Please select an academic session for this student.');
      return;
    }

    const modalSessionLocked = isSessionLocked(assignSessionId);
    const hasModalClasses = modalClasses.length > 0;
    const hasModalSections = modalSections.some((s) => s.classId === assignClassId);

    if (editingStudent) {
      if (!modalSessionLocked && hasModalClasses && editingEnrollmentId) {
        if (!assignClassId || (hasModalSections && !assignSectionId) || !assignRollNumber.trim()) {
          showToast('error', 'Class Placement Required', 'Please assign Class, Section, and Roll Number.');
          return;
        }
      }
      const res = updateStudent(
        {
          ...editingStudent,
          fullName: fullName.trim(),
          gender,
          dateOfBirth,
          bloodGroup,
          admissionDate,
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim(),
          emergencyContact: emergencyContact.trim() || phone.trim(),
          status,
          photoUrl: photoUrl || undefined,
        },
        editingEnrollmentId && !modalSessionLocked
          ? {
              enrollmentId: editingEnrollmentId,
              classId: assignClassId,
              sectionId: assignSectionId,
              rollNumber: assignRollNumber,
            }
          : undefined,
        !editingEnrollmentId && !modalSessionLocked
          ? {
              sessionId: assignSessionId,
              classId: assignClassId,
              sectionId: assignSectionId,
              rollNumber: assignRollNumber,
            }
          : undefined
      );
      if (res.ok) {
        showToast('success', 'Student Updated', res.message);
        setFormOpen(false);
      } else {
        showToast('error', 'Update Failed', res.message);
      }
    } else {
      if (hasModalClasses && (!assignClassId || (hasModalSections && !assignSectionId) || !assignRollNumber.trim())) {
        showToast('error', 'Class Placement Required', 'Please assign Class, Section, and Roll Number.');
        return;
      }
      if (assignRollNumber.trim() && assignSectionId) {
        const existingEnr = db.enrollments.some(
          (enr) =>
            enr.sessionId === assignSessionId &&
            enr.sectionId === assignSectionId &&
            enr.rollNumber.trim().toLowerCase() === assignRollNumber.trim().toLowerCase()
        );
        if (existingEnr) {
          showToast('error', 'Duplicate Roll Number', `Roll number "${assignRollNumber.trim()}" is already assigned in this section.`);
          return;
        }
      }

      const res = addStudent(
        {
          fullName: fullName.trim(),
          gender,
          dateOfBirth,
          bloodGroup,
          admissionDate,
          parentId: '',
          relationToParent: 'Guardian',
          phone: phone.trim(),
          email: email.trim() || `${fullName.toLowerCase().replace(/\s+/g, '.')}@masterschool.edu`,
          address: address.trim(),
          emergencyContact: emergencyContact.trim() || phone.trim(),
          status,
          photoUrl: photoUrl || undefined,
        },
        {
          sessionId: assignSessionId,
          classId: assignClassId,
          sectionId: assignSectionId,
          rollNumber: assignRollNumber.trim(),
        }
      );
      if (res.ok) {
        showToast('success', 'Student Admitted', res.message);
        if (sessionFilter !== 'all' && sessionFilter !== assignSessionId) {
          setSessionFilter(assignSessionId);
          setClassFilter('all');
          setSectionFilter('all');
        }
        setFormOpen(false);
      } else {
        showToast('error', 'Admission Failed', res.message);
      }
    }
  };

  const handleExportCsv = () => {
    const sessionLabel = activeFilterSession?.name || 'All_Sessions';
    exportToCsv(
      `master_school_students_${sessionLabel}.csv`,
      ['Permanent ID', 'Full Name', 'Gender', 'Session', 'Class', 'Section', 'Roll No', 'Parent', 'Phone', 'Admission Date', 'Status'],
      combinedRows.map((r) => [
        r.student.id,
        r.student.fullName,
        r.student.gender,
        r.enrollmentSession?.name || '—',
        r.cls?.name || '—',
        r.sec?.name || '—',
        r.enrollment?.rollNumber || '—',
        r.parent?.fullName || '—',
        r.student.phone,
        r.student.admissionDate,
        r.student.status,
      ])
    );
    showToast('success', 'Export Complete', `Exported ${combinedRows.length} student records to CSV.`);
  };

  const toggleSort = (field: typeof sortBy) => {
    if (sortBy === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(field);
      setSortDir('asc');
    }
  };

  const compact = db.settings.uiPreferences.compactTables;
  const cellPy = compact ? 'py-2' : 'py-3';

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Students Directory</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Permanent Student IDs preserved across all academic sessions ·{' '}
            {activeFilterSession ? `Session ${activeFilterSession.name}` : 'All Sessions'}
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
            disabled={db.sessions.length === 0 || (sessionFilter !== 'all' && isSessionLocked(sessionFilter))}
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Add Student
          </button>
        </div>
      </div>

      {/* Unified Students Workspace */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by Name, Permanent ID, Roll No, or Parent..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <select
            value={sessionFilter}
            onChange={(e) => {
              setSessionFilter(e.target.value);
              setClassFilter('all');
              setSectionFilter('all');
              setPage(1);
            }}
            aria-label="Filter by academic session"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="all">All Sessions</option>
            {db.sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.status})
              </option>
            ))}
          </select>

          <select
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
              setSectionFilter('all');
              setPage(1);
            }}
            aria-label="Filter by class"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="all">All Classes</option>
            {filterSessionClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={sectionFilter}
            onChange={(e) => {
              setSectionFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by section"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="all">All Sections</option>
            {filterSessionSections
              .filter((s) => classFilter === 'all' || s.classId === classFilter)
              .map((s) => {
                const cName = db.classes.find((c) => c.id === s.classId)?.name || '';
                return (
                  <option key={s.id} value={s.id}>
                    {cName} — {s.name}
                  </option>
                );
              })}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="all">All Students</option>
            <option value="Active">Active Students</option>
            <option value="Left">Left Students</option>
          </select>
        </div>

        {combinedRows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<GraduationCap className="h-6 w-6" />}
              title="No students match your filters"
              description="Adjust your search, session, or class/section filters, or admit a new student."
              action={
                !(sessionFilter !== 'all' && isSessionLocked(sessionFilter)) && (
                  <button
                    type="button"
                    onClick={openAddModal}
                    className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950"
                  >
                    Add Student
                  </button>
                )
              }
            />
          </div>
        ) : (
          <>
            {/* Mobile Student Cards */}
            <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
              {paginatedRows.map(({ student, enrollment, enrollmentSession, cls, sec, parent }) => (
                <div key={student.id} className="space-y-3 p-4 text-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {student.photoUrl ? (
                        <img
                          src={student.photoUrl}
                          alt={student.fullName}
                          className="h-10 w-10 shrink-0 rounded-md border border-slate-200 object-cover dark:border-slate-700"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-xs font-bold text-blue-900 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-300">
                          {student.fullName.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] font-semibold text-blue-800 dark:text-blue-300">{student.id}</p>
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">{student.fullName}</p>
                        <p className="text-[11px] text-slate-500">{student.gender} · {student.phone}</p>
                      </div>
                    </div>
                    {renderStudentStatusBadge(student.status)}
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px] dark:bg-slate-800/50">
                    <div>
                      <span className="text-slate-500">Class:</span>{' '}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {cls ? `${cls.name} · ${sec?.name || '—'}` : 'Unassigned'}
                      </strong>
                      {enrollmentSession && (
                        <span className="block text-[10px] text-slate-500">Session {enrollmentSession.name}</span>
                      )}
                    </div>
                    <div>
                      <span className="text-slate-500">Roll:</span>{' '}
                      <strong className="font-mono text-slate-800 dark:text-slate-200">{enrollment?.rollNumber || '—'}</strong>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-500">Parent:</span>{' '}
                      <strong className={parent ? 'text-slate-800 dark:text-slate-200' : 'text-slate-400 font-normal'}>
                        {parent?.fullName || 'Not linked yet'}
                      </strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileStudent(student);
                        setProfileTab('Overview');
                      }}
                      className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                    >
                      <Eye className="h-3.5 w-3.5" /> View Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(student)}
                      className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      disabled={student.status === 'Left'}
                      onClick={() => setConfirmLeftStudent(student)}
                      className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-950/50"
                    >
                      <UserX className="h-3.5 w-3.5" /> Student Left
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop / Tablet Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3 font-semibold">
                      <button type="button" onClick={() => toggleSort('id')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                        Permanent ID <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3 font-semibold">
                      <button type="button" onClick={() => toggleSort('name')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                        Student <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3 font-semibold">Session / Class</th>
                    <th className="px-4 py-3 font-semibold">
                      <button type="button" onClick={() => toggleSort('roll')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                        Roll No <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3 font-semibold">Parent</th>
                    <th className="px-4 py-3 font-semibold">
                      <button type="button" onClick={() => toggleSort('admissionDate')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                        Admission <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginatedRows.map(({ student, enrollment, enrollmentSession, cls, sec, parent }) => (
                    <tr key={student.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className={`px-4 ${cellPy} font-mono font-semibold text-blue-800 tabular-nums dark:text-blue-300`}>
                        {student.id}
                      </td>
                      <td className={`px-4 ${cellPy}`}>
                        <div className="flex items-center gap-2.5">
                          {student.photoUrl ? (
                            <img
                              src={student.photoUrl}
                              alt={student.fullName}
                              className="h-8 w-8 rounded-md object-cover border border-slate-200 dark:border-slate-700"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-[11px] font-bold text-blue-900 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-300">
                              {student.fullName
                                .split(' ')
                                .map((n) => n[0])
                                .slice(0, 2)
                                .join('')}
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-slate-100">{student.fullName}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {student.gender} · {student.phone}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className={`px-4 ${cellPy} text-slate-700 dark:text-slate-300`}>
                        <p className="font-medium">
                          {cls ? `${cls.name} · ${sec?.name || '—'}` : <span className="text-slate-400">Unassigned</span>}
                        </p>
                        {enrollmentSession && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">Session {enrollmentSession.name}</p>
                        )}
                      </td>
                      <td className={`px-4 ${cellPy} font-mono tabular-nums text-slate-700 dark:text-slate-300`}>
                        {enrollment?.rollNumber || '—'}
                      </td>
                      <td className={`px-4 ${cellPy}`}>
                        {parent ? (
                          <>
                            <p className="font-medium text-slate-800 dark:text-slate-200">{parent.fullName}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{student.relationToParent}</p>
                          </>
                        ) : (
                          <>
                            <p className="font-medium text-slate-400 dark:text-slate-500">Not linked yet</p>
                            <p className="text-[11px] text-slate-400 dark:text-slate-500">Pending parent link</p>
                          </>
                        )}
                      </td>
                      <td className={`px-4 ${cellPy} tabular-nums text-slate-600 dark:text-slate-400`}>
                        {formatDateShort(student.admissionDate)}
                      </td>
                      <td className={`px-4 ${cellPy}`}>
                        {renderStudentStatusBadge(student.status)}
                      </td>
                      <td className={`px-4 ${cellPy} text-right`}>
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setProfileStudent(student);
                              setProfileTab('Overview');
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <Eye className="h-3.5 w-3.5" /> View
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(student)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400 dark:hover:bg-blue-950/30"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            disabled={student.status === 'Left'}
                            onClick={() => setConfirmLeftStudent(student)}
                            title={student.status === 'Left' ? 'Student is already marked as Left' : 'Mark student as Left'}
                            className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-950/50"
                          >
                            <UserX className="h-3.5 w-3.5" /> Student Left
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={combinedRows.length}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* Add / Edit Student Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={
          editingStudent
            ? `Edit Student — ${editingStudent.id}`
            : `Admit New Student (${db.sessions.find((s) => s.id === assignSessionId)?.name || selectedSession.name})`
        }
        subtitle={
          editingStudent
            ? 'Permanent Student ID remains unchanged across all sessions.'
            : `Auto-generated Permanent ID: ${generateNextStudentId()}`
        }
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveStudent} className="space-y-5">
          {/* Student Avatar & Permanent ID */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center gap-3">
              {photoUrl ? (
                <img src={photoUrl} alt="Preview" className="h-12 w-12 rounded-md object-cover border border-slate-300 dark:border-slate-700" />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-sm font-bold text-blue-900 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-300">
                  {fullName ? fullName.slice(0, 2).toUpperCase() : 'ST'}
                </div>
              )}
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Permanent Student ID: <span className="font-mono text-blue-900 dark:text-blue-300">{editingStudent ? editingStudent.id : generateNextStudentId()}</span>
                </p>
                <p className="text-[11px] text-slate-500">ID is permanent and never changes upon promotion.</p>
              </div>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <Upload className="h-3.5 w-3.5" />
              Upload Photo
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            </label>
          </div>

          {/* Personal Info */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                placeholder="e.g., Abdullah Khan"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Date of Birth</label>
              <input
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Blood Group</label>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Admission Date</label>
              <input
                type="date"
                value={admissionDate}
                onChange={(e) => setAdmissionDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Phone *</label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                placeholder="+92 300 0000000"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                placeholder="student@masterschool.edu"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Student Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as StudentStatus)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Active">Active</option>
                <option value="Left">Left</option>
                <option value="Transferred">Transferred</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Residential Address *</label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                placeholder="Full street address"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Emergency Contact</label>
              <input
                type="text"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          {/* Academic Placement */}
          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Academic Session &amp; Class Placement
              </h3>
              {isSessionLocked(assignSessionId) && (
                <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                  Past historical session placement is locked (read-only)
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Academic Session *
                </label>
                <select
                  value={assignSessionId}
                  onChange={(e) => handleModalSessionChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                >
                  {db.sessions.map((s) => (
                    <option key={s.id} value={s.id} disabled={!editingStudent && isSessionLocked(s.id)}>
                      {s.name} ({s.status})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Assign Class {modalClasses.length > 0 ? '*' : ''}
                </label>
                <select
                  disabled={isSessionLocked(assignSessionId) || modalClasses.length === 0}
                  value={assignClassId}
                  onChange={(e) => {
                    const cid = e.target.value;
                    setAssignClassId(cid);
                    const firstSec = modalSections.find((s) => s.classId === cid);
                    setAssignSectionId(firstSec?.id || '');
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
                >
                  {modalClasses.length === 0 ? (
                    <option value="">No classes in session</option>
                  ) : (
                    modalClasses.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Assign Section {modalSections.some((s) => s.classId === assignClassId) ? '*' : ''}
                </label>
                <select
                  disabled={isSessionLocked(assignSessionId) || modalSections.filter((s) => s.classId === assignClassId).length === 0}
                  value={assignSectionId}
                  onChange={(e) => setAssignSectionId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
                >
                  {modalSections.filter((s) => s.classId === assignClassId).length === 0 ? (
                    <option value="">No sections yet</option>
                  ) : (
                    modalSections
                      .filter((s) => s.classId === assignClassId)
                      .map((s) => (
                        <option key={s.id} value={s.id}>{s.name} ({s.roomNumber})</option>
                      ))
                  )}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Roll Number {modalClasses.length > 0 ? '*' : ''}
                </label>
                <input
                  type="text"
                  disabled={isSessionLocked(assignSessionId)}
                  value={assignRollNumber}
                  onChange={(e) => setAssignRollNumber(e.target.value)}
                  placeholder="e.g., 9A-03"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-900 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-950"
            >
              {editingStudent ? 'Save Changes' : 'Admit Student'}
            </button>
          </div>
        </form>
      </Modal>

      {/* 8-Tab Student Profile Modal */}
      <Modal
        open={Boolean(profileStudent)}
        onClose={() => setProfileStudent(null)}
        title={profileStudent ? `${profileStudent.fullName} (${profileStudent.id})` : ''}
        subtitle="Comprehensive Permanent Student Profile & Longitudinal Academic Records"
        maxWidth="max-w-4xl"
      >
        {profileStudent && (() => {
          const parent = db.parents.find((p) => p.id === profileStudent.parentId);
          const allEnrollments = db.enrollments.filter((e) => e.studentId === profileStudent.id);
          const currentEnr = allEnrollments.find((e) => e.sessionId === selectedSessionId) || allEnrollments[0];
          const currentCls = currentEnr ? db.classes.find((c) => c.id === currentEnr.classId) : undefined;
          const currentSec = currentEnr ? db.sections.find((s) => s.id === currentEnr.sectionId) : undefined;
          const stuTransfers = db.sectionTransfers.filter((t) => t.studentId === profileStudent.id);
          const stuAttendance = db.studentAttendance.filter((a) => a.studentId === profileStudent.id);
          const stuChallans = db.feeChallans.filter((c) => c.studentId === profileStudent.id);
          const stuMarks = db.examMarks.filter((m) => m.studentId === profileStudent.id);
          const stuPromotions = db.promotions.filter((p) => p.studentId === profileStudent.id);
          const siblings = profileStudent.parentId
            ? db.students.filter((s) => s.parentId === profileStudent.parentId && s.id !== profileStudent.id)
            : [];

          return (
            <div className="space-y-5">
              {/* Top Profile Summary Strip */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="flex items-center gap-3.5">
                  {profileStudent.photoUrl ? (
                    <img src={profileStudent.photoUrl} alt={profileStudent.fullName} className="h-14 w-14 rounded-md object-cover border border-slate-200 dark:border-slate-700" />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-md bg-blue-900 text-base font-bold text-white">
                      {profileStudent.fullName.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                    </div>
                  )}
                  <div>
                    <p className="font-mono text-xs font-bold text-blue-900 dark:text-blue-300">{profileStudent.id}</p>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{profileStudent.fullName}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {currentCls?.name || 'Unassigned'} · {currentSec?.name || '—'} · Roll {currentEnr?.rollNumber || '—'}
                    </p>
                  </div>
                </div>
                {renderStudentStatusBadge(profileStudent.status)}
              </div>

              {/* 8 Profile Tabs */}
              <div className="flex gap-1.5 overflow-x-auto border-b border-slate-200 pb-2 sm:flex-wrap dark:border-slate-800">
                {PROFILE_TABS.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setProfileTab(tab)}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      profileTab === tab
                        ? 'bg-blue-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              {profileTab === 'Overview' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
                  <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
                    <p className="text-slate-500">Attendance Logs</p>
                    <p className="mt-1 text-lg font-bold tabular-nums">{stuAttendance.length} days</p>
                    <p className="mt-0.5 text-slate-500">
                      {stuAttendance.filter((a) => a.status === 'Present').length} Present
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
                    <p className="text-slate-500">Fee Paid Total</p>
                    <p className="mt-1 text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatCurrency(stuChallans.reduce((s, c) => s + c.paidAmount, 0), db.settings.feeSettings.currencySymbol)}
                    </p>
                    <p className="mt-0.5 text-slate-500">{stuChallans.length} challans issued</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
                    <p className="text-slate-500">Session Enrollments</p>
                    <p className="mt-1 text-lg font-bold tabular-nums">{allEnrollments.length}</p>
                    <p className="mt-0.5 text-slate-500">{stuPromotions.length} promotion record(s)</p>
                  </div>
                </div>
              )}

              {profileTab === 'Personal Information' && (
                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <span className="text-slate-500">Permanent Student ID:</span>{' '}
                    <strong className="font-mono">{profileStudent.id}</strong>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <span className="text-slate-500">Date of Birth:</span>{' '}
                    <strong>{formatDateShort(profileStudent.dateOfBirth)}</strong>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <span className="text-slate-500">Gender & Blood Group:</span>{' '}
                    <strong>{profileStudent.gender} · {profileStudent.bloodGroup}</strong>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <span className="text-slate-500">Admission Date:</span>{' '}
                    <strong>{formatDateShort(profileStudent.admissionDate)}</strong>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <span className="text-slate-500">Phone:</span> <strong>{profileStudent.phone}</strong>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <span className="text-slate-500">Email:</span> <strong>{profileStudent.email}</strong>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 sm:col-span-2 dark:border-slate-800">
                    <span className="text-slate-500">Residential Address:</span> <strong>{profileStudent.address}</strong>
                  </div>
                </div>
              )}

              {profileTab === 'Parent Information' && (
                <div className="space-y-4 text-xs">
                  {parent ? (
                    <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 p-4 sm:grid-cols-2 dark:border-slate-800">
                      <div><span className="text-slate-500">Parent ID:</span> <strong className="font-mono">{parent.id}</strong></div>
                      <div><span className="text-slate-500">Parent Full Name:</span> <strong>{parent.fullName} ({profileStudent.relationToParent})</strong></div>
                      <div><span className="text-slate-500">Phone:</span> <strong>{parent.phone}</strong></div>
                      <div><span className="text-slate-500">Email:</span> <strong>{parent.email}</strong></div>
                      <div><span className="text-slate-500">CNIC / ID:</span> <strong className="font-mono">{parent.cnicOrId || '—'}</strong></div>
                      <div><span className="text-slate-500">Occupation:</span> <strong>{parent.occupation}</strong></div>
                      <div className="sm:col-span-2"><span className="text-slate-500">Address:</span> <strong>{parent.address}</strong></div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-slate-500 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400">
                      No parent profile linked yet. Manage parent-child relationships exclusively in the <strong>Parents</strong> module.
                    </div>
                  )}
                  {siblings.length > 0 && (
                    <div>
                      <p className="mb-2 font-semibold text-slate-700 dark:text-slate-300">Siblings Linked Under Same Parent Record:</p>
                      <div className="space-y-1.5">
                        {siblings.map((sib) => (
                          <div key={sib.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800">
                            <span className="font-medium">{sib.fullName} ({sib.id})</span>
                            <StatusLabel status={sib.status} />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {profileTab === 'Academic History' && (
                <div className="space-y-4 text-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[460px] text-left">
                      <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                        <tr>
                          <th className="px-3 py-2">Session</th>
                          <th className="px-3 py-2">Class</th>
                          <th className="px-3 py-2">Section</th>
                          <th className="px-3 py-2">Roll No</th>
                          <th className="px-3 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {allEnrollments.map((enr) => {
                          const sName = db.sessions.find((s) => s.id === enr.sessionId)?.name || enr.sessionId;
                          const cName = db.classes.find((c) => c.id === enr.classId)?.name || enr.classId;
                          const secName = db.sections.find((s) => s.id === enr.sectionId)?.name || enr.sectionId;
                          return (
                            <tr key={enr.id}>
                              <td className="px-3 py-2 font-semibold">{sName}</td>
                              <td className="px-3 py-2">{cName}</td>
                              <td className="px-3 py-2">{secName}</td>
                              <td className="px-3 py-2 font-mono">{enr.rollNumber}</td>
                              <td className="px-3 py-2"><StatusLabel status={enr.status} /></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {stuTransfers.length > 0 && (
                    <div>
                      <p className="mb-2 font-semibold text-slate-700 dark:text-slate-300">Preserved Section Transfer History</p>
                      <div className="space-y-2">
                        {stuTransfers.map((tr) => {
                          const fromS = db.sections.find((s) => s.id === tr.fromSectionId)?.name || tr.fromSectionId;
                          const toS = db.sections.find((s) => s.id === tr.toSectionId)?.name || tr.toSectionId;
                          return (
                            <div key={tr.id} className="rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800">
                              <p className="font-medium">{fromS} → {toS} ({formatDateShort(tr.transferDate)})</p>
                              <p className="text-slate-500">{tr.reason}</p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {profileTab === 'Attendance History' && (
                <div className="text-xs">
                  {stuAttendance.length === 0 ? (
                    <p className="text-slate-500">No attendance records logged for this student yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[420px] text-left">
                        <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                          <tr>
                            <th className="px-3 py-2">Date</th>
                            <th className="px-3 py-2">Session</th>
                            <th className="px-3 py-2">Status</th>
                            <th className="px-3 py-2">Remarks</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {stuAttendance.map((a) => (
                            <tr key={a.id}>
                              <td className="px-3 py-2 tabular-nums">{formatDateShort(a.date)}</td>
                              <td className="px-3 py-2">{db.sessions.find((s) => s.id === a.sessionId)?.name}</td>
                              <td className="px-3 py-2"><StatusLabel status={a.status} /></td>
                              <td className="px-3 py-2 text-slate-500">{a.remarks || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {profileTab === 'Fee History' && (
                <div className="text-xs">
                  {stuChallans.length === 0 ? (
                    <p className="text-slate-500">No fee challans generated for this student.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[460px] text-left">
                        <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                          <tr>
                            <th className="px-3 py-2">Challan #</th>
                            <th className="px-3 py-2">Session / Month</th>
                            <th className="px-3 py-2 text-right">Net Total</th>
                            <th className="px-3 py-2 text-right">Paid</th>
                            <th className="px-3 py-2">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {stuChallans.map((c) => (
                            <tr key={c.id}>
                              <td className="px-3 py-2 font-mono">{c.challanNumber}</td>
                              <td className="px-3 py-2">
                                {db.sessions.find((s) => s.id === c.sessionId)?.name} · {c.month}
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums">{formatCurrency(c.totalAmount, db.settings.feeSettings.currencySymbol)}</td>
                              <td className="px-3 py-2 text-right tabular-nums">{formatCurrency(c.paidAmount, db.settings.feeSettings.currencySymbol)}</td>
                              <td className="px-3 py-2"><StatusLabel status={c.status} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {profileTab === 'Exams and Results' && (
                <div className="text-xs">
                  {stuMarks.length === 0 ? (
                    <p className="text-slate-500">No exam results recorded for this student yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[460px] text-left">
                        <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                          <tr>
                            <th className="px-3 py-2">Exam</th>
                            <th className="px-3 py-2">Subject</th>
                            <th className="px-3 py-2 text-right">Obtained / Max</th>
                            <th className="px-3 py-2 text-right">%</th>
                            <th className="px-3 py-2">Grade</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {stuMarks.map((m) => {
                            const ex = db.exams.find((e) => e.id === m.examId);
                            const sub = db.subjects.find((s) => s.id === m.subjectId);
                            const fmCfg = (db.subjectFullMarks || []).find(
                              (f) =>
                                f.sessionId === m.sessionId &&
                                f.classId === m.classId &&
                                f.sectionId === m.sectionId &&
                                f.subjectId === m.subjectId
                            );
                            const exCfg = ex?.subjects.find((s) => s.subjectId === m.subjectId);
                            const effMax = fmCfg?.fullMarks || exCfg?.maxMarks || m.maxMarks || 100;
                            const effObt = Math.min(Math.max(0, m.obtainedMarks), effMax);
                            const pct = effMax > 0 ? Math.round((effObt / effMax) * 1000) / 10 : 0;
                            const { grade, passed } = calculateGrade(pct, db.settings.examSettings);
                            return (
                              <tr key={m.id}>
                                <td className="px-3 py-2 font-medium">{ex?.name || m.examId}</td>
                                <td className="px-3 py-2">{sub?.name || m.subjectId}</td>
                                <td className="px-3 py-2 text-right font-mono tabular-nums">{effObt} / {effMax}</td>
                                <td className="px-3 py-2 text-right tabular-nums">{pct}%</td>
                                <td className="px-3 py-2 font-semibold">{grade} ({passed ? 'Pass' : 'Fail'})</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {profileTab === 'Promotion History' && (
                <div className="text-xs">
                  {stuPromotions.length === 0 ? (
                    <p className="text-slate-500">No promotion transitions recorded yet for {profileStudent.id}.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[520px] text-left">
                        <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                          <tr>
                            <th className="px-3 py-2">Date</th>
                            <th className="px-3 py-2">From Session / Class</th>
                            <th className="px-3 py-2">To Session / Class</th>
                            <th className="px-3 py-2">Status</th>
                            <th className="px-3 py-2">Remarks</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {stuPromotions.map((p) => {
                            const fs = db.sessions.find((s) => s.id === p.fromSessionId)?.name;
                            const ts = db.sessions.find((s) => s.id === p.toSessionId)?.name;
                            const fc = db.classes.find((c) => c.id === p.fromClassId)?.name;
                            const tc = db.classes.find((c) => c.id === p.toClassId)?.name;
                            return (
                              <tr key={p.id}>
                                <td className="px-3 py-2 tabular-nums">{formatDateShort(p.promotedDate)}</td>
                                <td className="px-3 py-2">{fs} · {fc} ({p.fromRollNumber})</td>
                                <td className="px-3 py-2">{ts} · {tc} ({p.toRollNumber})</td>
                                <td className="px-3 py-2"><StatusLabel status={p.status} /></td>
                                <td className="px-3 py-2 text-slate-500">{p.remarks}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Print Preview Modal */}
      <PrintPreviewModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        title={`Student Directory — ${activeFilterSession ? `Session ${activeFilterSession.name}` : 'All Sessions'}`}
        subtitle={`Total ${combinedRows.length} student records`}
      >
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b-2 border-slate-300 bg-slate-100">
              <th className="p-2">Permanent ID</th>
              <th className="p-2">Student Name</th>
              <th className="p-2">Class & Section</th>
              <th className="p-2">Roll No</th>
              <th className="p-2">Parent</th>
              <th className="p-2">Phone</th>
              <th className="p-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {combinedRows.map(({ student, enrollment, cls, sec, parent }) => (
              <tr key={student.id} className="border-b border-slate-200">
                <td className="p-2 font-mono">{student.id}</td>
                <td className="p-2 font-semibold">{student.fullName}</td>
                <td className="p-2">{cls ? `${cls.name} (${sec?.name || '—'})` : '—'}</td>
                <td className="p-2 font-mono">{enrollment?.rollNumber || '—'}</td>
                <td className="p-2">{parent?.fullName || '—'}</td>
                <td className="p-2">{student.phone}</td>
                <td className="p-2">{student.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </PrintPreviewModal>

      <ConfirmDialog
        open={Boolean(confirmLeftStudent)}
        onClose={() => setConfirmLeftStudent(null)}
        onConfirm={() => {
          if (!confirmLeftStudent) return;
          const res = markStudentLeft(confirmLeftStudent.id);
          showToast(
            res.ok ? 'success' : 'error',
            res.ok ? 'Student Marked as Left' : 'Action Blocked',
            res.message
          );
          if (res.ok && profileStudent?.id === confirmLeftStudent.id) {
            setProfileStudent((prev) => (prev ? { ...prev, status: 'Left' } : prev));
          }
        }}
        title="Mark Student as Left"
        message="Are you sure you want to mark this student as Left?"
        confirmLabel="Confirm"
        danger
      />
    </div>
  );
};
