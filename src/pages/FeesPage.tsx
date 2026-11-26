import React, { useMemo, useState } from 'react';
import { CreditCard, Download, Eye, Plus, Printer, Receipt, Search } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useToast } from '../context/ToastContext';
import { FeeChallan, FeeStatus } from '../types/school';
import { exportToCsv, formatCurrency, formatDateShort } from '../utils/exportPrint';
import { EmptyState, Modal, PrintPreviewModal, StatusLabel } from '../components/ui/CommonUI';

export const FeesPage: React.FC = () => {
  const {
    db,
    selectedSession,
    selectedSessionId,
    isSelectedSessionReadOnly,
    saveFeeStructure,
    generateFeeChallan,
    recordFeePayment,
    updateChallanAdjustments,
  } = useSchool();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'challans' | 'structures'>('challans');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | FeeStatus>('all');
  const [classFilter, setClassFilter] = useState('all');

  // Modals
  const [structureModalOpen, setStructureModalOpen] = useState(false);
  const [challanModalOpen, setChallanModalOpen] = useState(false);
  const [paymentChallan, setPaymentChallan] = useState<FeeChallan | null>(null);
  const [detailChallan, setDetailChallan] = useState<FeeChallan | null>(null);
  const [printChallan, setPrintChallan] = useState<FeeChallan | null>(null);
  const [printReceipt, setPrintReceipt] = useState<FeeChallan | null>(null);

  // Structure Form State
  const [fsClassId, setFsClassId] = useState('');
  const [fsTuition, setFsTuition] = useState(7500);
  const [fsAdmission, setFsAdmission] = useState(6000);
  const [fsExam, setFsExam] = useState(1800);
  const [fsLibrary, setFsLibrary] = useState(500);
  const [fsSportsLab, setFsSportsLab] = useState(900);
  const [fsDueDay, setFsDueDay] = useState(10);

  // Generate Challan State
  const [chStudentId, setChStudentId] = useState('');
  const [chMonth, setChMonth] = useState('December 2025');
  const [chDueDate, setChDueDate] = useState('2025-12-10');
  const [chDiscount, setChDiscount] = useState(0);
  const [chFine, setChFine] = useState(0);

  // Record Payment State
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<'Cash' | 'Bank Transfer' | 'Online' | 'Cheque'>('Bank Transfer');
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payNote, setPayNote] = useState('');
  const [adjDiscount, setAdjDiscount] = useState(0);
  const [adjFine, setAdjFine] = useState(0);

  const sessionClasses = useMemo(
    () => db.classes.filter((c) => c.sessionId === selectedSessionId).sort((a, b) => a.numericLevel - b.numericLevel),
    [db.classes, selectedSessionId]
  );

  const sessionEnrollments = useMemo(
    () => db.enrollments.filter((e) => e.sessionId === selectedSessionId),
    [db.enrollments, selectedSessionId]
  );

  const sessionChallans = useMemo(() => {
    return db.feeChallans
      .filter((c) => c.sessionId === selectedSessionId)
      .filter((c) => statusFilter === 'all' || c.status === statusFilter)
      .filter((c) => classFilter === 'all' || c.classId === classFilter)
      .map((c) => {
        const stu = db.students.find((s) => s.id === c.studentId);
        const cls = db.classes.find((cl) => cl.id === c.classId);
        const sec = db.sections.find((s) => s.id === c.sectionId);
        return { challan: c, stu, cls, sec };
      })
      .filter(({ challan, stu }) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
          challan.challanNumber.toLowerCase().includes(q) ||
          challan.studentId.toLowerCase().includes(q) ||
          (stu?.fullName || '').toLowerCase().includes(q) ||
          challan.month.toLowerCase().includes(q)
        );
      });
  }, [db.feeChallans, db.students, db.classes, db.sections, selectedSessionId, statusFilter, classFilter, search]);

  const overview = useMemo(() => {
    const all = db.feeChallans.filter((c) => c.sessionId === selectedSessionId);
    const billed = all.reduce((s, c) => s + c.totalAmount, 0);
    const collected = all.reduce((s, c) => s + c.paidAmount, 0);
    const pending = Math.max(0, billed - collected);
    return {
      billed,
      collected,
      pending,
      paidCount: all.filter((c) => c.status === 'Paid').length,
      partialCount: all.filter((c) => c.status === 'Partial').length,
      unpaidCount: all.filter((c) => c.status === 'Unpaid' || c.status === 'Pending').length,
    };
  }, [db.feeChallans, selectedSessionId]);

  const currency = db.settings.feeSettings.currencySymbol;

  const openStructureModal = (existingClassId?: string) => {
    const cid = existingClassId || sessionClasses[0]?.id || '';
    const existing = db.feeStructures.find((f) => f.sessionId === selectedSessionId && f.classId === cid);
    setFsClassId(cid);
    setFsTuition(existing?.tuitionFee || 7500);
    setFsAdmission(existing?.admissionFee || 6000);
    setFsExam(existing?.examFee || 1800);
    setFsLibrary(existing?.libraryFee || 500);
    setFsSportsLab(existing?.sportsLabFee || 900);
    setFsDueDay(existing?.dueDayOfMonth || 10);
    setStructureModalOpen(true);
  };

  const handleSaveStructure = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fsClassId) return;
    const res = saveFeeStructure({
      sessionId: selectedSessionId,
      classId: fsClassId,
      tuitionFee: Number(fsTuition),
      admissionFee: Number(fsAdmission),
      examFee: Number(fsExam),
      libraryFee: Number(fsLibrary),
      sportsLabFee: Number(fsSportsLab),
      dueDayOfMonth: Number(fsDueDay),
    });
    showToast(res.ok ? 'success' : 'error', 'Fee Structure', res.message);
    if (res.ok) setStructureModalOpen(false);
  };

  const openChallanModal = () => {
    setChStudentId(sessionEnrollments[0]?.studentId || '');
    setChMonth('December 2025');
    setChDueDate('2025-12-10');
    setChDiscount(0);
    setChFine(0);
    setChallanModalOpen(true);
  };

  const handleGenerateChallan = (e: React.FormEvent) => {
    e.preventDefault();
    const enr = sessionEnrollments.find((en) => en.studentId === chStudentId);
    if (!enr) {
      showToast('error', 'Error', 'Student enrollment not found.');
      return;
    }
    const struct = db.feeStructures.find((f) => f.sessionId === selectedSessionId && f.classId === enr.classId);
    const cls = db.classes.find((c) => c.id === enr.classId);
    const tuitionAmount = struct?.tuitionFee || cls?.monthlyFee || 7000;
    const otherCharges = (struct?.libraryFee || 500) + (struct?.sportsLabFee || 800);
    const totalAmount = Math.max(0, tuitionAmount + otherCharges - Number(chDiscount) + Number(chFine));

    const res = generateFeeChallan({
      sessionId: selectedSessionId,
      studentId: enr.studentId,
      classId: enr.classId,
      sectionId: enr.sectionId,
      month: chMonth.trim(),
      issueDate: new Date().toISOString().slice(0, 10),
      dueDate: chDueDate,
      tuitionAmount,
      otherCharges,
      discount: Number(chDiscount) || 0,
      fine: Number(chFine) || 0,
      totalAmount,
    });
    showToast(res.ok ? 'success' : 'error', 'Fee Challan', res.message);
    if (res.ok) setChallanModalOpen(false);
  };

  const openPaymentModal = (c: FeeChallan) => {
    setPaymentChallan(c);
    setPayAmount(Math.max(0, c.totalAmount - c.paidAmount));
    setPayMethod('Bank Transfer');
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayNote('');
    setAdjDiscount(c.discount);
    setAdjFine(c.fine);
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentChallan) return;
    const res = recordFeePayment(paymentChallan.id, {
      amount: Number(payAmount),
      date: payDate,
      method: payMethod,
      note: payNote.trim() || undefined,
    });
    showToast(res.ok ? 'success' : 'error', 'Payment', res.message);
    if (res.ok) setPaymentChallan(null);
  };

  const handleExportFees = () => {
    exportToCsv(
      `master_school_fees_${selectedSession.name}.csv`,
      ['Challan No', 'Student ID', 'Student Name', 'Class', 'Month', 'Total Amount', 'Paid Amount', 'Balance', 'Status'],
      sessionChallans.map(({ challan, stu, cls }) => [
        challan.challanNumber,
        challan.studentId,
        stu?.fullName || '',
        cls?.name || '',
        challan.month,
        challan.totalAmount,
        challan.paidAmount,
        challan.totalAmount - challan.paidAmount,
        challan.status,
      ])
    );
    showToast('success', 'Fee Report Exported', 'Fee ledger exported to CSV.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Fees Management</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Session-isolated fee structures, monthly challans, partial payments, and receipts · {selectedSession.name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportFees}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" /> Export Report
          </button>
          <button
            type="button"
            disabled={isSelectedSessionReadOnly}
            onClick={() => openStructureModal()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Edit Fee Structure
          </button>
          <button
            type="button"
            disabled={isSelectedSessionReadOnly || sessionEnrollments.length === 0}
            onClick={openChallanModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-40"
          >
            <Plus className="h-4 w-4" /> Generate Fee Challan
          </button>
        </div>
      </div>

      {/* Unified Financial Overview Ledger Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        <div className="p-4">
          <p className="text-xs text-slate-500">Total Billed ({selectedSession.name})</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">{formatCurrency(overview.billed, currency)}</p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500">Collected Revenue</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatCurrency(overview.collected, currency)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500">Pending / Unpaid Balance</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-red-700 dark:text-red-400">
            {formatCurrency(overview.pending, currency)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500">Challan Status Count</p>
          <p className="mt-2 text-xs font-semibold tabular-nums">
            <span className="text-emerald-700 dark:text-emerald-400">{overview.paidCount} Paid</span> ·{' '}
            <span className="text-amber-700 dark:text-amber-400">{overview.partialCount} Partial</span> ·{' '}
            <span className="text-red-700 dark:text-red-400">{overview.unpaidCount} Due</span>
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 w-full sm:w-fit dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('challans')}
          className={`min-h-[34px] flex-1 sm:flex-none rounded-md px-3.5 py-1.5 text-xs font-semibold ${
            activeTab === 'challans' ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-700 dark:text-white' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Student Fee Challans & Payments
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('structures')}
          className={`min-h-[34px] flex-1 sm:flex-none rounded-md px-3.5 py-1.5 text-xs font-semibold ${
            activeTab === 'structures' ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-700 dark:text-white' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Class Fee Structures
        </button>
      </div>

      {activeTab === 'challans' ? (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search challan #, student name, or month..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">All Classes</option>
              {sessionClasses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | FeeStatus)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">All Fee Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Partial">Partial</option>
              <option value="Pending">Pending</option>
              <option value="Unpaid">Unpaid</option>
            </select>
          </div>
          {sessionChallans.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<CreditCard className="h-6 w-6" />}
                  title="No fee challans found"
                  description="Generate a student fee challan or adjust your filters."
                />
              </div>
            ) : (
              <>
                {/* Mobile Challan Cards */}
                <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
                  {sessionChallans.map(({ challan, stu, cls, sec }) => {
                    const balance = Math.max(0, challan.totalAmount - challan.paidAmount);
                    return (
                      <div key={challan.id} className="space-y-3 p-4 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-mono text-[11px] font-semibold text-blue-800 dark:text-blue-300">{challan.challanNumber}</p>
                            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{stu?.fullName}</p>
                            <p className="text-[11px] text-slate-500">
                              {challan.studentId} · {cls?.name} {sec?.name} · {challan.month}
                            </p>
                          </div>
                          <StatusLabel status={challan.status} />
                        </div>

                        <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center dark:bg-slate-800/50">
                          <div>
                            <p className="text-[10px] text-slate-500">Total</p>
                            <p className="font-mono font-semibold tabular-nums">{formatCurrency(challan.totalAmount, currency)}</p>
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-500">Paid</p>
                            <p className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">{formatCurrency(challan.paidAmount, currency)}</p>
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-500">Balance</p>
                            <p className="font-mono font-bold tabular-nums text-red-700 dark:text-red-400">{formatCurrency(balance, currency)}</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {!isSelectedSessionReadOnly && balance > 0 && (
                            <button
                              type="button"
                              onClick={() => openPaymentModal(challan)}
                              className="flex min-h-[36px] flex-1 items-center justify-center rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-950"
                            >
                              Pay
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDetailChallan(challan)}
                            className="flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700"
                          >
                            <Eye className="h-3.5 w-3.5" /> History
                          </button>
                          <button
                            type="button"
                            onClick={() => setPrintChallan(challan)}
                            className="flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700"
                          >
                            <Printer className="h-3.5 w-3.5" /> Challan
                          </button>
                          {challan.payments.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setPrintReceipt(challan)}
                              className="flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-slate-700 dark:text-emerald-400"
                            >
                              <Receipt className="h-3.5 w-3.5" /> Receipt
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop / Tablet Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Challan #</th>
                        <th className="px-4 py-3 font-semibold">Student</th>
                        <th className="px-4 py-3 font-semibold">Month · Due</th>
                        <th className="px-4 py-3 text-right font-semibold">Net Total</th>
                        <th className="px-4 py-3 text-right font-semibold">Paid</th>
                        <th className="px-4 py-3 text-right font-semibold">Balance</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {sessionChallans.map(({ challan, stu, cls, sec }) => {
                        const balance = Math.max(0, challan.totalAmount - challan.paidAmount);
                        return (
                          <tr key={challan.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                            <td className="px-4 py-3 font-mono font-semibold text-blue-800 dark:text-blue-300">
                              {challan.challanNumber}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-slate-900 dark:text-slate-100">{stu?.fullName}</p>
                              <p className="text-[11px] text-slate-500">
                                {challan.studentId} · {cls?.name} {sec?.name}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium">{challan.month}</p>
                              <p className="text-[11px] tabular-nums text-slate-500">Due {formatDateShort(challan.dueDate)}</p>
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              {formatCurrency(challan.totalAmount, currency)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                              {formatCurrency(challan.paidAmount, currency)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-red-700 dark:text-red-400">
                              {formatCurrency(balance, currency)}
                            </td>
                            <td className="px-4 py-3">
                              <StatusLabel status={challan.status} />
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                {!isSelectedSessionReadOnly && balance > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => openPaymentModal(challan)}
                                    className="rounded-md bg-blue-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-950"
                                  >
                                    Pay
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setDetailChallan(challan)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold hover:bg-slate-100 dark:border-slate-700"
                                >
                                  <Eye className="h-3 w-3" /> History
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPrintChallan(challan)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold hover:bg-slate-100 dark:border-slate-700"
                                >
                                  <Printer className="h-3 w-3" /> Challan
                                </button>
                                {challan.payments.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setPrintReceipt(challan)}
                                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-slate-700 dark:text-emerald-400"
                                  >
                                    <Receipt className="h-3 w-3" /> Receipt
                                  </button>
                                )}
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
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {/* Mobile Fee Structure Cards */}
          <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
            {sessionClasses.map((cls) => {
              const fs = db.feeStructures.find((f) => f.sessionId === selectedSessionId && f.classId === cls.id);
              const recurring = (fs?.tuitionFee || cls.monthlyFee) + (fs?.libraryFee || 0) + (fs?.sportsLabFee || 0);
              return (
                <div key={cls.id} className="space-y-2.5 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{cls.name}</span>
                    <button
                      type="button"
                      disabled={isSelectedSessionReadOnly}
                      onClick={() => openStructureModal(cls.id)}
                      className="rounded-lg border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-40 dark:border-blue-800 dark:text-blue-400"
                    >
                      Configure
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px] dark:bg-slate-800/50">
                    <div>Tuition: <strong className="font-mono">{formatCurrency(fs?.tuitionFee || cls.monthlyFee, currency)}</strong></div>
                    <div>Admission: <strong className="font-mono">{formatCurrency(fs?.admissionFee || 0, currency)}</strong></div>
                    <div>Exam: <strong className="font-mono">{formatCurrency(fs?.examFee || 0, currency)}</strong></div>
                    <div>Recurring: <strong className="font-mono text-blue-700 dark:text-blue-300">{formatCurrency(recurring, currency)}</strong></div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop / Tablet Fee Structures Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-3 font-semibold">Class ({selectedSession.name})</th>
                  <th className="px-4 py-3 text-right font-semibold">Tuition Fee</th>
                  <th className="px-4 py-3 text-right font-semibold">Admission Fee</th>
                  <th className="px-4 py-3 text-right font-semibold">Exam Fee</th>
                  <th className="px-4 py-3 text-right font-semibold">Library & Lab</th>
                  <th className="px-4 py-3 text-right font-semibold">Monthly Recurring</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sessionClasses.map((cls) => {
                  const fs = db.feeStructures.find((f) => f.sessionId === selectedSessionId && f.classId === cls.id);
                  const recurring = (fs?.tuitionFee || cls.monthlyFee) + (fs?.libraryFee || 0) + (fs?.sportsLabFee || 0);
                  return (
                    <tr key={cls.id}>
                      <td className="px-4 py-3 font-semibold">{cls.name}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency(fs?.tuitionFee || cls.monthlyFee, currency)}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency(fs?.admissionFee || 0, currency)}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency(fs?.examFee || 0, currency)}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency((fs?.libraryFee || 0) + (fs?.sportsLabFee || 0), currency)}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">{formatCurrency(recurring, currency)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={isSelectedSessionReadOnly}
                          onClick={() => openStructureModal(cls.id)}
                          className="text-xs font-semibold text-blue-700 hover:underline disabled:opacity-40 dark:text-blue-400"
                        >
                          Configure
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Fee Structure Modal */}
      <Modal open={structureModalOpen} onClose={() => setStructureModalOpen(false)} title={`Configure Fee Structure (${selectedSession.name})`}>
        <form onSubmit={handleSaveStructure} className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block font-semibold">Class</label>
            <select
              value={fsClassId}
              onChange={(e) => {
                const cid = e.target.value;
                setFsClassId(cid);
                const ex = db.feeStructures.find((f) => f.sessionId === selectedSessionId && f.classId === cid);
                if (ex) {
                  setFsTuition(ex.tuitionFee);
                  setFsAdmission(ex.admissionFee);
                  setFsExam(ex.examFee);
                  setFsLibrary(ex.libraryFee);
                  setFsSportsLab(ex.sportsLabFee);
                  setFsDueDay(ex.dueDayOfMonth);
                }
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            >
              {sessionClasses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">Monthly Tuition Fee</label>
            <input type="number" min={0} value={fsTuition} onChange={(e) => setFsTuition(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Admission Fee</label>
            <input type="number" min={0} value={fsAdmission} onChange={(e) => setFsAdmission(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Exam Fee</label>
            <input type="number" min={0} value={fsExam} onChange={(e) => setFsExam(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Library Fee</label>
            <input type="number" min={0} value={fsLibrary} onChange={(e) => setFsLibrary(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Sports & Lab Fee</label>
            <input type="number" min={0} value={fsSportsLab} onChange={(e) => setFsSportsLab(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Monthly Due Day</label>
            <input type="number" min={1} max={28} value={fsDueDay} onChange={(e) => setFsDueDay(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" onClick={() => setStructureModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 font-semibold">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2 font-semibold text-white hover:bg-blue-950">Save Fee Structure</button>
          </div>
        </form>
      </Modal>

      {/* Generate Fee Challan Modal */}
      <Modal open={challanModalOpen} onClose={() => setChallanModalOpen(false)} title={`Generate Fee Challan (${selectedSession.name})`} maxWidth="max-w-lg">
        <form onSubmit={handleGenerateChallan} className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block font-semibold">Student *</label>
            <select value={chStudentId} onChange={(e) => setChStudentId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
              {sessionEnrollments.map((enr) => {
                const stu = db.students.find((s) => s.id === enr.studentId);
                const cls = db.classes.find((c) => c.id === enr.classId);
                return (
                  <option key={enr.id} value={enr.studentId}>
                    {stu?.fullName} ({enr.studentId}) — {cls?.name}
                  </option>
                );
              })}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">Billing Month *</label>
              <input type="text" required value={chMonth} onChange={(e) => setChMonth(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Due Date *</label>
              <input type="date" required value={chDueDate} onChange={(e) => setChDueDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Discount</label>
              <input type="number" min={0} value={chDiscount} onChange={(e) => setChDiscount(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Fine / Arrears</label>
              <input type="number" min={0} value={chFine} onChange={(e) => setChFine(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800" />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" onClick={() => setChallanModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 font-semibold">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2 font-semibold text-white hover:bg-blue-950">Issue Challan</button>
          </div>
        </form>
      </Modal>

      {/* Record Payment & Adjustments Modal */}
      <Modal
        open={Boolean(paymentChallan)}
        onClose={() => setPaymentChallan(null)}
        title={paymentChallan ? `Record Fee Payment — ${paymentChallan.challanNumber}` : ''}
        maxWidth="max-w-lg"
      >
        {paymentChallan && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div><span className="text-slate-500">Total:</span> <strong className="font-mono">{formatCurrency(paymentChallan.totalAmount, currency)}</strong></div>
              <div><span className="text-slate-500">Paid:</span> <strong className="font-mono text-emerald-700">{formatCurrency(paymentChallan.paidAmount, currency)}</strong></div>
              <div><span className="text-slate-500">Balance:</span> <strong className="font-mono text-red-700">{formatCurrency(paymentChallan.totalAmount - paymentChallan.paidAmount, currency)}</strong></div>
            </div>

            {/* Discount / Fine Adjustment */}
            <div className="grid grid-cols-1 items-end gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-3 dark:border-slate-800">
              <div>
                <label className="mb-1 block font-semibold">Discount</label>
                <input type="number" min={0} value={adjDiscount} onChange={(e) => setAdjDiscount(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Fine</label>
                <input type="number" min={0} value={adjFine} onChange={(e) => setAdjFine(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <button
                type="button"
                onClick={() => {
                  const res = updateChallanAdjustments(paymentChallan.id, adjDiscount, adjFine);
                  showToast(res.ok ? 'success' : 'error', 'Adjustment', res.message);
                  const updated = db.feeChallans.find((c) => c.id === paymentChallan.id);
                  if (updated) setPaymentChallan(updated);
                }}
                className="min-h-[34px] rounded-lg border border-slate-300 px-3 py-1.5 font-semibold hover:bg-slate-50 dark:border-slate-700"
              >
                Update Discount/Fine
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">Payment Amount *</label>
                  <input type="number" min={1} max={paymentChallan.totalAmount - paymentChallan.paidAmount} required value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Method</label>
                  <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as 'Cash' | 'Bank Transfer' | 'Online' | 'Cheque')} className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cash">Cash</option>
                    <option value="Online">Online</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">Payment Date</label>
                  <input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Note</label>
                  <input type="text" value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="Optional reference" className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button type="button" onClick={() => setPaymentChallan(null)} className="rounded-lg border border-slate-200 px-4 py-2 font-semibold">Cancel</button>
                <button type="submit" className="rounded-lg bg-emerald-700 px-5 py-2 font-semibold text-white hover:bg-emerald-800">Record Payment</button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      {/* Challan Payment History Modal */}
      <Modal
        open={Boolean(detailChallan)}
        onClose={() => setDetailChallan(null)}
        title={detailChallan ? `Payment History — ${detailChallan.challanNumber}` : ''}
      >
        {detailChallan && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-2 dark:border-slate-800">
              <div>Tuition: <strong className="font-mono">{formatCurrency(detailChallan.tuitionAmount, currency)}</strong></div>
              <div>Other Charges: <strong className="font-mono">{formatCurrency(detailChallan.otherCharges, currency)}</strong></div>
              <div>Discount: <strong className="font-mono text-emerald-700">-{formatCurrency(detailChallan.discount, currency)}</strong></div>
              <div>Fine: <strong className="font-mono text-red-700">+{formatCurrency(detailChallan.fine, currency)}</strong></div>
            </div>
            {detailChallan.payments.length === 0 ? (
              <p className="text-slate-500">No payments recorded against this challan yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-left">
                  <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                    <tr>
                      <th className="px-3 py-2">Receipt #</th>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Method</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {detailChallan.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="px-3 py-2 font-mono font-semibold">{p.receiptNumber}</td>
                        <td className="px-3 py-2 tabular-nums">{formatDateShort(p.date)}</td>
                        <td className="px-3 py-2">{p.method}</td>
                        <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">{formatCurrency(p.amount, currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Printable Fee Challan */}
      <PrintPreviewModal
        open={Boolean(printChallan)}
        onClose={() => setPrintChallan(null)}
        title={`Fee Challan — ${printChallan?.challanNumber || ''}`}
      >
        {printChallan && (() => {
          const stu = db.students.find((s) => s.id === printChallan.studentId);
          const cls = db.classes.find((c) => c.id === printChallan.classId);
          const sec = db.sections.find((s) => s.id === printChallan.sectionId);
          const par = stu ? db.parents.find((p) => p.id === stu.parentId) : undefined;
          return (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-2.5 rounded border border-slate-300 p-4 sm:grid-cols-2">
                <div><strong>Challan Number:</strong> <span className="font-mono">{printChallan.challanNumber}</span></div>
                <div><strong>Academic Session:</strong> {selectedSession.name}</div>
                <div><strong>Student Name:</strong> {stu?.fullName} ({printChallan.studentId})</div>
                <div><strong>Class & Section:</strong> {cls?.name} · {sec?.name}</div>
                <div><strong>Parent:</strong> {par?.fullName || '—'}</div>
                <div><strong>Billing Month:</strong> {printChallan.month} (Due: {formatDateShort(printChallan.dueDate)})</div>
              </div>
              <table className="w-full border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 p-2 text-left">Fee Head</th>
                    <th className="border border-slate-300 p-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td className="border border-slate-300 p-2">Monthly Tuition Fee</td><td className="border border-slate-300 p-2 text-right font-mono">{formatCurrency(printChallan.tuitionAmount, currency)}</td></tr>
                  <tr><td className="border border-slate-300 p-2">Library, Sports & Lab Charges</td><td className="border border-slate-300 p-2 text-right font-mono">{formatCurrency(printChallan.otherCharges, currency)}</td></tr>
                  <tr><td className="border border-slate-300 p-2">Concession / Discount</td><td className="border border-slate-300 p-2 text-right font-mono">-{formatCurrency(printChallan.discount, currency)}</td></tr>
                  <tr><td className="border border-slate-300 p-2">Late Fee / Fine</td><td className="border border-slate-300 p-2 text-right font-mono">+{formatCurrency(printChallan.fine, currency)}</td></tr>
                  <tr className="bg-slate-50 font-bold"><td className="border border-slate-300 p-2">Total Payable</td><td className="border border-slate-300 p-2 text-right font-mono">{formatCurrency(printChallan.totalAmount, currency)}</td></tr>
                  <tr><td className="border border-slate-300 p-2">Amount Paid</td><td className="border border-slate-300 p-2 text-right font-mono">{formatCurrency(printChallan.paidAmount, currency)}</td></tr>
                  <tr className="font-bold text-red-700"><td className="border border-slate-300 p-2">Remaining Balance</td><td className="border border-slate-300 p-2 text-right font-mono">{formatCurrency(printChallan.totalAmount - printChallan.paidAmount, currency)}</td></tr>
                </tbody>
              </table>
            </div>
          );
        })()}
      </PrintPreviewModal>

      {/* Printable Payment Receipt */}
      <PrintPreviewModal
        open={Boolean(printReceipt)}
        onClose={() => setPrintReceipt(null)}
        title={`Official Fee Payment Receipt — ${printReceipt?.challanNumber || ''}`}
      >
        {printReceipt && (() => {
          const stu = db.students.find((s) => s.id === printReceipt.studentId);
          const cls = db.classes.find((c) => c.id === printReceipt.classId);
          return (
            <div className="space-y-4 text-xs">
              <p><strong>Student:</strong> {stu?.fullName} ({printReceipt.studentId}) · {cls?.name} · Billing Month: {printReceipt.month}</p>
              <table className="w-full border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 p-2 text-left">Receipt #</th>
                    <th className="border border-slate-300 p-2 text-left">Payment Date</th>
                    <th className="border border-slate-300 p-2 text-left">Method</th>
                    <th className="border border-slate-300 p-2 text-right">Amount Paid</th>
                  </tr>
                </thead>
                <tbody>
                  {printReceipt.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="border border-slate-300 p-2 font-mono">{p.receiptNumber}</td>
                      <td className="border border-slate-300 p-2 tabular-nums">{formatDateShort(p.date)}</td>
                      <td className="border border-slate-300 p-2">{p.method}</td>
                      <td className="border border-slate-300 p-2 text-right font-mono">{formatCurrency(p.amount, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="font-bold">Total Paid: {formatCurrency(printReceipt.paidAmount, currency)} · Remaining Balance: {formatCurrency(printReceipt.totalAmount - printReceipt.paidAmount, currency)}</p>
            </div>
          );
        })()}
      </PrintPreviewModal>
    </div>
  );
};
