import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Download, Printer, Search } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useToast } from '../context/ToastContext';
import { calculateGrade, exportToCsv, formatCurrency, formatDateShort } from '../utils/exportPrint';
import { PrintPreviewModal } from '../components/ui/CommonUI';

const REPORT_CATEGORIES = [
  'Student Reports',
  'Teacher Reports',
  'Parent Reports',
  'Attendance Reports',
  'Fee Reports',
  'Class-wise Reports',
  'Section-wise Reports',
  'Exam Results Reports',
  'Promotion Reports',
  'Academic Session Reports',
  'Teacher Salary Reports',
  'Student Admission Reports',
] as const;

type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export const ReportsPage: React.FC = () => {
  const { db, selectedSessionId } = useSchool();
  const { showToast } = useToast();

  const [category, setCategory] = useState<ReportCategory>('Student Reports');
  const [sessionFilter, setSessionFilter] = useState(selectedSessionId);
  const [classFilter, setClassFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [printOpen, setPrintOpen] = useState(false);

  useEffect(() => {
    setSessionFilter(selectedSessionId);
    setClassFilter('all');
    setSectionFilter('all');
  }, [selectedSessionId]);

  useEffect(() => {
    if (db.sessions.length > 0 && !db.sessions.some((s) => s.id === sessionFilter)) {
      setSessionFilter(selectedSessionId || db.sessions[0].id);
    }
  }, [db.sessions, sessionFilter, selectedSessionId]);

  const sessionClasses = useMemo(
    () => db.classes.filter((c) => c.sessionId === sessionFilter).sort((a, b) => a.numericLevel - b.numericLevel),
    [db.classes, sessionFilter]
  );
  const sessionSections = useMemo(
    () => db.sections.filter((s) => s.sessionId === sessionFilter),
    [db.sections, sessionFilter]
  );

  const currency = db.settings.feeSettings.currencySymbol;

  const reportData = useMemo((): { headers: string[]; rows: string[][] } => {
    const q = search.trim().toLowerCase();
    const filterBySearch = (row: string[]) => !q || row.some((cell) => cell.toLowerCase().includes(q));
    const inDateRange = (d: string) => (!dateFrom || d >= dateFrom) && (!dateTo || d <= dateTo);

    switch (category) {
      case 'Student Reports': {
        const rows = db.enrollments
          .filter((e) => e.sessionId === sessionFilter)
          .filter((e) => classFilter === 'all' || e.classId === classFilter)
          .filter((e) => sectionFilter === 'all' || e.sectionId === sectionFilter)
          .map((e) => {
            const s = db.students.find((st) => st.id === e.studentId);
            const c = db.classes.find((cl) => cl.id === e.classId);
            const sec = db.sections.find((sc) => sc.id === e.sectionId);
            const p = s ? db.parents.find((pr) => pr.id === s.parentId) : undefined;
            return [e.studentId, s?.fullName || '', c?.name || '', sec?.name || '', e.rollNumber, p?.fullName || '', s?.status || ''];
          })
          .filter(filterBySearch);
        return { headers: ['Permanent ID', 'Student Name', 'Class', 'Section', 'Roll No', 'Parent', 'Status'], rows };
      }

      case 'Teacher Reports': {
        const rows = db.teachers
          .map((t) => {
            const asgCount = db.teacherAssignments.filter((a) => a.sessionId === sessionFilter && a.teacherId === t.id).length;
            return [t.id, t.fullName, t.qualification, t.phone, formatDateShort(t.joiningDate), String(asgCount), t.status];
          })
          .filter(filterBySearch);
        return { headers: ['Teacher ID', 'Full Name', 'Qualification', 'Phone', 'Joining Date', 'Session Slots', 'Status'], rows };
      }

      case 'Parent Reports': {
        const rows = db.parents
          .map((p) => {
            const kids = db.students.filter((s) => s.parentId === p.id);
            return [p.id, p.fullName, p.phone, p.email, String(kids.length), kids.map((k) => k.fullName).join(', ')];
          })
          .filter(filterBySearch);
        return { headers: ['Parent ID', 'Parent Name', 'Phone', 'Email', 'Children Count', 'Linked Students'], rows };
      }

      case 'Attendance Reports': {
        const rows = db.studentAttendance
          .filter((a) => a.sessionId === sessionFilter)
          .filter((a) => classFilter === 'all' || a.classId === classFilter)
          .filter((a) => sectionFilter === 'all' || a.sectionId === sectionFilter)
          .filter((a) => inDateRange(a.date))
          .map((a) => {
            const s = db.students.find((st) => st.id === a.studentId);
            const c = db.classes.find((cl) => cl.id === a.classId);
            const sec = db.sections.find((sc) => sc.id === a.sectionId);
            return [a.date, a.studentId, s?.fullName || '', c?.name || '', sec?.name || '', a.status, a.remarks || '—'];
          })
          .filter(filterBySearch);
        return { headers: ['Date', 'Student ID', 'Student Name', 'Class', 'Section', 'Status', 'Remarks'], rows };
      }

      case 'Fee Reports': {
        const rows = db.feeChallans
          .filter((f) => f.sessionId === sessionFilter)
          .filter((f) => classFilter === 'all' || f.classId === classFilter)
          .filter((f) => sectionFilter === 'all' || f.sectionId === sectionFilter)
          .filter((f) => inDateRange(f.issueDate))
          .map((f) => {
            const s = db.students.find((st) => st.id === f.studentId);
            const c = db.classes.find((cl) => cl.id === f.classId);
            return [
              f.challanNumber,
              s?.fullName || f.studentId,
              c?.name || '',
              f.month,
              formatCurrency(f.totalAmount, currency),
              formatCurrency(f.paidAmount, currency),
              formatCurrency(Math.max(0, f.totalAmount - f.paidAmount), currency),
              f.status,
            ];
          })
          .filter(filterBySearch);
        return { headers: ['Challan #', 'Student', 'Class', 'Month', 'Billed', 'Paid', 'Balance', 'Status'], rows };
      }

      case 'Class-wise Reports': {
        const rows = sessionClasses
          .map((c) => {
            const stuCount = db.enrollments.filter((e) => {
              if (e.sessionId !== sessionFilter || e.classId !== c.id) return false;
              return db.students.find((st) => st.id === e.studentId)?.status !== 'Left';
            }).length;
            const secCount = db.sections.filter((s) => s.sessionId === sessionFilter && s.classId === c.id).length;
            return [c.name, String(secCount), String(stuCount), String(c.subjectIds.length), formatCurrency(c.monthlyFee, currency)];
          })
          .filter(filterBySearch);
        return { headers: ['Class', 'Sections', 'Enrolled Students', 'Subjects', 'Monthly Tuition'], rows };
      }

      case 'Section-wise Reports': {
        const rows = sessionSections
          .filter((s) => classFilter === 'all' || s.classId === classFilter)
          .map((s) => {
            const cls = db.classes.find((c) => c.id === s.classId);
            const teacher = db.teachers.find((t) => t.id === s.classTeacherId);
            const count = db.enrollments.filter((e) => {
              if (e.sessionId !== sessionFilter || e.sectionId !== s.id) return false;
              return db.students.find((st) => st.id === e.studentId)?.status !== 'Left';
            }).length;
            return [cls?.name || '', s.name, s.roomNumber, teacher?.fullName || 'Unassigned', `${count} / ${s.capacity}`];
          })
          .filter(filterBySearch);
        return { headers: ['Class', 'Section', 'Room', 'Class Teacher', 'Strength / Capacity'], rows };
      }

      case 'Exam Results Reports': {
        const exams = db.exams.filter((e) => e.sessionId === sessionFilter);
        const rows: string[][] = [];
        exams.forEach((ex) => {
          const enrolls = db.enrollments.filter(
            (e) => e.sessionId === sessionFilter && ex.classIds.includes(e.classId) && (classFilter === 'all' || e.classId === classFilter)
          );
          enrolls.forEach((enr) => {
            const marks = db.examMarks.filter((m) => m.examId === ex.id && m.studentId === enr.studentId);
            if (marks.length === 0) return;
            let totMax = 0;
            let totObt = 0;
            let hasFailedSub = false;
            marks.forEach((m) => {
              const cfg = (db.subjectFullMarks || []).find(
                (f) =>
                  f.sessionId === m.sessionId &&
                  f.classId === m.classId &&
                  f.sectionId === m.sectionId &&
                  f.subjectId === m.subjectId
              );
              const exCfg = ex.subjects.find((s) => s.subjectId === m.subjectId);
              const effMax = cfg?.fullMarks || exCfg?.maxMarks || m.maxMarks || 100;
              const effObt = Math.min(Math.max(0, m.obtainedMarks), effMax);
              totMax += effMax;
              totObt += effObt;
              const subPct = effMax > 0 ? Math.round((effObt / effMax) * 1000) / 10 : 0;
              if (!calculateGrade(subPct, db.settings.examSettings).passed) {
                hasFailedSub = true;
              }
            });
            const pct = totMax > 0 ? Math.round((totObt / totMax) * 1000) / 10 : 0;
            const { grade, passed } = calculateGrade(pct, db.settings.examSettings);
            const finalGrade = hasFailedSub ? 'F' : grade;
            const finalPassed = passed && !hasFailedSub;
            const stu = db.students.find((s) => s.id === enr.studentId);
            const cls = db.classes.find((c) => c.id === enr.classId);
            rows.push([ex.name, enr.studentId, stu?.fullName || '', cls?.name || '', `${totObt}/${totMax}`, `${pct}%`, finalGrade, finalPassed ? 'Pass' : 'Fail']);
          });
        });
        return { headers: ['Exam', 'Student ID', 'Student Name', 'Class', 'Marks', '%', 'Grade', 'Result'], rows: rows.filter(filterBySearch) };
      }

      case 'Promotion Reports': {
        const rows = db.promotions
          .filter((p) => inDateRange(p.promotedDate))
          .map((p) => {
            const stu = db.students.find((s) => s.id === p.studentId);
            const fs = db.sessions.find((s) => s.id === p.fromSessionId)?.name || '';
            const ts = db.sessions.find((s) => s.id === p.toSessionId)?.name || '';
            const fc = db.classes.find((c) => c.id === p.fromClassId)?.name || '';
            const tc = db.classes.find((c) => c.id === p.toClassId)?.name || '';
            return [p.promotedDate, p.studentId, stu?.fullName || '', `${fs} (${fc})`, `${ts} (${tc})`, p.status];
          })
          .filter(filterBySearch);
        return { headers: ['Date', 'Student ID', 'Student Name', 'From', 'To', 'Status'], rows };
      }

      case 'Academic Session Reports': {
        const rows = db.sessions
          .map((s) => {
            const stu = db.enrollments.filter((e) => {
              if (e.sessionId !== s.id) return false;
              return db.students.find((st) => st.id === e.studentId)?.status !== 'Left';
            }).length;
            const cls = db.classes.filter((c) => c.sessionId === s.id).length;
            const fee = db.feeChallans.filter((f) => f.sessionId === s.id).reduce((sum, f) => sum + f.paidAmount, 0);
            return [s.name, s.startDate, s.endDate, s.status, String(cls), String(stu), formatCurrency(fee, currency)];
          })
          .filter(filterBySearch);
        return { headers: ['Session', 'Start Date', 'End Date', 'Status', 'Classes', 'Students', 'Fee Collected'], rows };
      }

      case 'Teacher Salary Reports': {
        const rows = db.teacherSalaries
          .filter((s) => s.sessionId === sessionFilter)
          .map((s) => {
            const t = db.teachers.find((tc) => tc.id === s.teacherId);
            return [s.teacherId, t?.fullName || '', s.month, formatCurrency(s.baseSalary, currency), formatCurrency(s.allowances, currency), formatCurrency(s.deductions, currency), formatCurrency(s.netSalary, currency), s.status];
          })
          .filter(filterBySearch);
        return { headers: ['Teacher ID', 'Teacher Name', 'Month', 'Base', 'Allowances', 'Deductions', 'Net Salary', 'Status'], rows };
      }

      case 'Student Admission Reports': {
        const rows = db.students
          .filter((s) => inDateRange(s.admissionDate))
          .map((s) => {
            const enr = db.enrollments.find((e) => e.studentId === s.id && e.sessionId === sessionFilter);
            const cls = enr ? db.classes.find((c) => c.id === enr.classId) : undefined;
            return [s.admissionDate, s.id, s.fullName, s.gender, cls?.name || '—', s.phone, s.status];
          })
          .filter(filterBySearch);
        return { headers: ['Admission Date', 'Permanent ID', 'Student Name', 'Gender', 'Class', 'Phone', 'Status'], rows };
      }
    }
  }, [category, db, sessionFilter, classFilter, sectionFilter, dateFrom, dateTo, search, sessionClasses, sessionSections, currency]);

  const handleExport = () => {
    exportToCsv(
      `mss_${category.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.csv`,
      reportData.headers,
      reportData.rows
    );
    showToast('success', 'Report Exported', `${category} exported (${reportData.rows.length} rows).`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Centralized Reports Center</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Generate, filter, export, and print institutional reports across all 12 Master School System categories
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => setPrintOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950"
          >
            <Printer className="h-3.5 w-3.5" /> Print Report
          </button>
        </div>
      </div>

      {/* Report Category Selector */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {REPORT_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors ${
              category === cat
                ? 'border-blue-900 bg-blue-900 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{cat.replace(' Reports', '')}</span>
          </button>
        ))}
      </div>

      {/* Unified Report Output Sheet */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 text-xs dark:border-slate-800">
          <span className="font-bold text-slate-900 dark:text-slate-100">{category}</span>
          <span className="tabular-nums text-slate-500">{reportData.rows.length} row(s)</span>
        </div>
        <div className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search within generated report..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <select value={sessionFilter} onChange={(e) => { setSessionFilter(e.target.value); setClassFilter('all'); setSectionFilter('all'); }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
            {db.sessions.map((s) => <option key={s.id} value={s.id}>Session {s.name}</option>)}
          </select>
          <select value={classFilter} onChange={(e) => { setClassFilter(e.target.value); setSectionFilter('all'); }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="all">All Classes</option>
            {sessionClasses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} aria-label="From date" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} aria-label="To date" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
              <tr>
                {reportData.headers.map((h) => (
                  <th key={h} className="px-4 py-3 font-semibold whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {reportData.rows.length === 0 ? (
                <tr>
                  <td colSpan={reportData.headers.length} className="px-4 py-8 text-center text-slate-500">
                    No records match the current report filters.
                  </td>
                </tr>
              ) : (
                reportData.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-4 py-2.5 tabular-nums">{cell}</td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <PrintPreviewModal open={printOpen} onClose={() => setPrintOpen(false)} title={category}>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-left text-xs">
            <thead>
              <tr className="bg-slate-100">
                {reportData.headers.map((h) => (
                  <th key={h} className="border border-slate-300 p-2 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reportData.rows.map((row, idx) => (
                <tr key={idx}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="border border-slate-300 p-2 tabular-nums">{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PrintPreviewModal>
    </div>
  );
};
