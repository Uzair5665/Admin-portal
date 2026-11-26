import React, { useMemo, useState } from 'react';
import { AlertCircle, BookOpen, Edit3, Eye, Plus, Search, Trash2 } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useToast } from '../context/ToastContext';
import { AcademicSession, SchoolClass, Section, Subject, Teacher, TeacherAssignment } from '../types/school';
import { ConfirmDialog, EmptyState, Modal, StatusLabel } from '../components/ui/CommonUI';

interface SubjectTableRow {
  rowKey: string;
  sub: Subject;
  assignment: TeacherAssignment | null;
  cls: SchoolClass | null;
  sec: Section | null;
  teacher: Teacher | null;
  session: AcademicSession | null;
}

export const SubjectsPage: React.FC = () => {
  const {
    db,
    activeSession,
    selectedSessionId,
    saveSubjectAssignment,
    updateSubjectWithAssignment,
    deleteSubjectAssignment,
  } = useSchool();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [sessionFilter, setSessionFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'Core' | 'Elective'>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<SubjectTableRow | null>(null);
  const [detailRow, setDetailRow] = useState<SubjectTableRow | null>(null);
  const [deletingRow, setDeletingRow] = useState<SubjectTableRow | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [department, setDepartment] = useState('Sciences');
  const [type, setType] = useState<'Core' | 'Elective'>('Core');
  const [defaultMaxMarks, setDefaultMaxMarks] = useState(100);
  const [defaultPassMarks, setDefaultPassMarks] = useState(40);
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'Active' | 'Inactive'>('Active');

  // Assign To fields (Required)
  const [assignScope, setAssignScope] = useState<'full'>('full');
  const [formSessionId, setFormSessionId] = useState('');
  const [formClassId, setFormClassId] = useState('');
  const [formSectionId, setFormSectionId] = useState('');
  const [formTeacherId, setFormTeacherId] = useState('');

  // Dynamic options loaded from Class, Section, Teacher, and Session management
  const availableClasses = useMemo(
    () =>
      db.classes
        .filter((c) => c.sessionId === formSessionId)
        .sort((a, b) => a.numericLevel - b.numericLevel),
    [db.classes, formSessionId]
  );

  const availableSections = useMemo(
    () =>
      db.sections
        .filter((s) => s.sessionId === formSessionId && s.classId === formClassId)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [db.sections, formSessionId, formClassId]
  );

  const availableTeachers = useMemo(
    () =>
      [...db.teachers]
        .filter((t) => t.status !== 'Left' || t.id === formTeacherId)
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [db.teachers, formTeacherId]
  );

  // Live duplicate check for (Subject, Class, Section, Session)
  const duplicateAssignmentWarning = useMemo(() => {
    if (!formSessionId || !formClassId || !formSectionId) return '';
    const trimmedName = name.trim().toLowerCase();
    const trimmedCode = code.trim().toUpperCase();
    if (!trimmedName && !trimmedCode) return '';

    const matchingSubject = editingRow
      ? editingRow.sub
      : db.subjects.find(
          (s) =>
            (trimmedCode && s.code.trim().toUpperCase() === trimmedCode) ||
            (trimmedName && s.name.trim().toLowerCase() === trimmedName)
        );

    if (!matchingSubject) return '';

    const conflict = db.teacherAssignments.find(
      (a) =>
        a.id !== (editingRow?.assignment?.id || '') &&
        a.sessionId === formSessionId &&
        a.classId === formClassId &&
        a.sectionId === formSectionId &&
        a.subjectId === matchingSubject.id
    );

    if (!conflict) return '';
    const clsName = db.classes.find((c) => c.id === formClassId)?.name || '';
    const secName = db.sections.find((s) => s.id === formSectionId)?.name || '';
    return `"${matchingSubject.name}" (${matchingSubject.code}) is already assigned to ${clsName} — ${secName} in this academic session.`;
  }, [
    code,
    db.classes,
    db.sections,
    db.subjects,
    db.teacherAssignments,
    editingRow,
    formClassId,
    formSectionId,
    formSessionId,
    name,
  ]);

  // Build table rows: one row per assignment + any unassigned catalog subjects
  const subjectRows = useMemo<SubjectTableRow[]>(() => {
    const rows: SubjectTableRow[] = [];

    db.subjects.forEach((sub) => {
      if (typeFilter !== 'all' && sub.type !== typeFilter) return;

      const subAssignments = db.teacherAssignments.filter((a) => a.subjectId === sub.id);
      const matchingAssignments =
        sessionFilter === 'all'
          ? subAssignments
          : subAssignments.filter((a) => a.sessionId === sessionFilter);

      if (matchingAssignments.length > 0) {
        matchingAssignments.forEach((asg) => {
          const cls = db.classes.find((c) => c.id === asg.classId) || null;
          const sec = db.sections.find((s) => s.id === asg.sectionId) || null;
          const teacher = db.teachers.find((t) => t.id === asg.teacherId) || null;
          const session = db.sessions.find((ses) => ses.id === asg.sessionId) || null;
          rows.push({
            rowKey: asg.id,
            sub,
            assignment: asg,
            cls,
            sec,
            teacher,
            session,
          });
        });
      } else if (sessionFilter === 'all' && subAssignments.length === 0) {
        rows.push({
          rowKey: sub.id,
          sub,
          assignment: null,
          cls: null,
          sec: null,
          teacher: null,
          session: null,
        });
      }
    });

    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (!q) return true;
      return (
        row.sub.name.toLowerCase().includes(q) ||
        row.sub.code.toLowerCase().includes(q) ||
        row.sub.department.toLowerCase().includes(q) ||
        (row.cls?.name || '').toLowerCase().includes(q) ||
        (row.sec?.name || '').toLowerCase().includes(q) ||
        (row.teacher?.fullName || '').toLowerCase().includes(q) ||
        (row.session?.name || '').toLowerCase().includes(q)
      );
    });
  }, [
    db.classes,
    db.sections,
    db.sessions,
    db.subjects,
    db.teacherAssignments,
    db.teachers,
    search,
    sessionFilter,
    typeFilter,
  ]);

  const openAdd = () => {
    const defaultSesId =
      (sessionFilter !== 'all' ? sessionFilter : '') ||
      activeSession?.id ||
      selectedSessionId ||
      db.sessions[0]?.id ||
      '';
    setEditingRow(null);
    setName('');
    setCode('');
    setDepartment('Sciences');
    setType('Core');
    setDefaultMaxMarks(100);
    setDefaultPassMarks(40);
    setDescription('');
    setStatus('Active');
    setAssignScope('full');
    setFormSessionId(defaultSesId);
    setFormClassId('');
    setFormSectionId('');
    setFormTeacherId('');
    setFormOpen(true);
  };

  const openEdit = (row: SubjectTableRow) => {
    const defaultSesId =
      row.assignment?.sessionId ||
      activeSession?.id ||
      selectedSessionId ||
      db.sessions[0]?.id ||
      '';
    setEditingRow(row);
    setName(row.sub.name);
    setCode(row.sub.code);
    setDepartment(row.sub.department);
    setType(row.sub.type);
    setDefaultMaxMarks(row.sub.defaultMaxMarks);
    setDefaultPassMarks(row.sub.defaultPassMarks);
    setDescription(row.sub.description);
    setStatus(row.sub.status || 'Active');
    setAssignScope('full');
    setFormSessionId(defaultSesId);
    setFormClassId(row.assignment?.classId || '');
    setFormSectionId(row.assignment?.sectionId || '');
    setFormTeacherId(row.assignment?.teacherId || '');
    setFormOpen(true);
  };

  const handleSessionChange = (nextSessionId: string) => {
    setFormSessionId(nextSessionId);
    setFormClassId('');
    setFormSectionId('');
  };

  const handleClassChange = (nextClassId: string) => {
    setFormClassId(nextClassId);
    setFormSectionId('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) {
      showToast('error', 'Validation Error', 'Subject name and subject code are required.');
      return;
    }
    if (!formSessionId || !formClassId || !formSectionId || !formTeacherId) {
      showToast(
        'error',
        'Assign To Required',
        'Please select Academic Session, Class, Section, and Teacher under Assign To.'
      );
      return;
    }

    if (editingRow) {
      const res = updateSubjectWithAssignment({
        subject: {
          ...editingRow.sub,
          name: name.trim(),
          code: code.trim().toUpperCase(),
          department: department.trim() || 'General',
          type,
          defaultMaxMarks: Number(defaultMaxMarks) || 100,
          defaultPassMarks: Number(defaultPassMarks) || 40,
          description: description.trim(),
          status,
        },
        assignmentId: editingRow.assignment?.id || null,
        sessionId: formSessionId,
        classId: formClassId,
        sectionId: formSectionId,
        teacherId: formTeacherId,
      });
      showToast(res.ok ? 'success' : 'error', 'Subjects', res.message);
      if (res.ok) setFormOpen(false);
    } else {
      const res = saveSubjectAssignment({
        name: name.trim(),
        code: code.trim().toUpperCase(),
        description: description.trim(),
        department: department.trim() || 'General',
        type,
        defaultMaxMarks: Number(defaultMaxMarks) || 100,
        defaultPassMarks: Number(defaultPassMarks) || 40,
        status,
        sessionId: formSessionId,
        classId: formClassId,
        sectionId: formSectionId,
        teacherId: formTeacherId,
      });
      showToast(res.ok ? 'success' : 'error', 'Subjects', res.message);
      if (res.ok) setFormOpen(false);
    }
  };

  const selectedFormSessionName = db.sessions.find((s) => s.id === formSessionId)?.name;
  const selectedFormClassName = availableClasses.find((c) => c.id === formClassId)?.name;
  const selectedFormSectionName = availableSections.find((s) => s.id === formSectionId)?.name;
  const selectedFormTeacherName = availableTeachers.find((t) => t.id === formTeacherId)?.fullName;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Subjects Management</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Subject registration, class &amp; section mapping, and teacher assignments across academic sessions
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950"
        >
          <Plus className="h-4 w-4" /> Add New Subject
        </button>
      </div>

      {/* Unified Subjects Workspace */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/70 p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search subject, code, class, section, teacher..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <select
              value={sessionFilter}
              onChange={(e) => setSessionFilter(e.target.value)}
              aria-label="Filter subjects by academic session"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="all">All Sessions</option>
              {db.sessions.map((ses) => (
                <option key={ses.id} value={ses.id}>
                  {ses.name}
                  {ses.status === 'Active' ? ' (Active)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="flex w-full flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 lg:w-auto dark:bg-slate-800">
            {(['all', 'Core', 'Elective'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`min-h-[34px] flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors lg:flex-none ${
                  typeFilter === t ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-700 dark:text-white' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t === 'all' ? 'All Subjects' : t}
              </button>
            ))}
          </div>
        </div>

        {subjectRows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<BookOpen className="h-6 w-6" />}
              title="No subjects found"
              description="Try adjusting your search or session filter, or click Add New Subject to create and assign a subject."
              action={
                <button
                  type="button"
                  onClick={openAdd}
                  className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950"
                >
                  Add New Subject
                </button>
              }
            />
          </div>
        ) : (
          <>
            {/* Mobile Subject Cards */}
            <div className="divide-y divide-slate-100 lg:hidden dark:divide-slate-800">
              {subjectRows.map((row) => (
                <div key={row.rowKey} className="space-y-3 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] font-bold text-blue-700 dark:text-blue-300">{row.sub.code}</span>
                      <p className="font-bold text-slate-900 dark:text-slate-100">{row.sub.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {row.sub.department} · {row.sub.type} · Max {row.sub.defaultMaxMarks} / Pass {row.sub.defaultPassMarks}
                      </p>
                    </div>
                    <StatusLabel status={row.sub.status || 'Active'} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px] dark:bg-slate-800/40">
                    <div>
                      <span className="text-slate-500">Class:</span>{' '}
                      <strong className="text-slate-800 dark:text-slate-200">{row.cls?.name || 'Unassigned'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Section:</span>{' '}
                      <strong className="text-slate-800 dark:text-slate-200">{row.sec?.name || 'Unassigned'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Teacher:</span>{' '}
                      <strong className="text-slate-800 dark:text-slate-200">{row.teacher?.fullName || 'Unassigned'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Session:</span>{' '}
                      <strong className="tabular-nums text-slate-800 dark:text-slate-200">{row.session?.name || '—'}</strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailRow(row)}
                      className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold hover:bg-slate-100 dark:border-slate-700"
                    >
                      <Eye className="h-3.5 w-3.5" /> View
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(row)}
                      className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingRow(row)}
                      className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Subjects Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Subject Name</th>
                    <th className="px-4 py-3 font-semibold">Subject Code</th>
                    <th className="px-4 py-3 font-semibold">Class</th>
                    <th className="px-4 py-3 font-semibold">Section</th>
                    <th className="px-4 py-3 font-semibold">Assigned Teacher</th>
                    <th className="px-4 py-3 font-semibold">Academic Session</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {subjectRows.map((row) => (
                    <tr key={row.rowKey} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{row.sub.name}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {row.sub.department} · {row.sub.type} · Max {row.sub.defaultMaxMarks}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold whitespace-nowrap text-blue-800 dark:text-blue-300">
                        {row.sub.code}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {row.cls ? (
                          <span className="font-medium text-slate-800 dark:text-slate-200">{row.cls.name}</span>
                        ) : (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {row.sec ? (
                          <span className="text-slate-700 dark:text-slate-300">{row.sec.name}</span>
                        ) : (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {row.teacher ? (
                          <span className="font-medium text-slate-800 dark:text-slate-200">{row.teacher.fullName}</span>
                        ) : (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                        {row.session ? (
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {row.session.name}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusLabel status={row.sub.status || 'Active'} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailRow(row)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-100 dark:border-slate-700"
                          >
                            <Eye className="h-3.5 w-3.5" /> View
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(row)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingRow(row)}
                            className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Subject Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingRow ? `Edit Subject — ${editingRow.sub.code}` : 'Add New Subject'}
        subtitle="Create or update subject details and assign to a specific Class, Section, Teacher, and Academic Session."
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="sub-name" className="mb-1 block font-semibold">Subject Name *</label>
              <input
                id="sub-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Biology"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label htmlFor="sub-code" className="mb-1 block font-semibold">Subject Code *</label>
              <input
                id="sub-code"
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g., BIO-109"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono uppercase dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label htmlFor="sub-dept" className="mb-1 block font-semibold">Department</label>
              <input
                id="sub-dept"
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="sub-type" className="mb-1 block font-semibold">Type</label>
                <select
                  id="sub-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as 'Core' | 'Elective')}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="Core">Core</option>
                  <option value="Elective">Elective</option>
                </select>
              </div>
              <div>
                <label htmlFor="sub-status" className="mb-1 block font-semibold">Status</label>
                <select
                  id="sub-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'Active' | 'Inactive')}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="sub-max-marks" className="mb-1 block font-semibold">Default Max Marks</label>
              <input
                id="sub-max-marks"
                type="number"
                min={10}
                value={defaultMaxMarks}
                onChange={(e) => setDefaultMaxMarks(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label htmlFor="sub-pass-marks" className="mb-1 block font-semibold">Default Pass Marks</label>
              <input
                id="sub-pass-marks"
                type="number"
                min={5}
                value={defaultPassMarks}
                onChange={(e) => setDefaultPassMarks(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div>
            <label htmlFor="sub-desc" className="mb-1 block font-semibold">Description (Optional)</label>
            <input
              id="sub-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional curriculum overview or syllabus notes"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          {/* Required Assign To Section */}
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-800/40">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="assign-to-scope" className="font-bold text-slate-900 dark:text-slate-100">
                Assign To <span className="text-red-600">*</span>
              </label>
              <select
                id="assign-to-scope"
                required
                value={assignScope}
                onChange={(e) => setAssignScope(e.target.value as 'full')}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="full">Class / Grade, Section &amp; Teacher</option>
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="assign-session" className="mb-1 block font-semibold">
                  Academic Session <span className="text-red-600">*</span>
                </label>
                <select
                  id="assign-session"
                  required
                  value={formSessionId}
                  onChange={(e) => handleSessionChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="">Select Academic Session</option>
                  {db.sessions.map((ses) => (
                    <option key={ses.id} value={ses.id}>
                      {ses.name} ({ses.status})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="assign-class" className="mb-1 block font-semibold">
                  Assign To Class <span className="text-red-600">*</span>
                </label>
                <select
                  id="assign-class"
                  required
                  value={formClassId}
                  onChange={(e) => handleClassChange(e.target.value)}
                  disabled={!formSessionId || availableClasses.length === 0}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="">
                    {!formSessionId
                      ? 'Select Session First'
                      : availableClasses.length === 0
                        ? 'No Classes in Session'
                        : 'Select Class / Grade'}
                  </option>
                  {availableClasses.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
                {formSessionId && availableClasses.length === 0 && (
                  <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-400">
                    No classes found for this session. Create a class in Classes Management first.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="assign-section" className="mb-1 block font-semibold">
                  Assign To Section <span className="text-red-600">*</span>
                </label>
                <select
                  id="assign-section"
                  required
                  value={formSectionId}
                  onChange={(e) => setFormSectionId(e.target.value)}
                  disabled={!formClassId || availableSections.length === 0}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="">
                    {!formClassId
                      ? 'Select Class First'
                      : availableSections.length === 0
                        ? 'No Sections in Class'
                        : 'Select Section'}
                  </option>
                  {availableSections.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name} {sec.roomNumber ? `(Room ${sec.roomNumber})` : ''}
                    </option>
                  ))}
                </select>
                {formClassId && availableSections.length === 0 && (
                  <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-400">
                    No sections found for this class. Add a section in Sections Management first.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="assign-teacher" className="mb-1 block font-semibold">
                  Assign To Teacher <span className="text-red-600">*</span>
                </label>
                <select
                  id="assign-teacher"
                  required
                  value={formTeacherId}
                  onChange={(e) => setFormTeacherId(e.target.value)}
                  disabled={availableTeachers.length === 0}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="">
                    {availableTeachers.length === 0 ? 'No Teachers Available' : 'Select Teacher'}
                  </option>
                  {availableTeachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} {t.specialization ? `— ${t.specialization}` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedFormClassName && selectedFormSectionName && selectedFormTeacherName && selectedFormSessionName && (
              <p className="text-[11px] font-medium text-blue-900 dark:text-blue-300">
                Assignment Target: {selectedFormClassName} · {selectedFormSectionName} · {selectedFormTeacherName} ({selectedFormSessionName})
              </p>
            )}

            {duplicateAssignmentWarning && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" />
                <span>{duplicateAssignmentWarning}</span>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 font-semibold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={Boolean(duplicateAssignmentWarning)}
              className="rounded-lg bg-blue-900 px-5 py-2 font-semibold text-white hover:bg-blue-950 disabled:opacity-50"
            >
              {editingRow ? 'Update Subject' : 'Save Subject'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Subject Details Modal */}
      <Modal
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        title={detailRow ? `${detailRow.sub.name} (${detailRow.sub.code})` : ''}
        subtitle={
          detailRow?.session
            ? `Academic Session ${detailRow.session.name} · ${detailRow.cls?.name || ''} ${detailRow.sec?.name || ''}`
            : 'Subject Profile & Assignments'
        }
      >
        {detailRow && (() => {
          const allAssignments = db.teacherAssignments.filter((a) => a.subjectId === detailRow.sub.id);
          return (
            <div className="space-y-4 text-xs">
              <p className="text-slate-600 dark:text-slate-300">
                {detailRow.sub.description || 'No description provided.'}
              </p>
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-2 dark:border-slate-800">
                <div><span className="text-slate-500">Department:</span> <strong>{detailRow.sub.department}</strong></div>
                <div><span className="text-slate-500">Type:</span> <strong>{detailRow.sub.type}</strong></div>
                <div><span className="text-slate-500">Max Marks:</span> <strong className="font-mono tabular-nums">{detailRow.sub.defaultMaxMarks}</strong></div>
                <div><span className="text-slate-500">Pass Marks:</span> <strong className="font-mono tabular-nums">{detailRow.sub.defaultPassMarks}</strong></div>
                <div>
                  <span className="text-slate-500">Status:</span>{' '}
                  <StatusLabel status={detailRow.sub.status || 'Active'} />
                </div>
                {detailRow.teacher && (
                  <div><span className="text-slate-500">Assigned Teacher:</span> <strong>{detailRow.teacher.fullName}</strong></div>
                )}
              </div>

              <div>
                <h4 className="mb-1.5 font-bold">All Class, Section &amp; Teacher Assignments ({allAssignments.length})</h4>
                {allAssignments.length === 0 ? (
                  <p className="text-slate-500">No class, section, or teacher assignments recorded yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {allAssignments.map((a) => {
                      const t = db.teachers.find((tc) => tc.id === a.teacherId);
                      const c = db.classes.find((cl) => cl.id === a.classId);
                      const s = db.sections.find((sc) => sc.id === a.sectionId);
                      const ses = db.sessions.find((ss) => ss.id === a.sessionId);
                      return (
                        <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800">
                          <div>
                            <span className="font-semibold text-slate-900 dark:text-slate-100">{t?.fullName || a.teacherId}</span>
                            <span className="ml-2 text-slate-500">{c?.name} · {s?.name}</span>
                          </div>
                          <span className="font-mono text-[11px] tabular-nums text-blue-800 dark:text-blue-300">
                            {ses?.name || a.sessionId}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingRow)}
        onClose={() => setDeletingRow(null)}
        onConfirm={() => {
          if (!deletingRow) return;
          const res = deleteSubjectAssignment(deletingRow.sub.id, deletingRow.assignment?.id || null);
          showToast(res.ok ? 'success' : 'error', 'Subjects', res.message);
        }}
        title={
          deletingRow?.assignment
            ? `Remove Assignment for "${deletingRow.sub.name}"?`
            : `Delete Subject "${deletingRow?.sub.name || ''}"?`
        }
        message={
          deletingRow?.assignment
            ? `This will remove the assignment of ${deletingRow.sub.name} (${deletingRow.cls?.name || ''} ${deletingRow.sec?.name || ''}, ${deletingRow.session?.name || ''}). If no other assignments or exam marks depend on this subject, the subject record will also be removed.`
            : 'This will remove the subject from the catalog if no historical exam marks depend on it.'
        }
        confirmLabel="Confirm Delete"
        danger
      />
    </div>
  );
};
