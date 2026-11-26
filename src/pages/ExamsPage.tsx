import React, { useEffect, useMemo, useState } from 'react';
import { Award, Edit3, Plus, Printer, Save, Search, Trash2 } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useToast } from '../context/ToastContext';
import { Exam, ExamSubjectConfig } from '../types/school';
import { calculateGrade, formatDateShort } from '../utils/exportPrint';
import { ConfirmDialog, EmptyState, Modal, PrintPreviewModal, StatusLabel } from '../components/ui/CommonUI';

export const ExamsPage: React.FC = () => {
  const {
    db,
    selectedSession,
    selectedSessionId,
    setSelectedSessionId,
    isSelectedSessionReadOnly,
    addExam,
    updateExam,
    deleteExam,
    saveExamMarks,
  } = useSchool();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'exams' | 'marks' | 'results'>('exams');
  const [search, setSearch] = useState('');
  const [selectedExamId, setSelectedExamId] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');

  useEffect(() => {
    setSelectedExamId('');
    setClassFilter('all');
    setSectionFilter('all');
    setSubjectFilter('all');
  }, [selectedSessionId]);

  // Exam Form Modal
  const [examModalOpen, setExamModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [deletingExam, setDeletingExam] = useState<Exam | null>(null);
  const [examName, setExamName] = useState('');
  const [examTerm, setExamTerm] = useState<Exam['term']>('Mid Term');
  const [examStart, setExamStart] = useState('2025-12-10');
  const [examEnd, setExamEnd] = useState('2025-12-20');
  const [examStatus, setExamStatus] = useState<Exam['status']>('Scheduled');
  const [examClassIds, setExamClassIds] = useState<string[]>([]);
  const [examSubjects, setExamSubjects] = useState<ExamSubjectConfig[]>([]);

  // Marks Entry Draft
  const [markDrafts, setMarkDrafts] = useState<Record<string, number>>({});

  // Result Card Print Modal
  const [resultCardStudentId, setResultCardStudentId] = useState<string | null>(null);

  const sessionClasses = useMemo(
    () => db.classes.filter((c) => c.sessionId === selectedSessionId).sort((a, b) => a.numericLevel - b.numericLevel),
    [db.classes, selectedSessionId]
  );
  const sessionSections = useMemo(
    () => db.sections.filter((s) => s.sessionId === selectedSessionId),
    [db.sections, selectedSessionId]
  );

  const sessionExams = useMemo(
    () => db.exams.filter((e) => e.sessionId === selectedSessionId),
    [db.exams, selectedSessionId]
  );

  const activeExam = useMemo(
    () => sessionExams.find((e) => e.id === selectedExamId) || sessionExams[0] || null,
    [sessionExams, selectedExamId]
  );

  const openAddExam = () => {
    setEditingExam(null);
    setExamName('');
    setExamTerm('Mid Term');
    setExamStart('2025-12-10');
    setExamEnd('2025-12-20');
    setExamStatus('Scheduled');
    setExamClassIds(sessionClasses.map((c) => c.id));
    setExamSubjects([
      { subjectId: db.subjects[0]?.id || '', maxMarks: 100, passMarks: 40, examDate: '2025-12-10' },
    ]);
    setExamModalOpen(true);
  };

  const openEditExam = (ex: Exam) => {
    setEditingExam(ex);
    setExamName(ex.name);
    setExamTerm(ex.term);
    setExamStart(ex.startDate);
    setExamEnd(ex.endDate);
    setExamStatus(ex.status);
    setExamClassIds(ex.classIds);
    setExamSubjects(ex.subjects);
    setExamModalOpen(true);
  };

  const handleSaveExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examName.trim() || examClassIds.length === 0 || examSubjects.length === 0) {
      showToast('error', 'Validation Error', 'Exam name, at least one class, and one subject are required.');
      return;
    }
    if (editingExam) {
      const res = updateExam({
        ...editingExam,
        name: examName.trim(),
        term: examTerm,
        startDate: examStart,
        endDate: examEnd,
        status: examStatus,
        classIds: examClassIds,
        subjects: examSubjects,
      });
      showToast(res.ok ? 'success' : 'error', 'Exams', res.message);
      if (res.ok) setExamModalOpen(false);
    } else {
      const res = addExam({
        sessionId: selectedSessionId,
        name: examName.trim(),
        term: examTerm,
        startDate: examStart,
        endDate: examEnd,
        status: examStatus,
        classIds: examClassIds,
        subjects: examSubjects,
      });
      showToast(res.ok ? 'success' : 'error', 'Exams', res.message);
      if (res.ok) setExamModalOpen(false);
    }
  };

  // Students eligible for marks entry / results in activeExam
  const examEnrollments = useMemo(() => {
    if (!activeExam) return [];
    return db.enrollments
      .filter((e) => e.sessionId === selectedSessionId && activeExam.classIds.includes(e.classId))
      .filter((e) => classFilter === 'all' || e.classId === classFilter)
      .filter((e) => sectionFilter === 'all' || e.sectionId === sectionFilter)
      .map((enr) => {
        const stu = db.students.find((s) => s.id === enr.studentId);
        const cls = db.classes.find((c) => c.id === enr.classId);
        const sec = db.sections.find((s) => s.id === enr.sectionId);
        return { enr, stu, cls, sec };
      })
      .filter(({ stu, enr }) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (stu?.fullName || '').toLowerCase().includes(q) || enr.studentId.toLowerCase().includes(q);
      });
  }, [activeExam, db.enrollments, db.students, db.classes, db.sections, selectedSessionId, classFilter, sectionFilter, search]);

  const activeSubjectId =
    subjectFilter !== 'all'
      ? subjectFilter
      : activeExam?.subjects[0]?.subjectId || db.subjects[0]?.id || '';

  const activeSubjectCfg = activeExam?.subjects.find((s) => s.subjectId === activeSubjectId);

  const handleSaveMarksBatch = () => {
    if (!activeExam || !activeSubjectId) return;
    const maxM = activeSubjectCfg?.maxMarks || 100;
    const records = examEnrollments.map(({ enr }) => {
      const key = `${enr.studentId}_${activeSubjectId}`;
      const existing = db.examMarks.find(
        (m) => m.examId === activeExam.id && m.studentId === enr.studentId && m.subjectId === activeSubjectId
      );
      const val = markDrafts[key] !== undefined ? markDrafts[key] : existing?.obtainedMarks ?? 0;
      return {
        sessionId: selectedSessionId,
        examId: activeExam.id,
        studentId: enr.studentId,
        classId: enr.classId,
        sectionId: enr.sectionId,
        subjectId: activeSubjectId,
        obtainedMarks: Math.min(maxM, Math.max(0, Number(val))),
        maxMarks: maxM,
      };
    });
    const res = saveExamMarks(records);
    showToast(res.ok ? 'success' : 'error', 'Marks Saved', res.message);
  };

  // Aggregated Student Results for activeExam
  const studentResults = useMemo(() => {
    if (!activeExam) return [];
    return examEnrollments.map(({ enr, stu, cls, sec }) => {
      const marks = db.examMarks.filter((m) => m.examId === activeExam.id && m.studentId === enr.studentId);
      const totalMax = marks.reduce((s, m) => s + m.maxMarks, 0);
      const totalObtained = marks.reduce((s, m) => s + m.obtainedMarks, 0);
      const percentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
      const { grade, passed } = calculateGrade(percentage, db.settings.examSettings);
      const hasFailedSubject = marks.some((m) => {
        const cfg = activeExam.subjects.find((s) => s.subjectId === m.subjectId);
        return m.obtainedMarks < (cfg?.passMarks || 40);
      });
      return {
        enr,
        stu,
        cls,
        sec,
        marks,
        totalMax,
        totalObtained,
        percentage,
        grade: hasFailedSubject ? 'F' : grade,
        passed: marks.length > 0 && passed && !hasFailedSubject,
      };
    });
  }, [activeExam, examEnrollments, db.examMarks, db.settings.examSettings]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Exams & Results Management</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Session-linked examinations, mark sheets, automatic grading, and printable result cards · {selectedSession.name}
          </p>
        </div>
        <button
          type="button"
          disabled={isSelectedSessionReadOnly}
          onClick={openAddExam}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-40"
        >
          <Plus className="h-4 w-4" /> Create Exam
        </button>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
          {([
            { id: 'exams', label: 'Examinations' },
            { id: 'marks', label: 'Enter Marks' },
            { id: 'results', label: 'Results & Report Cards' },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === t.id ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-700 dark:text-white' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedSessionId}
            onChange={(e) => setSelectedSessionId(e.target.value)}
            aria-label="Filter examinations by academic session"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium sm:w-auto dark:border-slate-700 dark:bg-slate-800"
          >
            {db.sessions.map((s) => (
              <option key={s.id} value={s.id}>
                Session {s.name} ({s.status})
              </option>
            ))}
          </select>

          {tab !== 'exams' && sessionExams.length > 0 && (
            <select
              value={activeExam?.id || ''}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold sm:w-auto dark:border-slate-700 dark:bg-slate-800"
            >
              {sessionExams.map((ex) => (
                <option key={ex.id} value={ex.id}>{ex.name} ({ex.status})</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {tab === 'exams' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {sessionExams.length === 0 ? (
            <div className="md:col-span-2">
              <EmptyState icon={<Award className="h-6 w-6" />} title="No exams in this session" description="Create an examination schedule for this academic session." />
            </div>
          ) : (
            sessionExams.map((ex) => (
              <div key={ex.id} className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold text-blue-900 dark:text-blue-400">{ex.term} · {selectedSession.name}</p>
                    <h3 className="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-100">{ex.name}</h3>
                    <p className="mt-1 text-xs tabular-nums text-slate-500">
                      {formatDateShort(ex.startDate)} — {formatDateShort(ex.endDate)}
                    </p>
                  </div>
                  <StatusLabel status={ex.status} />
                </div>

                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                  <p>
                    <strong>Classes:</strong>{' '}
                    {ex.classIds.map((cid) => db.classes.find((c) => c.id === cid)?.name || cid).join(', ')}
                  </p>
                  <p>
                    <strong>Subjects ({ex.subjects.length}):</strong>{' '}
                    {ex.subjects.map((s) => db.subjects.find((sb) => sb.id === s.subjectId)?.code || s.subjectId).join(', ')}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedExamId(ex.id);
                      setTab('results');
                    }}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    View Results
                  </button>
                  {!isSelectedSessionReadOnly && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditExam(ex)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingExam(ex)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'marks' && activeExam && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-800/40">
            <select value={classFilter} onChange={(e) => { setClassFilter(e.target.value); setSectionFilter('all'); }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
              <option value="all">All Exam Classes</option>
              {sessionClasses.filter((c) => activeExam.classIds.includes(c.id)).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
              <option value="all">All Sections</option>
              {sessionSections.filter((s) => classFilter === 'all' || s.classId === classFilter).map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select value={activeSubjectId} onChange={(e) => setSubjectFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900">
              {activeExam.subjects.map((s) => {
                const sub = db.subjects.find((sb) => sb.id === s.subjectId);
                return <option key={s.subjectId} value={s.subjectId}>{sub?.name} (Max {s.maxMarks})</option>;
              })}
            </select>
            <button
              type="button"
              disabled={isSelectedSessionReadOnly || examEnrollments.length === 0}
              onClick={handleSaveMarksBatch}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-40"
            >
              <Save className="h-3.5 w-3.5" /> Save Marks
            </button>
          </div>

          {/* Mobile Cards */}
            <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
              {examEnrollments.map(({ enr, stu, cls, sec }) => {
                const key = `${enr.studentId}_${activeSubjectId}`;
                const existing = db.examMarks.find(
                  (m) => m.examId === activeExam.id && m.studentId === enr.studentId && m.subjectId === activeSubjectId
                );
                const val = markDrafts[key] !== undefined ? markDrafts[key] : existing?.obtainedMarks ?? 0;
                const maxM = activeSubjectCfg?.maxMarks || 100;
                return (
                  <div key={enr.id} className="flex items-center justify-between gap-3 p-4 text-xs">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-300">{enr.studentId}</p>
                      <p className="truncate font-semibold text-slate-900 dark:text-slate-100">{stu?.fullName}</p>
                      <p className="text-[11px] text-slate-500">{cls?.name} · {sec?.name} · Max {maxM}</p>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={maxM}
                      disabled={isSelectedSessionReadOnly}
                      value={val}
                      onChange={(e) => setMarkDrafts((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
                      aria-label={`Marks for ${stu?.fullName || enr.studentId}`}
                      className="min-h-[40px] w-24 shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-right font-mono text-sm font-semibold tabular-nums disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                );
              })}
            </div>

            {/* Desktop / Tablet Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Student ID</th>
                    <th className="px-4 py-3 font-semibold">Student Name</th>
                    <th className="px-4 py-3 font-semibold">Class & Section</th>
                    <th className="px-4 py-3 text-right font-semibold">Max Marks</th>
                    <th className="px-4 py-3 text-right font-semibold">Obtained Marks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {examEnrollments.map(({ enr, stu, cls, sec }) => {
                    const key = `${enr.studentId}_${activeSubjectId}`;
                    const existing = db.examMarks.find(
                      (m) => m.examId === activeExam.id && m.studentId === enr.studentId && m.subjectId === activeSubjectId
                    );
                    const val = markDrafts[key] !== undefined ? markDrafts[key] : existing?.obtainedMarks ?? 0;
                    const maxM = activeSubjectCfg?.maxMarks || 100;
                    return (
                      <tr key={enr.id}>
                        <td className="px-4 py-3 font-mono">{enr.studentId}</td>
                        <td className="px-4 py-3 font-semibold">{stu?.fullName}</td>
                        <td className="px-4 py-3">{cls?.name} · {sec?.name}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{maxM}</td>
                        <td className="px-4 py-3 text-right">
                          <input
                            type="number"
                            min={0}
                            max={maxM}
                            disabled={isSelectedSessionReadOnly}
                            value={val}
                            onChange={(e) => setMarkDrafts((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
                            className="w-24 rounded-md border border-slate-300 px-2.5 py-1 text-right font-mono tabular-nums disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
      )}

      {tab === 'results' && activeExam && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search student name or ID..." className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900" />
            </div>
            <select value={classFilter} onChange={(e) => { setClassFilter(e.target.value); setSectionFilter('all'); }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
              <option value="all">All Classes</option>
              {sessionClasses.filter((c) => activeExam.classIds.includes(c.id)).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
              <option value="all">All Sections</option>
              {sessionSections.filter((s) => classFilter === 'all' || s.classId === classFilter).map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          {/* Mobile Cards */}
            <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
              {studentResults.map((res) => (
                <div key={res.enr.id} className="space-y-3 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{res.stu?.fullName}</p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {res.enr.studentId} · {res.cls?.name} · {res.sec?.name}
                      </p>
                    </div>
                    {res.marks.length > 0 ? (
                      <StatusLabel status={res.passed ? 'Passed' : 'Failed'} />
                    ) : (
                      <span className="text-[11px] text-slate-400">Pending</span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center dark:bg-slate-800/50">
                    <div>
                      <p className="text-[10px] text-slate-500">Marks</p>
                      <p className="font-mono font-semibold tabular-nums">
                        {res.marks.length > 0 ? `${res.totalObtained}/${res.totalMax}` : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Percentage</p>
                      <p className="font-mono font-bold tabular-nums">
                        {res.marks.length > 0 ? `${res.percentage}%` : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Grade</p>
                      <p className="font-bold">{res.marks.length > 0 ? res.grade : '—'}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={res.marks.length === 0}
                    onClick={() => setResultCardStudentId(res.enr.studentId)}
                    className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-40 dark:border-slate-700 dark:text-blue-400"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print Result Card
                  </button>
                </div>
              ))}
            </div>

            {/* Desktop / Tablet Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Student</th>
                    <th className="px-4 py-3 font-semibold">Class & Section</th>
                    <th className="px-4 py-3 text-right font-semibold">Obtained / Total</th>
                    <th className="px-4 py-3 text-right font-semibold">Percentage</th>
                    <th className="px-4 py-3 font-semibold">Grade</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Result Card</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {studentResults.map((res) => (
                    <tr key={res.enr.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <p className="font-semibold">{res.stu?.fullName}</p>
                        <p className="font-mono text-[11px] text-slate-500">{res.enr.studentId}</p>
                      </td>
                      <td className="px-4 py-3">{res.cls?.name} · {res.sec?.name}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {res.marks.length > 0 ? `${res.totalObtained} / ${res.totalMax}` : 'No marks'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                        {res.marks.length > 0 ? `${res.percentage}%` : '—'}
                      </td>
                      <td className="px-4 py-3 font-bold">{res.marks.length > 0 ? res.grade : '—'}</td>
                      <td className="px-4 py-3">
                        {res.marks.length > 0 ? (
                          <StatusLabel status={res.passed ? 'Passed' : 'Failed'} />
                        ) : (
                          <span className="text-slate-400">Pending</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={res.marks.length === 0}
                          onClick={() => setResultCardStudentId(res.enr.studentId)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-40 dark:border-slate-700 dark:text-blue-400"
                        >
                          <Printer className="h-3.5 w-3.5" /> Result Card
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
      )}

      {/* Create / Edit Exam Modal */}
      <Modal
        open={examModalOpen}
        onClose={() => setExamModalOpen(false)}
        title={editingExam ? `Edit Exam — ${editingExam.name}` : `Create Exam (${selectedSession.name})`}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveExam} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold">Exam Title *</label>
              <input type="text" required value={examName} onChange={(e) => setExamName(e.target.value)} placeholder="e.g., First Term Assessment 2025" className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Term</label>
              <select value={examTerm} onChange={(e) => setExamTerm(e.target.value as Exam['term'])} className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                <option value="First Term">First Term</option>
                <option value="Mid Term">Mid Term</option>
                <option value="Final Term">Final Term</option>
                <option value="Monthly Test">Monthly Test</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Status</label>
              <select value={examStatus} onChange={(e) => setExamStatus(e.target.value as Exam['status'])} className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                <option value="Scheduled">Scheduled</option>
                <option value="Ongoing">Ongoing</option>
                <option value="Completed">Completed</option>
                <option value="Published">Published</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Start Date</label>
              <input type="date" value={examStart} onChange={(e) => setExamStart(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">End Date</label>
              <input type="date" value={examEnd} onChange={(e) => setExamEnd(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block font-semibold">Included Classes</label>
            <div className="flex flex-wrap gap-2">
              {sessionClasses.map((c) => (
                <label key={c.id} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 dark:border-slate-700">
                  <input
                    type="checkbox"
                    checked={examClassIds.includes(c.id)}
                    onChange={() =>
                      setExamClassIds((prev) => (prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]))
                    }
                  />
                  <span>{c.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="font-semibold">Exam Subjects</label>
              <button
                type="button"
                onClick={() =>
                  setExamSubjects((prev) => [
                    ...prev,
                    { subjectId: db.subjects[0]?.id || '', maxMarks: 100, passMarks: 40, examDate: examStart },
                  ])
                }
                className="text-blue-700 font-semibold hover:underline dark:text-blue-400"
              >
                + Add Subject Row
              </button>
            </div>
            <div className="space-y-2.5">
              {examSubjects.map((subCfg, idx) => (
                <div key={idx} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 p-2.5 sm:grid-cols-12 sm:border-0 sm:p-0 dark:border-slate-800">
                  <select
                    value={subCfg.subjectId}
                    onChange={(e) => {
                      const next = [...examSubjects];
                      next[idx] = { ...next[idx], subjectId: e.target.value };
                      setExamSubjects(next);
                    }}
                    className="sm:col-span-5 rounded-md border border-slate-300 px-2 py-2 sm:py-1.5 dark:border-slate-700 dark:bg-slate-800"
                  >
                    {db.subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2 sm:col-span-4">
                    <input
                      type="number"
                      value={subCfg.maxMarks}
                      onChange={(e) => {
                        const next = [...examSubjects];
                        next[idx] = { ...next[idx], maxMarks: Number(e.target.value) };
                        setExamSubjects(next);
                      }}
                      placeholder="Max"
                      aria-label="Max Marks"
                      className="rounded-md border border-slate-300 px-2 py-2 font-mono sm:py-1.5 dark:border-slate-700 dark:bg-slate-800"
                    />
                    <input
                      type="number"
                      value={subCfg.passMarks}
                      onChange={(e) => {
                        const next = [...examSubjects];
                        next[idx] = { ...next[idx], passMarks: Number(e.target.value) };
                        setExamSubjects(next);
                      }}
                      placeholder="Pass"
                      aria-label="Pass Marks"
                      className="rounded-md border border-slate-300 px-2 py-2 font-mono sm:py-1.5 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 sm:col-span-3">
                    <input
                      type="date"
                      value={subCfg.examDate}
                      onChange={(e) => {
                        const next = [...examSubjects];
                        next[idx] = { ...next[idx], examDate: e.target.value };
                        setExamSubjects(next);
                      }}
                      className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-2 sm:py-1.5 dark:border-slate-700 dark:bg-slate-800"
                    />
                    {examSubjects.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setExamSubjects((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded-md p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400"
                        aria-label="Remove subject row"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" onClick={() => setExamModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 font-semibold">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2 font-semibold text-white hover:bg-blue-950">Save Exam</button>
          </div>
        </form>
      </Modal>

      {/* Printable Result Card */}
      <PrintPreviewModal
        open={Boolean(resultCardStudentId)}
        onClose={() => setResultCardStudentId(null)}
        title={`Official Student Result Card — ${activeExam?.name || ''}`}
      >
        {resultCardStudentId && activeExam && (() => {
          const row = studentResults.find((r) => r.enr.studentId === resultCardStudentId);
          if (!row) return null;
          return (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-2.5 rounded border border-slate-300 p-4 sm:grid-cols-2">
                <div><strong>Student Name:</strong> {row.stu?.fullName}</div>
                <div><strong>Permanent ID:</strong> <span className="font-mono">{row.enr.studentId}</span></div>
                <div><strong>Class & Section:</strong> {row.cls?.name} · {row.sec?.name}</div>
                <div><strong>Roll Number:</strong> <span className="font-mono">{row.enr.rollNumber}</span></div>
                <div><strong>Academic Session:</strong> {selectedSession.name}</div>
                <div><strong>Examination:</strong> {activeExam.name}</div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] border-collapse border border-slate-300">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-300 p-2 text-left">Subject</th>
                      <th className="border border-slate-300 p-2 text-right">Max Marks</th>
                      <th className="border border-slate-300 p-2 text-right">Pass Marks</th>
                      <th className="border border-slate-300 p-2 text-right">Obtained</th>
                      <th className="border border-slate-300 p-2 text-center">Grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {row.marks.map((m) => {
                      const sub = db.subjects.find((s) => s.id === m.subjectId);
                      const cfg = activeExam.subjects.find((s) => s.subjectId === m.subjectId);
                      const pct = m.maxMarks > 0 ? Math.round((m.obtainedMarks / m.maxMarks) * 100) : 0;
                      const { grade } = calculateGrade(pct, db.settings.examSettings);
                      return (
                        <tr key={m.id}>
                          <td className="border border-slate-300 p-2 font-medium">{sub?.name} ({sub?.code})</td>
                          <td className="border border-slate-300 p-2 text-right font-mono">{m.maxMarks}</td>
                          <td className="border border-slate-300 p-2 text-right font-mono">{cfg?.passMarks || 40}</td>
                          <td className="border border-slate-300 p-2 text-right font-mono font-bold">{m.obtainedMarks}</td>
                          <td className="border border-slate-300 p-2 text-center font-bold">{grade}</td>
                        </tr>
                      );
                    })}
                    <tr className="bg-slate-100 font-bold">
                      <td className="border border-slate-300 p-2">Grand Total</td>
                      <td className="border border-slate-300 p-2 text-right font-mono">{row.totalMax}</td>
                      <td className="border border-slate-300 p-2 text-right">—</td>
                      <td className="border border-slate-300 p-2 text-right font-mono">{row.totalObtained}</td>
                      <td className="border border-slate-300 p-2 text-center">{row.grade} ({row.percentage}%)</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
                <p className="font-bold">Final Result Status: {row.passed ? 'PASSED' : 'FAILED'}</p>
                <p className="border-t border-slate-400 pt-1 text-[11px]">Principal Signature — Master School System</p>
              </div>
            </div>
          );
        })()}
      </PrintPreviewModal>

      <ConfirmDialog
        open={Boolean(deletingExam)}
        onClose={() => setDeletingExam(null)}
        onConfirm={() => {
          if (!deletingExam) return;
          const res = deleteExam(deletingExam.id);
          showToast(res.ok ? 'success' : 'error', 'Exams', res.message);
        }}
        title={`Delete Exam "${deletingExam?.name || ''}"?`}
        message="This will remove the exam schedule and associated marks for this session."
        confirmLabel="Delete Exam"
        danger
      />
    </div>
  );
};
