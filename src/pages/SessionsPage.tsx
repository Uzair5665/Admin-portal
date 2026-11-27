import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Edit3, Eye, Plus, PowerOff, Search, Trash2 } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useToast } from '../context/ToastContext';
import { AcademicSession, SessionStatus } from '../types/school';
import { formatDateShort } from '../utils/exportPrint';
import { ConfirmDialog, EmptyState, Modal, StatusLabel } from '../components/ui/CommonUI';

export const SessionsPage: React.FC = () => {
  const {
    db,
    sessionsPageFilter,
    setSelectedSessionId,
    addSession,
    updateSession,
    deleteSession,
    setActiveSession,
    deactivateSession,
  } = useSchool();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | SessionStatus>('All');

  const [formOpen, setFormOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<AcademicSession | null>(null);
  const [detailSession, setDetailSession] = useState<AcademicSession | null>(null);
  const [confirmActivate, setConfirmActivate] = useState<AcademicSession | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState<AcademicSession | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AcademicSession | null>(null);

  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState<SessionStatus>('Inactive');
  const [description, setDescription] = useState('');

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.sessions.filter((ses) => {
      if (sessionsPageFilter !== 'ALL' && ses.id !== sessionsPageFilter) return false;
      if (statusFilter !== 'All' && ses.status !== statusFilter) return false;
      if (!q) return true;
      return (
        ses.name.toLowerCase().includes(q) ||
        (ses.description || '').toLowerCase().includes(q)
      );
    });
  }, [db.sessions, sessionsPageFilter, search, statusFilter]);

  const openAdd = () => {
    setEditingSession(null);
    setName('');
    setStartDate('2026-04-01');
    setEndDate('2027-03-31');
    setStatus('Inactive');
    setDescription('');
    setFormOpen(true);
  };

  const openEdit = (ses: AcademicSession) => {
    setEditingSession(ses);
    setName(ses.name);
    setStartDate(ses.startDate);
    setEndDate(ses.endDate);
    setStatus(ses.status);
    setDescription(ses.description || '');
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || !startDate || !endDate) {
      showToast('error', 'Validation Error', 'Session name, start date, and end date are required.');
      return;
    }
    if (endDate <= startDate) {
      showToast('error', 'Invalid Date Range', 'End date must be later than start date.');
      return;
    }
    const duplicate = db.sessions.some(
      (s) => s.id !== editingSession?.id && s.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicate) {
      showToast('error', 'Duplicate Session Name', `An academic session named "${trimmedName}" already exists.`);
      return;
    }

    if (editingSession) {
      const res = updateSession({
        ...editingSession,
        name: trimmedName,
        startDate,
        endDate,
        status,
        description: description.trim(),
      });
      showToast(res.ok ? 'success' : 'error', 'Sessions', res.message);
      if (res.ok) setFormOpen(false);
    } else {
      const res = addSession({
        name: trimmedName,
        startDate,
        endDate,
        status,
        description: description.trim(),
      });
      showToast(res.ok ? 'success' : 'error', 'Sessions', res.message);
      if (res.ok) setFormOpen(false);
    }
  };

  const getSessionMetrics = (sessionId: string) => ({
    students: db.enrollments.filter((e) => {
      if (e.sessionId !== sessionId) return false;
      return db.students.find((st) => st.id === e.studentId)?.status !== 'Left';
    }).length,
    classes: db.classes.filter((c) => c.sessionId === sessionId).length,
    sections: db.sections.filter((s) => s.sessionId === sessionId).length,
    assignments: db.teacherAssignments.filter((a) => a.sessionId === sessionId).length,
    salaries: db.teacherSalaries.filter((s) => s.sessionId === sessionId).length,
    attendance: db.studentAttendance.filter((a) => a.sessionId === sessionId).length,
    challans: db.feeChallans.filter((c) => c.sessionId === sessionId).length,
    exams: db.exams.filter((e) => e.sessionId === sessionId).length,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Academic Sessions Management</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Only one session can be Active at a time · Historical records remain preserved across all sessions
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950"
        >
          <Plus className="h-4 w-4" /> Add New Session
        </button>
      </div>

      {/* Sessions Workspace */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {/* Search & Status Filter Bar */}
        <div className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search sessions by name or description..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | SessionStatus)}
            aria-label="Filter by session status"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="All">All Statuses ({db.sessions.length})</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Calendar className="h-6 w-6" />}
              title="No sessions found"
              description="Adjust your session, search, or status filter, or add a new academic session."
              action={
                <button
                  type="button"
                  onClick={openAdd}
                  className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950"
                >
                  Add New Session
                </button>
              }
            />
          </div>
        ) : (
          <>
            {/* Mobile Session Cards */}
            <div className="divide-y divide-slate-200 md:hidden dark:divide-slate-800">
              {filteredSessions.map((ses) => {
                const m = getSessionMetrics(ses.id);
                return (
                  <div key={ses.id} className="space-y-3 p-4 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-blue-900 dark:text-blue-400" />
                          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{ses.name}</h3>
                        </div>
                        <p className="mt-0.5 tabular-nums text-slate-500 dark:text-slate-400">
                          {formatDateShort(ses.startDate)} — {formatDateShort(ses.endDate)}
                        </p>
                      </div>
                      <StatusLabel status={ses.status} />
                    </div>
                    {ses.description && <p className="text-slate-600 dark:text-slate-400">{ses.description}</p>}
                    <div className="grid grid-cols-4 gap-2 rounded-lg bg-slate-50 p-2.5 text-center dark:bg-slate-800/50">
                      <div><p className="text-[10px] text-slate-500">Students</p><p className="font-bold tabular-nums">{m.students}</p></div>
                      <div><p className="text-[10px] text-slate-500">Classes</p><p className="font-bold tabular-nums">{m.classes}</p></div>
                      <div><p className="text-[10px] text-slate-500">Challans</p><p className="font-bold tabular-nums">{m.challans}</p></div>
                      <div><p className="text-[10px] text-slate-500">Exams</p><p className="font-bold tabular-nums">{m.exams}</p></div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSessionId(ses.id);
                          showToast('info', 'Viewing Session', `Switched portal view to academic session ${ses.name}.`);
                        }}
                        className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        <Eye className="h-3.5 w-3.5" /> Inspect
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailSession(ses)}
                        className="min-h-[36px] flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        Summary
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(ses)}
                        className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-blue-900 hover:bg-slate-50 dark:border-slate-700 dark:text-blue-400"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(ses)}
                        className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                      {ses.status === 'Active' ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeactivate(ses)}
                          className="inline-flex min-h-[36px] w-full items-center justify-center gap-1 rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <PowerOff className="h-3.5 w-3.5" /> Deactivate Session
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmActivate(ses)}
                          className="inline-flex min-h-[36px] w-full items-center justify-center gap-1 rounded-lg bg-blue-900 px-3 py-1.5 font-semibold text-white hover:bg-blue-950"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Activate Session
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Structured Session Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Session Name</th>
                    <th className="px-4 py-3 font-semibold">Start Date</th>
                    <th className="px-4 py-3 font-semibold">End Date</th>
                    <th className="px-4 py-3 text-right font-semibold">Students</th>
                    <th className="px-4 py-3 text-right font-semibold">Classes</th>
                    <th className="px-4 py-3 text-right font-semibold">Exams</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredSessions.map((ses) => {
                    const m = getSessionMetrics(ses.id);
                    return (
                      <tr
                        key={ses.id}
                        className={
                          ses.status === 'Active'
                            ? 'bg-blue-50/40 hover:bg-blue-50/60 dark:bg-blue-950/10'
                            : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                        }
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 shrink-0 text-blue-900 dark:text-blue-400" />
                            <div>
                              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{ses.name}</p>
                              <p className="max-w-xs truncate text-[11px] text-slate-500 dark:text-slate-400">
                                {ses.description || '—'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {formatDateShort(ses.startDate)}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {formatDateShort(ses.endDate)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums">{m.students}</td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums">{m.classes}</td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums">{m.exams}</td>
                        <td className="px-4 py-3.5">
                          <StatusLabel status={ses.status} />
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSessionId(ses.id);
                                showToast('info', 'Viewing Session', `Switched portal view to academic session ${ses.name}.`);
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                            >
                              <Eye className="h-3.5 w-3.5" /> Inspect
                            </button>
                            <button
                              type="button"
                              onClick={() => setDetailSession(ses)}
                              className="rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                            >
                              Summary
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(ses)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-blue-900 hover:bg-slate-100 dark:border-slate-700 dark:text-blue-400"
                            >
                              <Edit3 className="h-3.5 w-3.5" /> Edit
                            </button>
                            {ses.status === 'Active' ? (
                              <button
                                type="button"
                                onClick={() => setConfirmDeactivate(ses)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                              >
                                <PowerOff className="h-3.5 w-3.5" /> Deactivate
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmActivate(ses)}
                                className="inline-flex items-center gap-1 rounded-md bg-blue-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-950"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Activate
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(ses)}
                              className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
                              aria-label={`Delete session ${ses.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Session Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingSession ? `Edit Session ${editingSession.name}` : 'Add New Session'}
        subtitle="Only one session can remain Active at any time."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">Session Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., 2026-2027"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Session Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as SessionStatus)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Start Date *</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">End Date *</label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold">Description (Optional)</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional academic year notes or schedule details"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 font-semibold">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2 font-semibold text-white hover:bg-blue-950">
              {editingSession ? 'Update Session' : 'Save Session'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Session Details Modal */}
      <Modal
        open={Boolean(detailSession)}
        onClose={() => setDetailSession(null)}
        title={detailSession ? `Session ${detailSession.name} — Record Summary` : ''}
        subtitle="Session-linked records overview"
      >
        {detailSession && (() => {
          const m = getSessionMetrics(detailSession.id);
          return (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                <div>
                  <p className="font-semibold">{formatDateShort(detailSession.startDate)} — {formatDateShort(detailSession.endDate)}</p>
                  <p className="text-slate-500">{detailSession.description || 'No description provided.'}</p>
                </div>
                <StatusLabel status={detailSession.status} />
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ['Enrolled Students', m.students],
                  ['Classes', m.classes],
                  ['Sections', m.sections],
                  ['Teacher Assignments', m.assignments],
                  ['Salary Records', m.salaries],
                  ['Attendance Logs', m.attendance],
                  ['Fee Challans', m.challans],
                  ['Examinations', m.exams],
                ].map(([label, val]) => (
                  <div key={String(label)} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <p className="text-[11px] text-slate-500">{label}</p>
                    <p className="mt-1 text-base font-bold tabular-nums">{val}</p>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmActivate)}
        onClose={() => setConfirmActivate(null)}
        onConfirm={() => {
          if (!confirmActivate) return;
          const res = setActiveSession(confirmActivate.id);
          showToast(res.ok ? 'success' : 'error', 'Active Session Updated', res.message);
        }}
        title={`Activate Session ${confirmActivate?.name || ''}?`}
        message="Only one academic session can be Active at a time. Activating this session will automatically deactivate any currently active session while preserving all historical records."
        confirmLabel="Activate Session"
      />

      <ConfirmDialog
        open={Boolean(confirmDeactivate)}
        onClose={() => setConfirmDeactivate(null)}
        onConfirm={() => {
          if (!confirmDeactivate) return;
          const res = deactivateSession(confirmDeactivate.id);
          showToast(res.ok ? 'success' : 'error', 'Session Deactivated', res.message);
        }}
        title={`Deactivate Session ${confirmDeactivate?.name || ''}?`}
        message="This session will become Inactive while keeping all student, class, attendance, fee, and examination records intact."
        confirmLabel="Deactivate Session"
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (!confirmDelete) return;
          const res = deleteSession(confirmDelete.id);
          showToast(res.ok ? 'success' : 'error', res.ok ? 'Session Deleted' : 'Cannot Delete Session', res.message);
        }}
        title={`Delete Session ${confirmDelete?.name || ''}?`}
        message="Are you sure you want to delete this academic session? Active sessions and sessions with historical student, attendance, fee, exam, or promotion records cannot be deleted."
        confirmLabel="Delete Session"
        danger
      />
    </div>
  );
};
