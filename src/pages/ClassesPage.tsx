import React, { useMemo, useState } from 'react';
import { Building2, Edit3, Eye, Plus, Search } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useToast } from '../context/ToastContext';
import { SchoolClass } from '../types/school';
import { formatCurrency } from '../utils/exportPrint';
import { EmptyState, Modal, StatusLabel } from '../components/ui/CommonUI';

export const ClassesPage: React.FC = () => {
  const { db, selectedSession, selectedSessionId, setSelectedSessionId, isSelectedSessionReadOnly, addClass, updateClass } = useSchool();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<SchoolClass | null>(null);
  const [detailClass, setDetailClass] = useState<SchoolClass | null>(null);

  const [name, setName] = useState('');
  const [numericLevel, setNumericLevel] = useState(1);
  const [monthlyFee, setMonthlyFee] = useState(6500);
  const [description, setDescription] = useState('');
  const [subjectIds, setSubjectIds] = useState<string[]>([]);

  const classRows = useMemo(() => {
    return db.classes
      .filter((c) => c.sessionId === selectedSessionId)
      .filter((c) => !search.trim() || c.name.toLowerCase().includes(search.trim().toLowerCase()))
      .sort((a, b) => a.numericLevel - b.numericLevel)
      .map((cls) => {
        const sections = db.sections.filter((s) => s.sessionId === selectedSessionId && s.classId === cls.id);
        const enrollments = db.enrollments.filter((e) => {
          if (e.sessionId !== selectedSessionId || e.classId !== cls.id) return false;
          const stu = db.students.find((st) => st.id === e.studentId);
          return stu?.status !== 'Left';
        });
        return { cls, sections, studentCount: enrollments.length, enrollments };
      });
  }, [db.classes, db.sections, db.enrollments, db.students, selectedSessionId, search]);

  const openAdd = () => {
    setEditingClass(null);
    setName('');
    setNumericLevel(classRows.length + 1);
    setMonthlyFee(7000);
    setDescription('');
    setSubjectIds([]);
    setFormOpen(true);
  };

  const openEdit = (cls: SchoolClass) => {
    setEditingClass(cls);
    setName(cls.name);
    setNumericLevel(cls.numericLevel);
    setMonthlyFee(cls.monthlyFee);
    setDescription(cls.description);
    setSubjectIds(cls.subjectIds);
    setFormOpen(true);
  };

  const toggleSubject = (subId: string) => {
    setSubjectIds((prev) => (prev.includes(subId) ? prev.filter((id) => id !== subId) : [...prev, subId]));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('error', 'Validation Error', 'Class name is required.');
      return;
    }
    if (editingClass) {
      const res = updateClass({
        ...editingClass,
        name: name.trim(),
        numericLevel: Number(numericLevel),
        monthlyFee: Number(monthlyFee),
        description: description.trim(),
        subjectIds,
      });
      showToast(res.ok ? 'success' : 'error', res.ok ? 'Class Updated' : 'Error', res.message);
      if (res.ok) setFormOpen(false);
    } else {
      const res = addClass({
        sessionId: selectedSessionId,
        name: name.trim(),
        numericLevel: Number(numericLevel),
        monthlyFee: Number(monthlyFee),
        description: description.trim(),
        subjectIds,
      });
      showToast(res.ok ? 'success' : 'error', res.ok ? 'Class Added' : 'Error', res.message);
      if (res.ok) setFormOpen(false);
    }
  };

  const currency = db.settings.feeSettings.currencySymbol;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Classes Management</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Session-wise grade structures, subject allocations, and student counts · Session {selectedSession.name}
          </p>
        </div>
        <button
          type="button"
          disabled={isSelectedSessionReadOnly}
          onClick={openAdd}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-40"
        >
          <Plus className="h-4 w-4" /> Add Class
        </button>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search classes (e.g., Grade 9)..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-blue-800 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <select
              value={selectedSessionId}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              aria-label="Filter classes by academic session"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-800 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {db.sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  Session {s.name} ({s.status})
                </option>
              ))}
            </select>
          </div>
          <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
            {classRows.length} grade level(s) in {selectedSession.name}
          </span>
        </div>

        {classRows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Building2 className="h-6 w-6" />}
              title="No classes found for this session"
              description="Create a class grade level and assign subjects for this academic session."
            />
          </div>
        ) : (
          <>
            {/* Mobile Class List */}
            <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
              {classRows.map(({ cls, sections, studentCount }) => (
                <div key={cls.id} className="space-y-3 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[11px] font-semibold text-slate-500">Level {cls.numericLevel}</p>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{cls.name}</h3>
                      <p className="mt-0.5 text-[11px] text-slate-500">{cls.description || 'Standard academic curriculum'}</p>
                    </div>
                    <span className="font-mono text-xs font-bold tabular-nums text-blue-900 dark:text-blue-300">
                      {formatCurrency(cls.monthlyFee, currency)}/mo
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                    <span>Students: <strong className="tabular-nums text-slate-900 dark:text-slate-200">{studentCount}</strong></span>
                    <span>Sections: <strong className="tabular-nums text-slate-900 dark:text-slate-200">{sections.length}</strong> ({sections.map((s) => s.name).join(', ') || 'None'})</span>
                    <span>Subjects: <strong className="tabular-nums text-slate-900 dark:text-slate-200">{cls.subjectIds.length}</strong></span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailClass(cls)}
                      className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                    >
                      <Eye className="h-3.5 w-3.5" /> Details
                    </button>
                    <button
                      type="button"
                      disabled={isSelectedSessionReadOnly}
                      onClick={() => openEdit(cls)}
                      className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-blue-400"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Grade Curriculum Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Level</th>
                    <th className="px-4 py-3 font-semibold">Class Name</th>
                    <th className="px-4 py-3 font-semibold">Sections</th>
                    <th className="px-4 py-3 text-right font-semibold">Subjects</th>
                    <th className="px-4 py-3 text-right font-semibold">Students</th>
                    <th className="px-4 py-3 text-right font-semibold">Monthly Tuition</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {classRows.map(({ cls, sections, studentCount }) => (
                    <tr key={cls.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-500">#{cls.numericLevel}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{cls.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{cls.description || 'Standard academic curriculum.'}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        {sections.length > 0 ? sections.map((s) => s.name).join(', ') : <span className="text-slate-400">None</span>}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{cls.subjectIds.length}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{studentCount}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatCurrency(cls.monthlyFee, currency)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailClass(cls)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                          >
                            <Eye className="h-3.5 w-3.5" /> Details
                          </button>
                          <button
                            type="button"
                            disabled={isSelectedSessionReadOnly}
                            onClick={() => openEdit(cls)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-blue-900 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-blue-400"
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

      {/* Add / Edit Class Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingClass ? `Edit ${editingClass.name}` : `Add Class (${selectedSession.name})`}
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-semibold">Class Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Grade 11"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Numeric Order</label>
              <input
                type="number"
                min={1}
                max={12}
                value={numericLevel}
                onChange={(e) => setNumericLevel(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Monthly Tuition ({currency.trim()})</label>
              <input
                type="number"
                min={0}
                value={monthlyFee}
                onChange={(e) => setMonthlyFee(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="mb-2 block font-semibold">Assign Subjects to Class</label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {db.subjects.map((sub) => (
                <label
                  key={sub.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <input
                    type="checkbox"
                    checked={subjectIds.includes(sub.id)}
                    onChange={() => toggleSubject(sub.id)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-900"
                  />
                  <span className="font-medium">{sub.name}</span>
                  <span className="ml-auto font-mono text-[11px] text-slate-500">{sub.code}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 font-semibold">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2 font-semibold text-white hover:bg-blue-950">
              Save Class
            </button>
          </div>
        </form>
      </Modal>

      {/* Class Details Modal */}
      <Modal
        open={Boolean(detailClass)}
        onClose={() => setDetailClass(null)}
        title={detailClass ? `${detailClass.name} — Session ${selectedSession.name}` : ''}
        subtitle="Assigned Subjects, Sections, and Enrolled Students"
        maxWidth="max-w-3xl"
      >
        {detailClass && (() => {
          const sections = db.sections.filter((s) => s.sessionId === selectedSessionId && s.classId === detailClass.id);
          const enrollments = db.enrollments.filter((e) => {
            if (e.sessionId !== selectedSessionId || e.classId !== detailClass.id) return false;
            const stu = db.students.find((st) => st.id === e.studentId);
            return stu?.status !== 'Left';
          });
          const assignedSubjects = db.subjects.filter((sub) => detailClass.subjectIds.includes(sub.id));

          return (
            <div className="space-y-5 text-xs">
              <div>
                <h4 className="mb-2 font-bold text-slate-900 dark:text-slate-100">Assigned Subjects ({assignedSubjects.length})</h4>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {assignedSubjects.map((sub) => (
                    <div key={sub.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800">
                      <span className="font-medium">{sub.name}</span>
                      <span className="font-mono text-slate-500">{sub.code}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="mb-2 font-bold text-slate-900 dark:text-slate-100">Sections ({sections.length})</h4>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {sections.map((sec) => {
                    const count = enrollments.filter((e) => e.sectionId === sec.id).length;
                    const teacher = db.teachers.find((t) => t.id === sec.classTeacherId);
                    return (
                      <div key={sec.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                        <div className="flex items-center justify-between font-semibold">
                          <span>{sec.name} ({sec.roomNumber})</span>
                          <span className="tabular-nums">{count} / {sec.capacity}</span>
                        </div>
                        <p className="mt-1 text-slate-500">Class Teacher: {teacher?.fullName || 'Unassigned'}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h4 className="mb-2 font-bold text-slate-900 dark:text-slate-100">Enrolled Students ({enrollments.length})</h4>
                {enrollments.length === 0 ? (
                  <p className="text-slate-500">No students enrolled in this class for {selectedSession.name}.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                        <tr>
                          <th className="px-3 py-2 whitespace-nowrap">Permanent ID</th>
                          <th className="px-3 py-2">Student Name</th>
                          <th className="px-3 py-2">Section</th>
                          <th className="px-3 py-2 whitespace-nowrap">Roll No</th>
                          <th className="px-3 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {enrollments.map((e) => {
                          const stu = db.students.find((s) => s.id === e.studentId);
                          const sec = sections.find((s) => s.id === e.sectionId);
                          return (
                            <tr key={e.id}>
                              <td className="px-3 py-2 font-mono whitespace-nowrap">{e.studentId}</td>
                              <td className="px-3 py-2 font-semibold">{stu?.fullName}</td>
                              <td className="px-3 py-2 whitespace-nowrap">{sec?.name}</td>
                              <td className="px-3 py-2 font-mono whitespace-nowrap">{e.rollNumber}</td>
                              <td className="px-3 py-2"><StatusLabel status={e.status} /></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
};
