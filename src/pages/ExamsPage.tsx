import React, { useEffect, useMemo, useState } from 'react';
import { Award, Edit3, Eye, Lock, Plus, Printer, Save, Search, SlidersHorizontal, Trash2 } from 'lucide-react';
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
    saveSubjectFullMarks,
    deleteSubjectFullMarks,
  } = useSchool();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'exams' | 'fullMarks' | 'marks' | 'results'>('exams');
  const [search, setSearch] = useState('');
  const [selectedExamId, setSelectedExamId] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');

  // Subject Full Marks Configuration state
  const [fmSessionId, setFmSessionId] = useState(selectedSessionId);
  const [fmClassId, setFmClassId] = useState('');
  const [fmSectionId, setFmSectionId] = useState('');
  const [fmSubjectId, setFmSubjectId] = useState(db.subjects[0]?.id || '');
  const [fmFullMarks, setFmFullMarks] = useState<number>(100);
  const [fmSearch, setFmSearch] = useState('');

  useEffect(() => {
    setSelectedExamId('');
    setClassFilter('all');
    setSectionFilter('all');
    setSubjectFilter('all');
    setFmSessionId(selectedSessionId);
    setFmClassId('');
    setFmSectionId('');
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

  // Full Marks Form dynamic cascades
  const fmClasses = useMemo(
    () => db.classes.filter((c) => c.sessionId === fmSessionId).sort((a, b) => a.numericLevel - b.numericLevel),
    [db.classes, fmSessionId]
  );

  const fmSections = useMemo(
    () => db.sections.filter((s) => s.sessionId === fmSessionId && s.classId === fmClassId),
    [db.sections, fmSessionId, fmClassId]
  );

  // Resolve configured Full Marks for a given (session, class, section, subject)
  const resolveSubjectFullMarks = (
    sessionId: string,
    classId: string,
    sectionId: string,
    subjectId: string,
    exam: Exam | null,
    fallbackMax = 100
  ): number => {
    const configured = (db.subjectFullMarks || []).find(
      (c) =>
        c.sessionId === sessionId &&
        c.classId === classId &&
        c.sectionId === sectionId &&
        c.subjectId === subjectId
    );
    if (configured && configured.fullMarks > 0) return configured.fullMarks;
    const examCfg = exam?.subjects.find((s) => s.subjectId === subjectId);
    if (examCfg && examCfg.maxMarks > 0) return examCfg.maxMarks;
    return fallbackMax > 0 ? fallbackMax : 100;
  };

  // Pre-fill Full Marks input when (session, class, section, subject) changes
  useEffect(() => {
    if (!fmSessionId || !fmClassId || !fmSectionId || !fmSubjectId) return;
    const existing = (db.subjectFullMarks || []).find(
      (c) =>
        c.sessionId === fmSessionId &&
        c.classId === fmClassId &&
        c.sectionId === fmSectionId &&
        c.subjectId === fmSubjectId
    );
    if (existing) {
      setFmFullMarks(existing.fullMarks);
    } else {
      const subDefault = db.subjects.find((s) => s.id === fmSubjectId)?.defaultMaxMarks || 100;
      setFmFullMarks(subDefault);
    }
  }, [db.subjectFullMarks, db.subjects, fmClassId, fmSectionId, fmSessionId, fmSubjectId]);

  const isFmSessionLocked = useMemo(() => {
    const ses = db.sessions.find((s) => s.id === fmSessionId);
    if (!ses || ses.status === 'Active') return false;
    const active = db.sessions.find((s) => s.status === 'Active');
    if (!active) return false;
    return Boolean(ses.endDate && active.startDate && ses.endDate < active.startDate);
  }, [db.sessions, fmSessionId]);

  const filteredFullMarksRows = useMemo(() => {
    const list = (db.subjectFullMarks || [])
      .filter((cfg) => cfg.sessionId === fmSessionId)
      .map((cfg) => {
        const sub = db.subjects.find((s) => s.id === cfg.subjectId);
        const cls = db.classes.find((c) => c.id === cfg.classId);
        const sec = db.sections.find((s) => s.id === cfg.sectionId);
        const ses = db.sessions.find((s) => s.id === cfg.sessionId);
        return { cfg, sub, cls, sec, ses };
      });
    const q = fmSearch.trim().toLowerCase();
    return list
      .filter((row) => !fmClassId || row.cfg.classId === fmClassId)
      .filter((row) => !fmSectionId || row.cfg.sectionId === fmSectionId)
      .filter((row) => {
        if (!q) return true;
        return (
          (row.sub?.name || '').toLowerCase().includes(q) ||
          (row.sub?.code || '').toLowerCase().includes(q) ||
          (row.cls?.name || '').toLowerCase().includes(q) ||
          (row.sec?.name || '').toLowerCase().includes(q)
        );
      });
  }, [db.classes, db.sections, db.sessions, db.subjectFullMarks, db.subjects, fmClassId, fmSearch, fmSectionId, fmSessionId]);

  const handleSaveFullMarks = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveSubjectFullMarks({
      sessionId: fmSessionId,
      classId: fmClassId,
      sectionId: fmSectionId,
      subjectId: fmSubjectId,
      fullMarks: Number(fmFullMarks),
    });
    showToast(res.ok ? 'success' : 'error', 'Full Marks Configuration', res.message);
  };

  const openAddExam = () => {
    setEditingExam(null);
    setExamName('');
    setExamTerm('Mid Term');
    setExamStart('2025-12-10');
    setExamEnd('2025-12-20');
    setExamStatus('Scheduled');
    setExamClassIds(sessionClasses.map((c) => c.id));
    setExamSubjects([
      {
        subjectId: db.subjects[0]?.id || '',
        maxMarks: db.subjects[0]?.defaultMaxMarks || 100,
        examDate: '2025-12-10',
      },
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
    setExamSubjects(
      ex.subjects.map((s) => ({
        subjectId: s.subjectId,
        maxMarks: s.maxMarks,
        examDate: s.examDate,
      }))
    );
    setExamModalOpen(true);
  };

  const handleSaveExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examName.trim() || examClassIds.length === 0 || examSubjects.length === 0) {
      showToast('error', 'Validation Error', 'Exam name, at least one class, and one subject are required.');
      return;
    }
    const sanitizedSubjects: ExamSubjectConfig[] = examSubjects.map((s) => ({
      subjectId: s.subjectId,
      maxMarks: Math.max(1, Number(s.maxMarks) || 100),
      examDate: s.examDate,
    }));

    if (editingExam) {
      const res = updateExam({
        ...editingExam,
        name: examName.trim(),
        term: examTerm,
        startDate: examStart,
        endDate: examEnd,
        status: examStatus,
        classIds: examClassIds,
        subjects: sanitizedSubjects,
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
        subjects: sanitizedSubjects,
      });
      showToast(res.ok ? 'success' : 'error', 'Exams', res.message);
      if (res.ok) setExamModalOpen(false);
    }
  };

  // Students eligible for marks viewing / results in activeExam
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

  // Read-only Subject-Wise Marks Rows (never exceeds configured Full Marks)
  const subjectWiseMarksRows = useMemo(() => {
    if (!activeExam) return [];
    const targetSubjects =
      subjectFilter === 'all'
        ? activeExam.subjects
        : activeExam.subjects.filter((s) => s.subjectId === subjectFilter);

    const rows: {
      rowKey: string;
      studentId: string;
      studentName: string;
      className: string;
      sectionName: string;
      subjectName: string;
      subjectCode: string;
      fullMarks: number;
      obtainedMarks: number | null;
      percentage: number | null;
      grade: string;
      passed: boolean | null;
    }[] = [];

    examEnrollments.forEach(({ enr, stu, cls, sec }) => {
      targetSubjects.forEach((subCfg) => {
        const sub = db.subjects.find((sb) => sb.id === subCfg.subjectId);
        const markRecord = db.examMarks.find(
          (m) => m.examId === activeExam.id && m.studentId === enr.studentId && m.subjectId === subCfg.subjectId
        );
        const fullMarks = resolveSubjectFullMarks(
          selectedSessionId,
          enr.classId,
          enr.sectionId,
          subCfg.subjectId,
          activeExam,
          markRecord?.maxMarks || subCfg.maxMarks
        );
        const obtained =
          markRecord !== undefined
            ? Math.min(Math.max(0, markRecord.obtainedMarks), fullMarks)
            : null;
        const pct = obtained !== null && fullMarks > 0 ? Math.round((obtained / fullMarks) * 1000) / 10 : null;
        const evalRes = pct !== null ? calculateGrade(pct, db.settings.examSettings) : null;

        rows.push({
          rowKey: `${enr.id}_${subCfg.subjectId}`,
          studentId: enr.studentId,
          studentName: stu?.fullName || enr.studentId,
          className: cls?.name || enr.classId,
          sectionName: sec?.name || enr.sectionId,
          subjectName: sub?.name || subCfg.subjectId,
          subjectCode: sub?.code || '',
          fullMarks,
          obtainedMarks: obtained,
          percentage: pct,
          grade: evalRes ? evalRes.grade : '—',
          passed: evalRes ? evalRes.passed : null,
        });
      });
    });

    return rows;
  }, [activeExam, db.examMarks, db.settings.examSettings, db.subjectFullMarks, db.subjects, examEnrollments, selectedSessionId, subjectFilter]);

  // Aggregated Student Results for activeExam (automatic Full Marks, capped Obtained Marks, automatic % and grades)
  const studentResults = useMemo(() => {
    if (!activeExam) return [];
    return examEnrollments.map(({ enr, stu, cls, sec }) => {
      const rawMarks = db.examMarks.filter((m) => m.examId === activeExam.id && m.studentId === enr.studentId);
      const normalizedMarks = rawMarks.map((m) => {
        const effectiveMax = resolveSubjectFullMarks(
          m.sessionId,
          m.classId,
          m.sectionId,
          m.subjectId,
          activeExam,
          m.maxMarks
        );
        const effectiveObtained = Math.min(Math.max(0, m.obtainedMarks), effectiveMax);
        const subPct = effectiveMax > 0 ? Math.round((effectiveObtained / effectiveMax) * 1000) / 10 : 0;
        const subEval = calculateGrade(subPct, db.settings.examSettings);
        return {
          ...m,
          effectiveMax,
          effectiveObtained,
          subPct,
          subGrade: subEval.grade,
          subPassed: subEval.passed,
        };
      });

      const totalMax = normalizedMarks.reduce((s, m) => s + m.effectiveMax, 0);
      const totalObtained = normalizedMarks.reduce((s, m) => s + m.effectiveObtained, 0);
      const percentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
      const { grade, passed } = calculateGrade(percentage, db.settings.examSettings);
      const hasFailedSubject = normalizedMarks.some((m) => !m.subPassed);

      return {
        enr,
        stu,
        cls,
        sec,
        marks: normalizedMarks,
        totalMax,
        totalObtained,
        percentage,
        grade: hasFailedSubject ? 'F' : grade,
        passed: normalizedMarks.length > 0 && passed && !hasFailedSubject,
      };
    });
  }, [activeExam, examEnrollments, db.examMarks, db.settings.examSettings, db.subjectFullMarks]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Examination &amp; Marks Management</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure subject full marks, review subject-wise obtained marks, and view automatic examination results · {selectedSession.name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('fullMarks')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" /> Configure Full Marks
          </button>
          <button
            type="button"
            disabled={isSelectedSessionReadOnly}
            onClick={openAddExam}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-40"
          >
            <Plus className="h-4 w-4" /> Create Exam
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
          {([
            { id: 'exams', label: 'Examinations' },
            { id: 'fullMarks', label: 'Subject Full Marks' },
            { id: 'marks', label: 'Subject-Wise Marks' },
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
          {tab !== 'fullMarks' && (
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
          )}

          {(tab === 'marks' || tab === 'results') && sessionExams.length > 0 && (
            <select
              value={activeExam?.id || ''}
              onChange={(e) => {
                setSelectedExamId(e.target.value);
                setSubjectFilter('all');
              }}
              aria-label="Select examination"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold sm:w-auto dark:border-slate-700 dark:bg-slate-800"
            >
              {sessionExams.map((ex) => (
                <option key={ex.id} value={ex.id}>{ex.name} ({ex.status})</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Tab 1: Examinations */}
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
                    {ex.subjects
                      .map((s) => {
                        const sub = db.subjects.find((sb) => sb.id === s.subjectId);
                        return `${sub?.code || s.subjectId} (${s.maxMarks})`;
                      })
                      .join(', ')}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedExamId(ex.id);
                      setTab('marks');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    <Eye className="h-3.5 w-3.5" /> View Marks
                  </button>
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

      {/* Tab 2: Subject Full Marks Configuration */}
      {tab === 'fullMarks' && (
        <div className="space-y-5">
          <form
            onSubmit={handleSaveFullMarks}
            className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Subject Full Marks Configuration
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Set or update Maximum (Full) Marks for a subject by Academic Session, Class, and Section.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Lock className="h-3 w-3" /> Full Marks Only
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label htmlFor="fm-session" className="mb-1 block font-semibold">
                  Academic Session <span className="text-red-600">*</span>
                </label>
                <select
                  id="fm-session"
                  required
                  value={fmSessionId}
                  onChange={(e) => {
                    setFmSessionId(e.target.value);
                    setFmClassId('');
                    setFmSectionId('');
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                >
                  {db.sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.status})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fm-class" className="mb-1 block font-semibold">
                  Class <span className="text-red-600">*</span>
                </label>
                <select
                  id="fm-class"
                  required
                  value={fmClassId}
                  onChange={(e) => {
                    setFmClassId(e.target.value);
                    setFmSectionId('');
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="">Select Class</option>
                  {fmClasses.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fm-section" className="mb-1 block font-semibold">
                  Section <span className="text-red-600">*</span>
                </label>
                <select
                  id="fm-section"
                  required
                  value={fmSectionId}
                  onChange={(e) => setFmSectionId(e.target.value)}
                  disabled={!fmClassId}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="">{fmClassId ? 'Select Section' : 'Select Class First'}</option>
                  {fmSections.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fm-subject" className="mb-1 block font-semibold">
                  Subject <span className="text-red-600">*</span>
                </label>
                <select
                  id="fm-subject"
                  required
                  value={fmSubjectId}
                  onChange={(e) => setFmSubjectId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                >
                  {db.subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fm-max" className="mb-1 block font-semibold">
                  Full Marks / Maximum Marks <span className="text-red-600">*</span>
                </label>
                <input
                  id="fm-max"
                  type="number"
                  required
                  min={1}
                  max={1000}
                  value={fmFullMarks}
                  onChange={(e) => setFmFullMarks(Number(e.target.value))}
                  disabled={isFmSessionLocked}
                  placeholder="e.g., 100 or 75"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono font-semibold tabular-nums disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Obtained marks exceeding the configured Full Marks are automatically restricted. Passing marks cannot be configured by Admin.
              </p>
              <button
                type="submit"
                disabled={isFmSessionLocked || !fmClassId || !fmSectionId || !fmSubjectId}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-40"
              >
                <Save className="h-3.5 w-3.5" /> Save Full Marks
              </button>
            </div>
          </form>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Configured Subject Full Marks ({filteredFullMarksRows.length})
              </h4>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={fmSearch}
                  onChange={(e) => setFmSearch(e.target.value)}
                  placeholder="Filter subject, class, section..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            </div>

            {filteredFullMarksRows.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<SlidersHorizontal className="h-6 w-6" />}
                  title="No subject full marks configured for current filter"
                  description="Select Academic Session, Class, Section, Subject, and enter Full Marks above to save."
                />
              </div>
            ) : (
              <>
                {/* Mobile Cards */}
                <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
                  {filteredFullMarksRows.map(({ cfg, sub, cls, sec, ses }) => (
                    <div key={cfg.id} className="flex items-center justify-between gap-3 p-4 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{sub?.name || cfg.subjectId}</p>
                        <p className="text-[11px] text-slate-500">
                          {cls?.name} · {sec?.name} · {ses?.name}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold text-blue-900 tabular-nums dark:bg-blue-950/40 dark:text-blue-300">
                          {cfg.fullMarks}
                        </span>
                        {!isFmSessionLocked && (
                          <button
                            type="button"
                            onClick={() => {
                              setFmSessionId(cfg.sessionId);
                              setFmClassId(cfg.classId);
                              setFmSectionId(cfg.sectionId);
                              setFmSubjectId(cfg.subjectId);
                              setFmFullMarks(cfg.fullMarks);
                            }}
                            className="rounded-md border border-slate-200 p-1.5 text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400"
                            aria-label={`Edit Full Marks for ${sub?.name || cfg.subjectId}`}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/60">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Subject</th>
                        <th className="px-4 py-3 font-semibold">Academic Session</th>
                        <th className="px-4 py-3 font-semibold">Class</th>
                        <th className="px-4 py-3 font-semibold">Section</th>
                        <th className="px-4 py-3 text-right font-semibold">Full Marks</th>
                        <th className="px-4 py-3 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredFullMarksRows.map(({ cfg, sub, cls, sec, ses }) => (
                        <tr key={cfg.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">{sub?.name || cfg.subjectId}</p>
                            <p className="font-mono text-[11px] text-slate-500">{sub?.code}</p>
                          </td>
                          <td className="px-4 py-3 tabular-nums">{ses?.name || cfg.sessionId}</td>
                          <td className="px-4 py-3 font-medium">{cls?.name || cfg.classId}</td>
                          <td className="px-4 py-3">{sec?.name || cfg.sectionId}</td>
                          <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-blue-900 dark:text-blue-300">
                            {cfg.fullMarks}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {!isFmSessionLocked && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setFmSessionId(cfg.sessionId);
                                      setFmClassId(cfg.classId);
                                      setFmSectionId(cfg.sectionId);
                                      setFmSubjectId(cfg.subjectId);
                                      setFmFullMarks(cfg.fullMarks);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400"
                                  >
                                    <Edit3 className="h-3 w-3" /> Edit Full Marks
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const res = deleteSubjectFullMarks(cfg.id);
                                      showToast(res.ok ? 'success' : 'error', 'Full Marks', res.message);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
                                  >
                                    <Trash2 className="h-3 w-3" /> Remove
                                  </button>
                                </>
                              )}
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
        </div>
      )}

      {/* Tab 3: Subject-Wise Marks (Strictly View-Only for Admin) */}
      {tab === 'marks' && (
        activeExam ? (
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-blue-50/60 px-4 py-2.5 text-[11px] text-blue-950 dark:border-slate-800 dark:bg-blue-950/25 dark:text-blue-200">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Lock className="h-3.5 w-3.5 shrink-0 text-blue-700 dark:text-blue-400" />
                View-Only Subject Marks: Admin can view obtained marks and automatic results. Adding, editing, or deleting obtained marks is disabled.
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student name or ID..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <select
                value={classFilter}
                onChange={(e) => {
                  setClassFilter(e.target.value);
                  setSectionFilter('all');
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">All Exam Classes</option>
                {sessionClasses.filter((c) => activeExam.classIds.includes(c.id)).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">All Sections</option>
                {sessionSections.filter((s) => classFilter === 'all' || s.classId === classFilter).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">All Exam Subjects</option>
                {activeExam.subjects.map((s) => {
                  const sub = db.subjects.find((sb) => sb.id === s.subjectId);
                  return <option key={s.subjectId} value={s.subjectId}>{sub?.name || s.subjectId}</option>;
                })}
              </select>
            </div>

            {subjectWiseMarksRows.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Eye className="h-6 w-6" />}
                  title="No subject marks found"
                  description="Try adjusting your search, class, section, or subject filter."
                />
              </div>
            ) : (
              <>
                {/* Mobile Cards */}
                <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
                  {subjectWiseMarksRows.map((row) => (
                    <div key={row.rowKey} className="space-y-2 p-4 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-300">{row.studentId}</p>
                          <p className="truncate font-semibold text-slate-900 dark:text-slate-100">{row.studentName}</p>
                          <p className="text-[11px] text-slate-500">
                            {row.className} · {row.sectionName} · {row.subjectName}
                          </p>
                        </div>
                        {row.passed !== null ? (
                          <StatusLabel status={row.passed ? 'Passed' : 'Failed'} />
                        ) : (
                          <span className="text-[11px] text-slate-400">Pending</span>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2 text-center dark:bg-slate-800/50">
                        <div>
                          <p className="text-[10px] text-slate-500">Obtained / Full</p>
                          <p className="font-mono font-bold tabular-nums">
                            {row.obtainedMarks !== null ? `${row.obtainedMarks} / ${row.fullMarks}` : `— / ${row.fullMarks}`}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-500">Percentage</p>
                          <p className="font-mono font-semibold tabular-nums">
                            {row.percentage !== null ? `${row.percentage}%` : '—'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-500">Grade</p>
                          <p className="font-bold">{row.grade}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop / Tablet Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/60">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Student ID</th>
                        <th className="px-4 py-3 font-semibold">Student Name</th>
                        <th className="px-4 py-3 font-semibold">Class &amp; Section</th>
                        <th className="px-4 py-3 font-semibold">Subject</th>
                        <th className="px-4 py-3 text-right font-semibold">Full Marks</th>
                        <th className="px-4 py-3 text-right font-semibold">Obtained Marks</th>
                        <th className="px-4 py-3 text-right font-semibold">Percentage</th>
                        <th className="px-4 py-3 font-semibold">Grade</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {subjectWiseMarksRows.map((row) => (
                        <tr key={row.rowKey} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3 font-mono">{row.studentId}</td>
                          <td className="px-4 py-3 font-semibold">{row.studentName}</td>
                          <td className="px-4 py-3">{row.className} · {row.sectionName}</td>
                          <td className="px-4 py-3">
                            <span className="font-medium">{row.subjectName}</span>
                            {row.subjectCode && <span className="ml-1.5 font-mono text-[11px] text-slate-400">({row.subjectCode})</span>}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">{row.fullMarks}</td>
                          <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                            {row.obtainedMarks !== null ? row.obtainedMarks : <span className="font-normal text-slate-400">Pending</span>}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {row.percentage !== null ? `${row.percentage}%` : '—'}
                          </td>
                          <td className="px-4 py-3 font-bold">{row.grade}</td>
                          <td className="px-4 py-3">
                            {row.passed !== null ? (
                              <StatusLabel status={row.passed ? 'Passed' : 'Failed'} />
                            ) : (
                              <span className="text-slate-400">Pending</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        ) : (
          <EmptyState icon={<Award className="h-6 w-6" />} title="No exams in this session" description="Create an exam first to view subject-wise marks." />
        )
      )}

      {/* Tab 4: Results & Report Cards */}
      {tab === 'results' && (
        activeExam ? (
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
                      <p className="text-[10px] text-slate-500">Obtained / Full</p>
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
                    <th className="px-4 py-3 font-semibold">Class &amp; Section</th>
                    <th className="px-4 py-3 text-right font-semibold">Obtained / Full Marks</th>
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
        ) : (
          <EmptyState icon={<Award className="h-6 w-6" />} title="No exams in this session" description="Create an exam first to view results and report cards." />
        )
      )}

      {/* Create / Edit Exam Modal (Strictly NO Passing Marks Field) */}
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
              <label className="font-semibold">Exam Subjects &amp; Full Marks</label>
              <button
                type="button"
                onClick={() =>
                  setExamSubjects((prev) => [
                    ...prev,
                    { subjectId: db.subjects[0]?.id || '', maxMarks: db.subjects[0]?.defaultMaxMarks || 100, examDate: examStart },
                  ])
                }
                className="font-semibold text-blue-700 hover:underline dark:text-blue-400"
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
                      const subObj = db.subjects.find((sb) => sb.id === e.target.value);
                      next[idx] = {
                        ...next[idx],
                        subjectId: e.target.value,
                        maxMarks: subObj?.defaultMaxMarks || next[idx].maxMarks,
                      };
                      setExamSubjects(next);
                    }}
                    className="rounded-md border border-slate-300 px-2 py-2 sm:col-span-6 sm:py-1.5 dark:border-slate-700 dark:bg-slate-800"
                  >
                    {db.subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  <div className="sm:col-span-3">
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      value={subCfg.maxMarks}
                      onChange={(e) => {
                        const next = [...examSubjects];
                        next[idx] = { ...next[idx], maxMarks: Number(e.target.value) };
                        setExamSubjects(next);
                      }}
                      placeholder="Full Marks"
                      aria-label="Full Marks"
                      className="w-full rounded-md border border-slate-300 px-2 py-2 font-mono sm:py-1.5 dark:border-slate-700 dark:bg-slate-800"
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

      {/* Printable Result Card (NO Pass Marks column) */}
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
                <div><strong>Class &amp; Section:</strong> {row.cls?.name} · {row.sec?.name}</div>
                <div><strong>Roll Number:</strong> <span className="font-mono">{row.enr.rollNumber}</span></div>
                <div><strong>Academic Session:</strong> {selectedSession.name}</div>
                <div><strong>Examination:</strong> {activeExam.name}</div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] border-collapse border border-slate-300">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-300 p-2 text-left">Subject</th>
                      <th className="border border-slate-300 p-2 text-right">Full Marks</th>
                      <th className="border border-slate-300 p-2 text-right">Obtained Marks</th>
                      <th className="border border-slate-300 p-2 text-right">Percentage</th>
                      <th className="border border-slate-300 p-2 text-center">Grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {row.marks.map((m) => {
                      const sub = db.subjects.find((s) => s.id === m.subjectId);
                      return (
                        <tr key={m.id}>
                          <td className="border border-slate-300 p-2 font-medium">{sub?.name} ({sub?.code})</td>
                          <td className="border border-slate-300 p-2 text-right font-mono">{m.effectiveMax}</td>
                          <td className="border border-slate-300 p-2 text-right font-mono font-bold">{m.effectiveObtained}</td>
                          <td className="border border-slate-300 p-2 text-right font-mono">{m.subPct}%</td>
                          <td className="border border-slate-300 p-2 text-center font-bold">{m.subGrade}</td>
                        </tr>
                      );
                    })}
                    <tr className="bg-slate-100 font-bold">
                      <td className="border border-slate-300 p-2">Grand Total</td>
                      <td className="border border-slate-300 p-2 text-right font-mono">{row.totalMax}</td>
                      <td className="border border-slate-300 p-2 text-right font-mono">{row.totalObtained}</td>
                      <td className="border border-slate-300 p-2 text-right font-mono">{row.percentage}%</td>
                      <td className="border border-slate-300 p-2 text-center">{row.grade}</td>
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
