import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useSchool } from '../context/SchoolContext';
import { formatCurrency } from '../utils/exportPrint';

export const DashboardPage: React.FC = () => {
  const { db, selectedSession, selectedSessionId } = useSchool();

  const stats = useMemo(() => {
    const sessionEnrollments = db.enrollments.filter((e) => {
      if (e.sessionId !== selectedSessionId) return false;
      const stu = db.students.find((s) => s.id === e.studentId);
      return stu?.status !== 'Left';
    });
    const sessionClasses = db.classes.filter((c) => c.sessionId === selectedSessionId);
    const sessionChallans = db.feeChallans.filter((c) => c.sessionId === selectedSessionId);
    const sessionStuAtt = db.studentAttendance.filter((a) => a.sessionId === selectedSessionId);

    // Latest available attendance date in selected session (Today's Attendance)
    const latestAttDate = sessionStuAtt.reduce((latest, rec) => (rec.date > latest ? rec.date : latest), '');
    const todayRecords = latestAttDate ? sessionStuAtt.filter((a) => a.date === latestAttDate) : [];
    const todayPresentOrLate = todayRecords.filter((a) => a.status === 'Present' || a.status === 'Late').length;
    const todayAttRate = todayRecords.length > 0 ? Math.round((todayPresentOrLate / todayRecords.length) * 100) : 0;

    // Overall Student Attendance breakdown for selected session
    const stuPresent = sessionStuAtt.filter((a) => a.status === 'Present').length;
    const stuLate = sessionStuAtt.filter((a) => a.status === 'Late').length;
    const stuAbsent = sessionStuAtt.filter((a) => a.status === 'Absent').length;
    const stuLeave = sessionStuAtt.filter((a) => a.status === 'Leave').length;
    const stuTotalLogs = sessionStuAtt.length;
    const stuAttRate = stuTotalLogs > 0 ? Math.round(((stuPresent + stuLate) / stuTotalLogs) * 100) : 0;

    // Fee summary & monthly grouping
    const totalFeeExpected = sessionChallans.reduce((sum, c) => sum + c.totalAmount, 0);
    const totalFeeCollected = sessionChallans.reduce((sum, c) => sum + c.paidAmount, 0);
    const totalFeePending = Math.max(0, totalFeeExpected - totalFeeCollected);
    const feeCollectionPct = totalFeeExpected > 0 ? Math.round((totalFeeCollected / totalFeeExpected) * 100) : 0;

    const monthlyMap = new Map<string, { month: string; billed: number; collected: number; pending: number }>();
    sessionChallans.forEach((ch) => {
      const existing = monthlyMap.get(ch.month) || { month: ch.month, billed: 0, collected: 0, pending: 0 };
      existing.billed += ch.totalAmount;
      existing.collected += ch.paidAmount;
      existing.pending = Math.max(0, existing.billed - existing.collected);
      monthlyMap.set(ch.month, existing);
    });
    const monthlyFees = Array.from(monthlyMap.values());

    return {
      totalStudents: sessionEnrollments.length,
      totalTeachers: db.teachers.length,
      totalParents: db.parents.filter((p) => (p.status || 'Active') === 'Active').length,
      totalClasses: sessionClasses.length,
      todayAttRate,
      stuAttRate,
      stuPresent,
      stuLate,
      stuAbsent,
      stuLeave,
      stuTotalLogs,
      totalFeeExpected,
      totalFeeCollected,
      totalFeePending,
      feeCollectionPct,
      monthlyFees,
    };
  }, [db, selectedSessionId]);

  const currency = db.settings.feeSettings.currencySymbol;
  const maxMonthlyBilled = Math.max(1, ...stats.monthlyFees.map((m) => m.billed));

  const summaryCards = [
    { label: 'Total Students', value: stats.totalStudents },
    { label: 'Total Teachers', value: stats.totalTeachers },
    { label: 'Total Parents', value: stats.totalParents },
    { label: 'Total Classes', value: stats.totalClasses },
    { label: "Today's Attendance", value: `${stats.todayAttRate}%`, accent: 'text-blue-900 dark:text-blue-300' },
    { label: 'Pending Fees', value: formatCurrency(stats.totalFeePending, currency), accent: 'text-red-700 dark:text-red-400' },
  ];

  const attendanceBreakdown = [
    { label: 'Present', count: stats.stuPresent, color: 'bg-blue-900 dark:bg-blue-600' },
    { label: 'Late', count: stats.stuLate, color: 'bg-amber-500' },
    { label: 'Absent', count: stats.stuAbsent, color: 'bg-red-600' },
    { label: 'Leave', count: stats.stuLeave, color: 'bg-slate-400 dark:bg-slate-600' },
  ];

  return (
    <div className="space-y-4">
      {/* A. 6 Compact Summary Statistics Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {summaryCards.map((card) => (
          <div
            key={card.label}
            className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</p>
            <p className={`mt-1 text-xl font-bold tabular-nums ${card.accent || 'text-slate-900 dark:text-slate-100'}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* B. Two Compact Charts Side by Side on Desktop */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Student Attendance Overview */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Student Attendance Overview</h3>
            <span className="font-mono text-sm font-bold tabular-nums text-blue-900 dark:text-blue-300">
              {stats.stuAttRate}%
            </span>
          </div>

          <div className="mt-3.5 space-y-2.5">
            {stats.stuTotalLogs === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No student attendance records for {selectedSession.name}.</p>
            ) : (
              attendanceBreakdown.map((item) => {
                const pct = Math.round((item.count / stats.stuTotalLogs) * 100);
                return (
                  <div key={item.label} className="flex items-center gap-3">
                    <span className="w-14 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                      {item.label}
                    </span>
                    <div className="h-3.5 flex-1 overflow-hidden rounded-sm bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full ${item.color}`}
                        style={{ width: `${Math.max(item.count > 0 ? 3 : 0, pct)}%` }}
                      />
                    </div>
                    <span className="w-16 shrink-0 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Monthly Fee Collection Overview */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Monthly Fee Collection Overview</h3>
            <span className="font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {stats.feeCollectionPct}%
            </span>
          </div>

          <div className="mt-3.5 space-y-3">
            {stats.monthlyFees.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No fee challans issued for {selectedSession.name}.</p>
            ) : (
              <>
                {stats.monthlyFees.map((m) => {
                  const collectedWidth = Math.round((m.collected / maxMonthlyBilled) * 100);
                  const pendingWidth = Math.round((m.pending / maxMonthlyBilled) * 100);
                  return (
                    <div key={m.month} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700 dark:text-slate-300">{m.month}</span>
                        <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {formatCurrency(m.collected, currency)} / {formatCurrency(m.billed, currency)}
                        </span>
                      </div>
                      <div className="flex h-3.5 w-full overflow-hidden rounded-sm bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full bg-blue-900 dark:bg-blue-600"
                          style={{ width: `${collectedWidth}%` }}
                          title={`Collected: ${formatCurrency(m.collected, currency)}`}
                        />
                        <div
                          className="h-full bg-red-200 dark:bg-red-900/70"
                          style={{ width: `${pendingWidth}%` }}
                          title={`Pending: ${formatCurrency(m.pending, currency)}`}
                        />
                      </div>
                    </div>
                  );
                })}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] dark:border-slate-800">
                  <div className="flex items-center gap-4 text-slate-600 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-xs bg-blue-900 dark:bg-blue-600" />
                      Collected ({formatCurrency(stats.totalFeeCollected, currency)})
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-xs bg-red-200 dark:bg-red-900/70" />
                      Pending ({formatCurrency(stats.totalFeePending, currency)})
                    </span>
                  </div>
                  <Link to="/fees" className="font-semibold text-blue-900 hover:underline dark:text-blue-400">
                    Fee Ledger →
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* C. Recent Activities (Latest 5 Only) */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Recent Activities</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
              <tr>
                <th className="px-4 py-2 font-semibold">Activity</th>
                <th className="px-4 py-2 font-semibold">Module</th>
                <th className="px-4 py-2 text-right font-semibold whitespace-nowrap">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {db.activityLogs.slice(0, 5).map((act) => (
                <tr key={act.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="px-4 py-2 font-medium text-slate-800 dark:text-slate-200">{act.action}</td>
                  <td className="px-4 py-2 text-slate-500 whitespace-nowrap dark:text-slate-400">{act.module}</td>
                  <td className="px-4 py-2 text-right font-mono text-[11px] tabular-nums text-slate-500 whitespace-nowrap dark:text-slate-400">
                    {act.timestamp}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
