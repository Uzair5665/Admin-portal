import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Edit3, Eye, History, Layers, Plus, Search, UserPlus } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useToast } from '../context/ToastContext';
import { Section } from '../types/school';
import { formatDateShort } from '../utils/exportPrint';
import { EmptyState, Modal, StatusLabel } from '../components/ui/CommonUI';

export const SectionsPage: React.FC = () => {
  const {
    db,
    selectedSession,
    selectedSessionId,
    setSelectedSessionId,
    isSelectedSessionReadOnly,
    addSection,
    updateSection,
    updateStudent,
    transferStudentSection,
  } = useSchool();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [detailSection, setDetailSection] = useState<Section | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignStudentId, setAssignStudentId] = useState('');
  const [assignTargetSectionId, setAssignTargetSectionId] = useState('');
  const [assignRollNo, setAssignRollNo] = useState('');

  // Add/Edit Section State
  const [classId, setClassId] = useState('');
  const [name, setName] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [capacity, setCapacity] = useState(35);
  const [classTeacherId, setClassTeacherId] = useState('');

  // Transfer Student Section State
  const [transferStudentId, setTransferStudentId] = useState('');
  const [transferToSectionId, setTransferToSectionId] = useState('');
  const [transferNewRoll, setTransferNewRoll] = useState('');
  const [transferReason, setTransferReason] = useState('');

  const sessionClasses = useMemo(
    () => db.classes.filter((c) => c.sessionId === selectedSessionId).sort((a, b) => a.numericLevel - b.numericLevel),
    [db.classes, selectedSessionId]
  );

  const sessionSections = useMemo(() => {
    return db.sections
      .filter((s) => s.sessionId === selectedSessionId)
      .filter((s) => classFilter === 'all' || s.classId === classFilter)
      .filter((s) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        const clsName = db.classes.find((c) => c.id === s.classId)?.name || '';
        return (
          s.name.toLowerCase().includes(q) ||
          s.roomNumber.toLowerCase().includes(q) ||
          clsName.toLowerCase().includes(q)
        );
      })
      .map((sec) => {
        const cls = db.classes.find((c) => c.id === sec.classId);
        const teacher = db.teachers.find((t) => t.id === sec.classTeacherId);
        const enrollments = db.enrollments.filter((e) => {
          if (e.sessionId !== selectedSessionId || e.sectionId !== sec.id) return false;
          const stu = db.students.find((st) => st.id === e.studentId);
          return stu?.status !== 'Left';
        });
        return { sec, cls, teacher, enrollments };
      });
  }, [db.sections, db.classes, db.teachers, db.enrollments, db.students, selectedSessionId, classFilter, search]);

  const sessionTransfers = useMemo(
    () => db.sectionTransfers.filter((t) => t.sessionId === selectedSessionId),
    [db.sectionTransfers, selectedSessionId]
  );

  const sessionEnrollments = useMemo(
    () =>
      db.enrollments.filter((e) => {
        if (e.sessionId !== selectedSessionId) return false;
        const stu = db.students.find((s) => s.id === e.studentId);
        return stu?.status !== 'Left';
      }),
    [db.enrollments, db.students, selectedSessionId]
  );

  const unenrolledStudents = useMemo(() => {
    const enrolledIds = new Set(sessionEnrollments.map((e) => e.studentId));
    return db.students.filter((s) => s.status === 'Active' && !enrolledIds.has(s.id));
  }, [db.students, sessionEnrollments]);

  const openAdd = () => {
    setEditingSection(null);
    setClassId(sessionClasses[0]?.id || '');
    setName('');
    setRoomNumber('');
    setCapacity(db.settings.academicSettings.defaultSectionCapacity || 35);
    setClassTeacherId(db.teachers.find((t) => t.status === 'Active')?.id || '');
    setFormOpen(true);
  };

  const openEdit = (sec: Section) => {
    setEditingSection(sec);
    setClassId(sec.classId);
    setName(sec.name);
    setRoomNumber(sec.roomNumber);
    setCapacity(sec.capacity);
    setClassTeacherId(sec.classTeacherId || '');
    setFormOpen(true);
  };

  const openTransfer = (preselectStudentId?: string) => {
    const firstEnr = preselectStudentId
      ? sessionEnrollments.find((e) => e.studentId === preselectStudentId)
      : sessionEnrollments[0];
    setTransferStudentId(firstEnr?.studentId || '');
    const altSec = db.sections.find(
      (s) => s.sessionId === selectedSessionId && s.id !== firstEnr?.sectionId
    );
    setTransferToSectionId(altSec?.id || '');
    setTransferNewRoll('');
    setTransferReason('');
    setTransferOpen(true);
  };

  const handleSaveSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!classId || !name.trim() || !roomNumber.trim()) {
      showToast('error', 'Validation Error', 'Class, section name, and room number are required.');
      return;
    }
    if (editingSection) {
      const res = updateSection({
        ...editingSection,
        classId,
        name: name.trim(),
        roomNumber: roomNumber.trim(),
        capacity: Number(capacity) || 35,
        classTeacherId: classTeacherId || undefined,
      });
      showToast(res.ok ? 'success' : 'error', 'Sections', res.message);
      if (res.ok) setFormOpen(false);
    } else {
      const res = addSection({
        sessionId: selectedSessionId,
        classId,
        name: name.trim(),
        roomNumber: roomNumber.trim(),
        capacity: Number(capacity) || 35,
        classTeacherId: classTeacherId || undefined,
      });
      showToast(res.ok ? 'success' : 'error', 'Sections', res.message);
      if (res.ok) setFormOpen(false);
    }
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferStudentId || !transferToSectionId) {
      showToast('error', 'Selection Required', 'Select both a student and destination section.');
      return;
    }
    const res = transferStudentSection(
      transferStudentId,
      selectedSessionId,
      transferToSectionId,
      transferReason.trim() || 'Section transfer approved by Admin',
      transferNewRoll.trim() || undefined
    );
    showToast(res.ok ? 'success' : 'error', res.ok ? 'Section Transferred' : 'Transfer Blocked', res.message);
    if (res.ok) setTransferOpen(false);
  };

  const openAssignStudent = () => {
    setAssignStudentId(unenrolledStudents[0]?.id || '');
    setAssignTargetSectionId(db.sections.find((s) => s.sessionId === selectedSessionId)?.id || '');
    setAssignRollNo('');
    setAssignOpen(true);
  };

  const handleAssignStudentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const stu = db.students.find((s) => s.id === assignStudentId);
    const sec = db.sections.find((s) => s.id === assignTargetSectionId && s.sessionId === selectedSessionId);
    if (!stu || !sec) {
      showToast('error', 'Selection Required', 'Select both a student and a target section.');
      return;
    }
    const res = updateStudent(stu, undefined, {
      sessionId: selectedSessionId,
      classId: sec.classId,
      sectionId: sec.id,
      rollNumber: assignRollNo.trim() || `${stu.id.replace('MSS-STU-', 'R-')}`,
    });
    showToast(res.ok ? 'success' : 'error', res.ok ? 'Student Assigned' : 'Assignment Failed', res.message);
    if (res.ok) setAssignOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Sections Management</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Session-specific sections, class teachers, and student section assignments · {selectedSession.name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isSelectedSessionReadOnly || unenrolledStudents.length === 0 || sessionSections.length === 0}
            onClick={openAssignStudent}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <UserPlus className="h-3.5 w-3.5" /> Assign Student
          </button>
          <button
            type="button"
            disabled={isSelectedSessionReadOnly || sessionEnrollments.length === 0}
            onClick={() => openTransfer()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-40 dark:border-blue-800 dark:bg-blue-950/30 dark:text-blue-300"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" /> Transfer Student Section
          </button>
          <button
            type="button"
            disabled={isSelectedSessionReadOnly}
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-40"
          >
            <Plus className="h-4 w-4" /> Add Section
          </button>
        </div>
      </div>

      {/* Unified Sections Workspace */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by section name, room number, or class..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <select
            value={selectedSessionId}
            onChange={(e) => {
              setSelectedSessionId(e.target.value);
              setClassFilter('all');
            }}
            aria-label="Filter sections by academic session"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
          >
            {db.sessions.map((s) => (
              <option key={s.id} value={s.id}>
                Session {s.name} ({s.status})
              </option>
            ))}
          </select>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="all">All Classes in {selectedSession.name}</option>
            {sessionClasses.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        {sessionSections.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Layers className="h-6 w-6" />}
              title="No sections found"
              description="Add a section under a class for this academic session."
            />
          </div>
        ) : (
          <>
            {/* Mobile Section Cards */}
            <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
              {sessionSections.map(({ sec, cls, teacher, enrollments }) => (
                <div key={sec.id} className="space-y-3 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900 dark:text-slate-100">
                        {cls?.name || '—'} · <span className="text-blue-700 dark:text-blue-300">{sec.name}</span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Room <span className="font-mono font-medium">{sec.roomNumber}</span> · Teacher: {teacher?.fullName || 'Unassigned'}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] font-bold tabular-nums dark:bg-slate-800">
                      {enrollments.length} / {sec.capacity}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailSection(sec)}
                      className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold hover:bg-slate-100 dark:border-slate-700"
                    >
                      <Eye className="h-3.5 w-3.5" /> Student List
                    </button>
                    <button
                      type="button"
                      disabled={isSelectedSessionReadOnly}
                      onClick={() => openEdit(sec)}
                      className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-40 dark:border-slate-700 dark:text-blue-400"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Sections Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Class</th>
                    <th className="px-4 py-3 font-semibold">Section</th>
                    <th className="px-4 py-3 font-semibold">Room</th>
                    <th className="px-4 py-3 font-semibold">Class Teacher</th>
                    <th className="px-4 py-3 text-right font-semibold">Students / Capacity</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sessionSections.map(({ sec, cls, teacher, enrollments }) => (
                    <tr key={sec.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">{cls?.name || '—'}</td>
                      <td className="px-4 py-3 font-medium text-blue-800 dark:text-blue-300">{sec.name}</td>
                      <td className="px-4 py-3 font-mono">{sec.roomNumber}</td>
                      <td className="px-4 py-3">{teacher?.fullName || <span className="text-slate-400">Unassigned</span>}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        <span className="font-bold text-slate-900 dark:text-slate-100">{enrollments.length}</span> / {sec.capacity}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailSection(sec)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-100 dark:border-slate-700"
                          >
                            <Eye className="h-3.5 w-3.5" /> Student List
                          </button>
                          <button
                            type="button"
                            disabled={isSelectedSessionReadOnly}
                            onClick={() => openEdit(sec)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-40 dark:border-slate-700 dark:text-blue-400"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Edit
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

      {/* Preserved Section Transfer History */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-4 w-4 text-blue-900 dark:text-blue-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Preserved Section Transfer History ({selectedSession.name})
          </h3>
        </div>
        {sessionTransfers.length === 0 ? (
          <p className="text-xs text-slate-500">No section transfers recorded in {selectedSession.name} yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/60">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Student</th>
                  <th className="px-3 py-2">From Section</th>
                  <th className="px-3 py-2">To Section</th>
                  <th className="px-3 py-2">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sessionTransfers.map((tr) => {
                  const stu = db.students.find((s) => s.id === tr.studentId);
                  const fromSec = db.sections.find((s) => s.id === tr.fromSectionId);
                  const toSec = db.sections.find((s) => s.id === tr.toSectionId);
                  return (
                    <tr key={tr.id}>
                      <td className="px-3 py-2 tabular-nums">{formatDateShort(tr.transferDate)}</td>
                      <td className="px-3 py-2 font-semibold">{stu?.fullName} ({tr.studentId})</td>
                      <td className="px-3 py-2">{fromSec?.name || tr.fromSectionId}</td>
                      <td className="px-3 py-2 font-semibold text-blue-700 dark:text-blue-300">{toSec?.name || tr.toSectionId}</td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{tr.reason}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Section Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingSection ? `Edit ${editingSection.name}` : `Add Section (${selectedSession.name})`}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveSection} className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block font-semibold">Class *</label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            >
              {sessionClasses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">Section Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Section A"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Room Number *</label>
              <input
                type="text"
                required
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                placeholder="e.g., R-203"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">Max Capacity</label>
              <input
                type="number"
                min={5}
                max={80}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Class Teacher</label>
              <select
                value={classTeacherId}
                onChange={(e) => setClassTeacherId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">Unassigned</option>
                {db.teachers
                  .filter((t) => t.status !== 'Left')
                  .map((t) => (
                    <option key={t.id} value={t.id}>{t.fullName}</option>
                  ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 font-semibold">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2 font-semibold text-white hover:bg-blue-950">
              Save Section
            </button>
          </div>
        </form>
      </Modal>

      {/* Section Student List Modal */}
      <Modal
        open={Boolean(detailSection)}
        onClose={() => setDetailSection(null)}
        title={detailSection ? `${db.classes.find((c) => c.id === detailSection.classId)?.name || ''} — ${detailSection.name}` : ''}
        subtitle="Section-wise Student Roster"
        maxWidth="max-w-2xl"
      >
        {detailSection && (() => {
          const list = db.enrollments.filter((e) => e.sessionId === selectedSessionId && e.sectionId === detailSection.id);
          return list.length === 0 ? (
            <p className="text-xs text-slate-500">No students assigned to this section yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                  <tr>
                    <th className="px-3 py-2 whitespace-nowrap">Roll No</th>
                    <th className="px-3 py-2 whitespace-nowrap">Permanent ID</th>
                    <th className="px-3 py-2">Student Name</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {list.map((e) => {
                    const stu = db.students.find((s) => s.id === e.studentId);
                    return (
                      <tr key={e.id}>
                        <td className="px-3 py-2 font-mono font-semibold whitespace-nowrap">{e.rollNumber}</td>
                        <td className="px-3 py-2 font-mono whitespace-nowrap">{e.studentId}</td>
                        <td className="px-3 py-2 font-semibold">{stu?.fullName}</td>
                        <td className="px-3 py-2"><StatusLabel status={e.status} /></td>
                        <td className="px-3 py-2 text-right">
                          {!isSelectedSessionReadOnly && stu?.status !== 'Left' && (
                            <button
                              type="button"
                              onClick={() => {
                                setDetailSection(null);
                                openTransfer(e.studentId);
                              }}
                              className="text-blue-700 hover:underline dark:text-blue-400"
                            >
                              Transfer
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        })()}
      </Modal>

      {/* Transfer Student Section Modal */}
      <Modal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title="Transfer Student Between Sections"
        subtitle="Preserves previous section history automatically."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleTransferSubmit} className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block font-semibold">Select Student ({selectedSession.name}) *</label>
            <select
              value={transferStudentId}
              onChange={(e) => setTransferStudentId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            >
              {sessionEnrollments.map((enr) => {
                const stu = db.students.find((s) => s.id === enr.studentId);
                const cls = db.classes.find((c) => c.id === enr.classId);
                const sec = db.sections.find((s) => s.id === enr.sectionId);
                return (
                  <option key={enr.id} value={enr.studentId}>
                    {stu?.fullName} ({enr.studentId}) — Currently {cls?.name} {sec?.name} (Roll {enr.rollNumber})
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">Destination Section *</label>
            <select
              value={transferToSectionId}
              onChange={(e) => setTransferToSectionId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            >
              {db.sections
                .filter((s) => s.sessionId === selectedSessionId)
                .map((s) => {
                  const cls = db.classes.find((c) => c.id === s.classId);
                  return (
                    <option key={s.id} value={s.id}>
                      {cls?.name} — {s.name} ({s.roomNumber})
                    </option>
                  );
                })}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">New Roll Number (optional)</label>
            <input
              type="text"
              value={transferNewRoll}
              onChange={(e) => setTransferNewRoll(e.target.value)}
              placeholder="Leave blank to retain current roll number if available"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Transfer Reason *</label>
            <input
              type="text"
              required
              value={transferReason}
              onChange={(e) => setTransferReason(e.target.value)}
              placeholder="e.g., Elective group alignment or parent request"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" onClick={() => setTransferOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 font-semibold">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2 font-semibold text-white hover:bg-blue-950">
              Confirm Transfer
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Student to Section in Selected Session Modal */}
      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title={`Assign Student to Section (${selectedSession.name})`}
        subtitle="Enroll an existing student into a class section for this academic session."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAssignStudentSubmit} className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block font-semibold">Select Student *</label>
            <select
              value={assignStudentId}
              onChange={(e) => setAssignStudentId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            >
              {unenrolledStudents.map((stu) => (
                <option key={stu.id} value={stu.id}>
                  {stu.fullName} ({stu.id})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">Target Class &amp; Section *</label>
            <select
              value={assignTargetSectionId}
              onChange={(e) => setAssignTargetSectionId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            >
              {db.sections
                .filter((s) => s.sessionId === selectedSessionId)
                .map((s) => {
                  const cls = db.classes.find((c) => c.id === s.classId);
                  return (
                    <option key={s.id} value={s.id}>
                      {cls?.name} — {s.name} ({s.roomNumber})
                    </option>
                  );
                })}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">Roll Number</label>
            <input
              type="text"
              value={assignRollNo}
              onChange={(e) => setAssignRollNo(e.target.value)}
              placeholder="e.g., 10A-04 (optional)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" onClick={() => setAssignOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 font-semibold">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2 font-semibold text-white hover:bg-blue-950">
              Assign Student
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
