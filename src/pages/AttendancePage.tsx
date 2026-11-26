import React, { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, ChevronLeft, ChevronRight, Download, Eye, Lock, Printer, Search } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useToast } from '../context/ToastContext';
import { AttendanceStatus } from '../types/school';
import { exportToCsv, formatDateShort } from '../utils/exportPrint';
import { EmptyState, PrintPreviewModal, StatusLabel } from '../components/ui/CommonUI';

function getPageNumbers(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, 'ellipsis', totalPages];
  }
  if (currentPage >= totalPages - 3) {
    return [1, 'ellipsis', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }
  return [1, 'ellipsis', currentPage - 1, currentPage, currentPage + 1, 'ellipsis', totalPages];
}

export const AttendancePage: React.FC = () => {
  const { db, selectedSession, selectedSessionId, setSelectedSessionId } = useSchool();
  const { showToast } = useToast();

  const [viewMode, setViewMode] = useState<'students' | 'teachers' | 'monthly'>('students');
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all');
  const [studentPage, setStudentPage] = useState(1);
  const [studentPageSize, setStudentPageSize] = useState(10);
  const [printOpen, setPrintOpen] = useState(false);

  useEffect(() => {
    setClassFilter('all');
    setSectionFilter('all');
    setMonthFilter('');
    setDateFilter('');
    setStudentPage(1);
  }, [selectedSessionId]);

  const sessionClasses = useMemo(
    () => db.classes.filter((c) => c.sessionId === selectedSessionId).sort((a, b) => a.numericLevel - b.numericLevel),
    [db.classes, selectedSessionId]
  );
  const sessionSections = useMemo(
    () => db.sections.filter((s) => s.sessionId === selectedSessionId),
    [db.sections, selectedSessionId]
  );

  const studentRows = useMemo(() => {
    return db.studentAttendance
      .filter((a) => a.sessionId === selectedSessionId)
      .filter((a) => !dateFilter || a.date === dateFilter)
      .filter((a) => !monthFilter || a.date.startsWith(monthFilter))
      .filter((a) => classFilter === 'all' || a.classId === classFilter)
      .filter((a) => sectionFilter === 'all' || a.sectionId === sectionFilter)
      .filter((a) => statusFilter === 'all' || a.status === statusFilter)
      .map((rec) => {
        const stu = db.students.find((s) => s.id === rec.studentId);
        const cls = db.classes.find((c) => c.id === rec.classId);
        const sec = db.sections.find((s) => s.id === rec.sectionId);
        return { rec, stu, cls, sec };
      })
      .filter(({ stu, rec }) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
          (stu?.fullName || '').toLowerCase().includes(q) ||
          rec.studentId.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.rec.date.localeCompare(a.rec.date));
  }, [db.studentAttendance, db.students, db.classes, db.sections, selectedSessionId, dateFilter, monthFilter, classFilter, sectionFilter, statusFilter, search]);

  useEffect(() => {
    setStudentPage(1);
  }, [search, dateFilter, monthFilter, classFilter, sectionFilter, statusFilter, selectedSessionId, studentPageSize]);

  const studentTotalPages = Math.max(1, Math.ceil(studentRows.length / studentPageSize));
  const safeStudentPage = Math.min(studentPage, studentTotalPages);
  const paginatedStudentRows = useMemo(() => {
    const startIdx = (safeStudentPage - 1) * studentPageSize;
    return studentRows.slice(startIdx, startIdx + studentPageSize);
  }, [studentRows, safeStudentPage, studentPageSize]);
  const studentStartRecord = studentRows.length === 0 ? 0 : (safeStudentPage - 1) * studentPageSize + 1;
  const studentEndRecord = Math.min(safeStudentPage * studentPageSize, studentRows.length);
  const studentPageNumbers = useMemo(
    () => getPageNumbers(safeStudentPage, studentTotalPages),
    [safeStudentPage, studentTotalPages]
  );

  const teacherRows = useMemo(() => {
    return db.teacherAttendance
      .filter((a) => a.sessionId === selectedSessionId)
      .filter((a) => !dateFilter || a.date === dateFilter)
      .filter((a) => !monthFilter || a.date.startsWith(monthFilter))
      .filter((a) => statusFilter === 'all' || a.status === statusFilter)
      .map((rec) => {
        const teacher = db.teachers.find((t) => t.id === rec.teacherId);
        return { rec, teacher };
      })
      .filter(({ teacher, rec }) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
          (teacher?.fullName || '').toLowerCase().includes(q) ||
          rec.teacherId.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.rec.date.localeCompare(a.rec.date));
  }, [db.teacherAttendance, db.teachers, selectedSessionId, dateFilter, monthFilter, statusFilter, search]);

  const monthlySummary = useMemo(() => {
    const enrolls = db.enrollments.filter((e) => e.sessionId === selectedSessionId);
    return enrolls
      .filter((e) => classFilter === 'all' || e.classId === classFilter)
      .filter((e) => sectionFilter === 'all' || e.sectionId === sectionFilter)
      .map((enr) => {
        const stu = db.students.find((s) => s.id === enr.studentId);
        const cls = db.classes.find((c) => c.id === enr.classId);
        const sec = db.sections.find((s) => s.id === enr.sectionId);
        const logs = db.studentAttendance.filter(
          (a) => a.sessionId === selectedSessionId && a.studentId === enr.studentId && (!monthFilter || a.date.startsWith(monthFilter))
        );
        const present = logs.filter((l) => l.status === 'Present').length;
        const absent = logs.filter((l) => l.status === 'Absent').length;
        const late = logs.filter((l) => l.status === 'Late').length;
        const leave = logs.filter((l) => l.status === 'Leave').length;
        const rate = logs.length > 0 ? Math.round(((present + late) / logs.length) * 100) : 0;
        return { enr, stu, cls, sec, total: logs.length, present, absent, late, leave, rate };
      })
      .filter(({ stu, enr }) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (stu?.fullName || '').toLowerCase().includes(q) || enr.studentId.toLowerCase().includes(q);
      });
  }, [db.enrollments, db.students, db.classes, db.sections, db.studentAttendance, selectedSessionId, classFilter, sectionFilter, monthFilter, search]);

  const activeStats = useMemo(() => {
    const list = viewMode === 'teachers' ? teacherRows.map((r) => r.rec.status) : studentRows.map((r) => r.rec.status);
    return {
      total: list.length,
      present: list.filter((s) => s === 'Present').length,
      absent: list.filter((s) => s === 'Absent').length,
      late: list.filter((s) => s === 'Late').length,
      leave: list.filter((s) => s === 'Leave').length,
    };
  }, [viewMode, studentRows, teacherRows]);

  const handleExport = () => {
    if (viewMode === 'teachers') {
      exportToCsv(
        `teacher_attendance_${selectedSession.name}.csv`,
        ['Date', 'Teacher ID', 'Teacher Name', 'Check-In', 'Status', 'Remarks'],
        teacherRows.map(({ rec, teacher }) => [
          rec.date,
          rec.teacherId,
          teacher?.fullName || '',
          rec.checkInTime || '—',
          rec.status,
          rec.remarks || '',
        ])
      );
    } else if (viewMode === 'monthly') {
      exportToCsv(
        `monthly_attendance_summary_${monthFilter || 'all'}.csv`,
        ['Student ID', 'Name', 'Class', 'Section', 'Total Days', 'Present', 'Absent', 'Late', 'Leave', 'Rate %'],
        monthlySummary.map((m) => [
          m.enr.studentId,
          m.stu?.fullName || '',
          m.cls?.name || '',
          m.sec?.name || '',
          m.total,
          m.present,
          m.absent,
          m.late,
          m.leave,
          `${m.rate}%`,
        ])
      );
    } else {
      exportToCsv(
        `student_attendance_${selectedSession.name}.csv`,
        ['Date', 'Student ID', 'Student Name', 'Class', 'Section', 'Status', 'Remarks'],
        studentRows.map(({ rec, stu, cls, sec }) => [
          rec.date,
          rec.studentId,
          stu?.fullName || '',
          cls?.name || '',
          sec?.name || '',
          rec.status,
          rec.remarks || '',
        ])
      );
    }
    showToast('success', 'Attendance Exported', 'CSV report downloaded.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Attendance Records</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            View-only student & teacher attendance logs and monthly reports · Session {selectedSession.name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" /> Export Report
          </button>
          <button
            type="button"
            onClick={() => setPrintOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Printer className="h-3.5 w-3.5" /> Print Report
          </button>
        </div>
      </div>

      {/* Mandatory View-Only Policy Notice */}
      <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <Lock className="h-4 w-4 shrink-0 text-blue-900 dark:text-blue-400" />
        <p>
          <strong className="text-slate-900 dark:text-slate-100">View-Only Access:</strong> Administrators can inspect, filter, export, and print attendance records. Marking or modifying daily attendance is restricted to the Teacher Portal.
        </p>
      </div>

      {/* Mode Switch & Summary Metrics */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex w-full flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 sm:w-fit dark:bg-slate-800">
          {([
            { id: 'students', label: 'Student Attendance' },
            { id: 'teachers', label: 'Teacher Attendance' },
            { id: 'monthly', label: 'Monthly Report' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className={`min-h-[34px] flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap sm:flex-none ${
                viewMode === tab.id ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-700 dark:text-white' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {viewMode !== 'monthly' && (
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span>Total: <strong className="tabular-nums">{activeStats.total}</strong></span>
            <span className="text-emerald-700 dark:text-emerald-400">Present: <strong className="tabular-nums">{activeStats.present}</strong></span>
            <span className="text-red-700 dark:text-red-400">Absent: <strong className="tabular-nums">{activeStats.absent}</strong></span>
            <span className="text-amber-700 dark:text-amber-400">Late: <strong className="tabular-nums">{activeStats.late}</strong></span>
            <span className="text-slate-600 dark:text-slate-400">Leave: <strong className="tabular-nums">{activeStats.leave}</strong></span>
          </div>
        )}
      </div>

      {/* Unified Attendance Workspace */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-7 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or ID..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <select
            value={selectedSessionId}
            onChange={(e) => setSelectedSessionId(e.target.value)}
            aria-label="Filter attendance by academic session"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
          >
            {db.sessions.map((s) => (
              <option key={s.id} value={s.id}>
                Session {s.name} ({s.status})
              </option>
            ))}
          </select>

          <div>
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              aria-label="Filter by month"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          {viewMode !== 'monthly' && (
            <div>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by exact date"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          )}

          {viewMode !== 'teachers' && (
            <>
              <select
                value={classFilter}
                onChange={(e) => {
                  setClassFilter(e.target.value);
                  setSectionFilter('all');
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">All Classes</option>
                {sessionClasses.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">All Sections</option>
                {sessionSections
                  .filter((s) => classFilter === 'all' || s.classId === classFilter)
                  .map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
              </select>
            </>
          )}

          {viewMode !== 'monthly' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | AttendanceStatus)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">All Statuses</option>
              <option value="Present">Present</option>
              <option value="Absent">Absent</option>
              <option value="Late">Late</option>
              <option value="Leave">Leave</option>
            </select>
          )}
        </div>
        {viewMode === 'students' && (
          studentRows.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={<CalendarCheck className="h-6 w-6" />} title="No student attendance logs match" description="Try clearing the date or month filter." />
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
                {paginatedStudentRows.map(({ rec, stu, cls, sec }) => (
                  <div key={rec.id} className="space-y-2 p-4 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-slate-100">{stu?.fullName || '—'}</p>
                        <p className="font-mono text-[11px] text-blue-700 dark:text-blue-300">{rec.studentId}</p>
                      </div>
                      <StatusLabel status={rec.status} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>{cls?.name} · {sec?.name}</span>
                      <span className="tabular-nums">{formatDateShort(rec.date)}</span>
                    </div>
                    {rec.remarks && <p className="text-[11px] text-slate-500">Remarks: {rec.remarks}</p>}
                  </div>
                ))}
              </div>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/60">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Student ID</th>
                      <th className="px-4 py-3 font-semibold">Student Name</th>
                      <th className="px-4 py-3 font-semibold">Class & Section</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {paginatedStudentRows.map(({ rec, stu, cls, sec }) => (
                      <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3 tabular-nums whitespace-nowrap">{formatDateShort(rec.date)}</td>
                        <td className="px-4 py-3 font-mono text-blue-800 dark:text-blue-300 whitespace-nowrap">{rec.studentId}</td>
                        <td className="px-4 py-3 font-semibold">{stu?.fullName || '—'}</td>
                        <td className="px-4 py-3">{cls?.name} · {sec?.name}</td>
                        <td className="px-4 py-3"><StatusLabel status={rec.status} /></td>
                        <td className="px-4 py-3 text-slate-500">{rec.remarks || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Student Attendance Numbered Pagination Bar */}
              <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50/40 px-4 py-3 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-start">
                  <p className="tabular-nums">
                    Showing <span className="font-semibold text-slate-900 dark:text-slate-100">{studentStartRecord}–{studentEndRecord}</span> of{' '}
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{studentRows.length}</span> records
                  </p>
                  <label className="inline-flex items-center gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Rows:</span>
                    <select
                      value={studentPageSize}
                      onChange={(e) => setStudentPageSize(Number(e.target.value))}
                      aria-label="Records per page"
                      className="min-h-[32px] rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-800 focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                    </select>
                  </label>
                </div>

                <nav className="flex flex-wrap items-center justify-center gap-1 sm:justify-end" aria-label="Student attendance pagination">
                  <button
                    type="button"
                    disabled={safeStudentPage <= 1}
                    onClick={() => setStudentPage(safeStudentPage - 1)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" /> Previous
                  </button>

                  {studentPageNumbers.map((item, idx) =>
                    item === 'ellipsis' ? (
                      <span key={`ellipsis-${idx}`} className="px-1.5 text-slate-400 select-none">
                        ...
                      </span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setStudentPage(item)}
                        aria-current={item === safeStudentPage ? 'page' : undefined}
                        className={`min-h-[34px] min-w-[34px] rounded-md border px-2.5 py-1.5 font-semibold tabular-nums transition-colors ${
                          item === safeStudentPage
                            ? 'border-blue-900 bg-blue-900 text-white dark:border-blue-600 dark:bg-blue-600'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                        }`}
                      >
                        {item}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    disabled={safeStudentPage >= studentTotalPages}
                    onClick={() => setStudentPage(safeStudentPage + 1)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    Next <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </nav>
              </div>
            </>
          )
        )}

        {viewMode === 'teachers' && (
          teacherRows.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={<Eye className="h-6 w-6" />} title="No teacher attendance logs match" description="Try clearing the date or month filter." />
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
                {teacherRows.map(({ rec, teacher }) => (
                  <div key={rec.id} className="space-y-2 p-4 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-slate-100">{teacher?.fullName || '—'}</p>
                        <p className="font-mono text-[11px] text-blue-700 dark:text-blue-300">{rec.teacherId}</p>
                      </div>
                      <StatusLabel status={rec.status} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-mono tabular-nums">Check-In: {rec.checkInTime || '—'}</span>
                      <span className="tabular-nums">{formatDateShort(rec.date)}</span>
                    </div>
                    {rec.remarks && <p className="text-[11px] text-slate-500">Remarks: {rec.remarks}</p>}
                  </div>
                ))}
              </div>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/60">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Teacher ID</th>
                      <th className="px-4 py-3 font-semibold">Teacher Name</th>
                      <th className="px-4 py-3 font-semibold">Check-In</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {teacherRows.map(({ rec, teacher }) => (
                      <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3 tabular-nums whitespace-nowrap">{formatDateShort(rec.date)}</td>
                        <td className="px-4 py-3 font-mono text-blue-800 dark:text-blue-300 whitespace-nowrap">{rec.teacherId}</td>
                        <td className="px-4 py-3 font-semibold">{teacher?.fullName || '—'}</td>
                        <td className="px-4 py-3 font-mono tabular-nums">{rec.checkInTime || '—'}</td>
                        <td className="px-4 py-3"><StatusLabel status={rec.status} /></td>
                        <td className="px-4 py-3 text-slate-500">{rec.remarks || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )
        )}

        {viewMode === 'monthly' && (
          monthlySummary.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={<CalendarCheck className="h-6 w-6" />} title="No student summaries match" description="Try clearing the class, section, or search filter." />
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
                {monthlySummary.map((m) => (
                  <div key={m.enr.id} className="space-y-2.5 p-4 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-slate-100">{m.stu?.fullName}</p>
                        <p className="text-[11px] text-slate-500">
                          <span className="font-mono text-blue-700 dark:text-blue-300">{m.enr.studentId}</span> · {m.cls?.name} · {m.sec?.name}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-md bg-blue-50 px-2 py-1 font-mono text-xs font-bold tabular-nums text-blue-800 dark:bg-blue-950/40 dark:text-blue-300">
                        {m.rate}%
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5 rounded-lg bg-slate-50 p-2 text-center text-[11px] dark:bg-slate-800/50">
                      <div><span className="block text-slate-400">Days</span><strong className="font-mono">{m.total}</strong></div>
                      <div><span className="block text-emerald-600">Pres</span><strong className="font-mono">{m.present}</strong></div>
                      <div><span className="block text-red-600">Abs</span><strong className="font-mono">{m.absent}</strong></div>
                      <div><span className="block text-amber-600">Late</span><strong className="font-mono">{m.late}</strong></div>
                      <div><span className="block text-slate-500">Leave</span><strong className="font-mono">{m.leave}</strong></div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/60">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Student (ID)</th>
                      <th className="px-4 py-3 font-semibold">Class & Section</th>
                      <th className="px-4 py-3 text-right font-semibold">Logged Days</th>
                      <th className="px-4 py-3 text-right font-semibold">Present</th>
                      <th className="px-4 py-3 text-right font-semibold">Absent</th>
                      <th className="px-4 py-3 text-right font-semibold">Late</th>
                      <th className="px-4 py-3 text-right font-semibold">Leave</th>
                      <th className="px-4 py-3 text-right font-semibold">Attendance %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {monthlySummary.map((m) => (
                      <tr key={m.enr.id}>
                        <td className="px-4 py-3 font-semibold">{m.stu?.fullName} <span className="font-mono text-slate-500">({m.enr.studentId})</span></td>
                        <td className="px-4 py-3">{m.cls?.name} · {m.sec?.name}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{m.total}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{m.present}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-red-700 dark:text-red-400">{m.absent}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">{m.late}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{m.leave}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">{m.rate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )
        )}
      </div>

      <PrintPreviewModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        title={`Attendance Report (${viewMode.toUpperCase()}) — Session ${selectedSession.name}`}
      >
        {viewMode === 'teachers' ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b-2 border-slate-300 bg-slate-100">
                  <th className="p-2 whitespace-nowrap">Date</th>
                  <th className="p-2 whitespace-nowrap">Teacher ID</th>
                  <th className="p-2">Teacher Name</th>
                  <th className="p-2 whitespace-nowrap">Check-In</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {teacherRows.map(({ rec, teacher }) => (
                  <tr key={rec.id} className="border-b border-slate-200">
                    <td className="p-2 tabular-nums whitespace-nowrap">{formatDateShort(rec.date)}</td>
                    <td className="p-2 font-mono whitespace-nowrap">{rec.teacherId}</td>
                    <td className="p-2 font-semibold">{teacher?.fullName}</td>
                    <td className="p-2 font-mono">{rec.checkInTime || '—'}</td>
                    <td className="p-2">{rec.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b-2 border-slate-300 bg-slate-100">
                  <th className="p-2 whitespace-nowrap">Date</th>
                  <th className="p-2 whitespace-nowrap">Student ID</th>
                  <th className="p-2">Name</th>
                  <th className="p-2">Class & Section</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {studentRows.map(({ rec, stu, cls, sec }) => (
                  <tr key={rec.id} className="border-b border-slate-200">
                    <td className="p-2 tabular-nums whitespace-nowrap">{formatDateShort(rec.date)}</td>
                    <td className="p-2 font-mono whitespace-nowrap">{rec.studentId}</td>
                    <td className="p-2 font-semibold">{stu?.fullName}</td>
                    <td className="p-2">{cls?.name} · {sec?.name}</td>
                    <td className="p-2">{rec.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PrintPreviewModal>
    </div>
  );
};
