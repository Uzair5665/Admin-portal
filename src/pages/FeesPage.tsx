import React, { useMemo, useState } from 'react';
import { CreditCard, Download, Eye, Plus, Printer, Receipt, Search } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useToast } from '../context/ToastContext';
import { FeeChallan, FeePaymentEntry, FeeStatus } from '../types/school';
import {
  exportToCsv,
  formatCurrency,
  formatDateShort,
  OFFICIAL_SCHOOL_NAME,
} from '../utils/exportPrint';
import { EmptyState, Modal, PrintPreviewModal, StatusLabel } from '../components/ui/CommonUI';

const FEE_TYPES = [
  'Tuition Fee',
  'Admission Fee',
  'Exam Fee',
  'Library & Lab Fee',
  'Annual Charges',
  'Transport Fee',
  'Other',
] as const;

function getEffectiveFeeStatus(challan: FeeChallan): 'Paid' | 'Partially Paid' | 'Overdue' | 'Unpaid' {
  if (challan.paidAmount >= challan.totalAmount && challan.totalAmount > 0) return 'Paid';
  if (challan.paidAmount > 0) return 'Partially Paid';
  const today = new Date().toISOString().slice(0, 10);
  if (challan.dueDate && challan.dueDate < today) return 'Overdue';
  return 'Unpaid';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const FeesPage: React.FC = () => {
  const {
    db,
    activeSession,
    selectedSession,
    selectedSessionId,
    isSelectedSessionReadOnly,
    isSessionLocked,
    saveFeeStructure,
    generateFeeChallan,
    recordFeePayment,
    updateChallanAdjustments,
  } = useSchool();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'challans' | 'structures'>('challans');
  const [search, setSearch] = useState('');
  const [sessionFilter, setSessionFilter] = useState<string>(selectedSessionId || 'all');
  const [studentFilter, setStudentFilter] = useState('all');
  const [classFilter, setClassFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | FeeStatus>('all');

  // Modals
  const [structureModalOpen, setStructureModalOpen] = useState(false);
  const [challanModalOpen, setChallanModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentStudentId, setPaymentStudentId] = useState('');
  const [paymentChallanId, setPaymentChallanId] = useState('');
  const [detailChallanId, setDetailChallanId] = useState<string | null>(null);
  const [printChallan, setPrintChallan] = useState<FeeChallan | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<{
    challan: FeeChallan;
    payment?: FeePaymentEntry;
  } | null>(null);

  // Structure Form State
  const [fsClassId, setFsClassId] = useState('');
  const [fsTuition, setFsTuition] = useState(7500);
  const [fsAdmission, setFsAdmission] = useState(6000);
  const [fsExam, setFsExam] = useState(1800);
  const [fsLibrary, setFsLibrary] = useState(500);
  const [fsSportsLab, setFsSportsLab] = useState(900);
  const [fsDueDay, setFsDueDay] = useState(10);

  // Generate Fee Form State
  const [chSessionId, setChSessionId] = useState(activeSession?.id || selectedSessionId);
  const [chStudentId, setChStudentId] = useState('');
  const [chFeeType, setChFeeType] = useState<string>('Tuition Fee');
  const [chMonth, setChMonth] = useState(() =>
    new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  );
  const [chAmount, setChAmount] = useState<number>(7500);
  const [chDueDate, setChDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [chDescription, setChDescription] = useState('');
  const [chDiscount, setChDiscount] = useState(0);
  const [chFine, setChFine] = useState(0);

  // Record Payment Form State
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<FeePaymentEntry['method']>('Bank Transfer');
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payTxnNumber, setPayTxnNumber] = useState('');
  const [payNote, setPayNote] = useState('');
  const [adjDiscount, setAdjDiscount] = useState(0);
  const [adjFine, setAdjFine] = useState(0);

  const sessionClasses = useMemo(
    () => db.classes.filter((c) => c.sessionId === selectedSessionId).sort((a, b) => a.numericLevel - b.numericLevel),
    [db.classes, selectedSessionId]
  );

  const filterClasses = useMemo(() => {
    const list =
      sessionFilter === 'all' ? db.classes : db.classes.filter((c) => c.sessionId === sessionFilter);
    return [...list].sort((a, b) => a.numericLevel - b.numericLevel);
  }, [db.classes, sessionFilter]);

  const filterSections = useMemo(() => {
    return db.sections.filter((s) => {
      if (sessionFilter !== 'all' && s.sessionId !== sessionFilter) return false;
      if (classFilter !== 'all' && s.classId !== classFilter) return false;
      return true;
    });
  }, [db.sections, sessionFilter, classFilter]);

  const chSessionEnrollments = useMemo(
    () =>
      db.enrollments.filter((e) => {
        if (e.sessionId !== chSessionId) return false;
        const stu = db.students.find((s) => s.id === e.studentId);
        return stu?.status !== 'Left';
      }),
    [db.enrollments, db.students, chSessionId]
  );

  const selectedChallanEnrollment = useMemo(
    () => chSessionEnrollments.find((e) => e.studentId === chStudentId) || null,
    [chSessionEnrollments, chStudentId]
  );

  const selectedChallanStudent = useMemo(
    () => db.students.find((s) => s.id === chStudentId) || null,
    [db.students, chStudentId]
  );

  const selectedChallanClass = useMemo(
    () => (selectedChallanEnrollment ? db.classes.find((c) => c.id === selectedChallanEnrollment.classId) || null : null),
    [db.classes, selectedChallanEnrollment]
  );

  const selectedChallanSection = useMemo(
    () => (selectedChallanEnrollment ? db.sections.find((s) => s.id === selectedChallanEnrollment.sectionId) || null : null),
    [db.sections, selectedChallanEnrollment]
  );

  // Payment modal selections
  const payableChallans = useMemo(
    () =>
      db.feeChallans.filter(
        (c) => Math.max(0, c.totalAmount - c.paidAmount) > 0 && !isSessionLocked(c.sessionId)
      ),
    [db.feeChallans, isSessionLocked]
  );

  const payableStudents = useMemo(() => {
    const ids = Array.from(new Set(payableChallans.map((c) => c.studentId)));
    return ids
      .map((id) => db.students.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
  }, [payableChallans, db.students]);

  const studentPayableChallans = useMemo(
    () => payableChallans.filter((c) => c.studentId === paymentStudentId),
    [payableChallans, paymentStudentId]
  );

  const activePaymentChallan = useMemo(
    () => db.feeChallans.find((c) => c.id === paymentChallanId) || null,
    [db.feeChallans, paymentChallanId]
  );

  const detailChallan = useMemo(
    () => (detailChallanId ? db.feeChallans.find((c) => c.id === detailChallanId) || null : null),
    [db.feeChallans, detailChallanId]
  );

  // Filtered Fee Records
  const filteredChallans = useMemo(() => {
    return db.feeChallans
      .filter((c) => sessionFilter === 'all' || c.sessionId === sessionFilter)
      .filter((c) => studentFilter === 'all' || c.studentId === studentFilter)
      .filter((c) => classFilter === 'all' || c.classId === classFilter)
      .filter((c) => sectionFilter === 'all' || c.sectionId === sectionFilter)
      .map((c) => {
        const stu = db.students.find((s) => s.id === c.studentId);
        const cls = db.classes.find((cl) => cl.id === c.classId);
        const sec = db.sections.find((s) => s.id === c.sectionId);
        const ses = db.sessions.find((ss) => ss.id === c.sessionId);
        const effectiveStatus = getEffectiveFeeStatus(c);
        return { challan: c, stu, cls, sec, ses, effectiveStatus };
      })
      .filter(({ effectiveStatus }) => {
        if (statusFilter === 'all') return true;
        if (statusFilter === 'Partial' || statusFilter === 'Partially Paid') {
          return effectiveStatus === 'Partially Paid';
        }
        return effectiveStatus === statusFilter;
      })
      .filter(({ challan, stu, cls, sec, ses }) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
          challan.challanNumber.toLowerCase().includes(q) ||
          challan.studentId.toLowerCase().includes(q) ||
          (stu?.fullName || '').toLowerCase().includes(q) ||
          (cls?.name || '').toLowerCase().includes(q) ||
          (sec?.name || '').toLowerCase().includes(q) ||
          (ses?.name || '').toLowerCase().includes(q) ||
          (challan.feeType || '').toLowerCase().includes(q) ||
          (challan.description || '').toLowerCase().includes(q) ||
          challan.month.toLowerCase().includes(q) ||
          challan.payments.some(
            (p) =>
              p.receiptNumber.toLowerCase().includes(q) ||
              (p.transactionNumber || '').toLowerCase().includes(q)
          )
        );
      });
  }, [
    db.feeChallans,
    db.students,
    db.classes,
    db.sections,
    db.sessions,
    sessionFilter,
    studentFilter,
    classFilter,
    sectionFilter,
    statusFilter,
    search,
  ]);

  const overview = useMemo(() => {
    const scope =
      sessionFilter === 'all'
        ? db.feeChallans
        : db.feeChallans.filter((c) => c.sessionId === sessionFilter);
    const billed = scope.reduce((s, c) => s + c.totalAmount, 0);
    const collected = scope.reduce((s, c) => s + c.paidAmount, 0);
    const pending = Math.max(0, billed - collected);
    const statuses = scope.map((c) => getEffectiveFeeStatus(c));
    return {
      billed,
      collected,
      pending,
      paidCount: statuses.filter((st) => st === 'Paid').length,
      partialCount: statuses.filter((st) => st === 'Partially Paid').length,
      unpaidCount: statuses.filter((st) => st === 'Unpaid' || st === 'Overdue').length,
    };
  }, [db.feeChallans, sessionFilter]);

  const currency = db.settings.feeSettings.currencySymbol;
  const activeFilterSessionLabel =
    sessionFilter === 'all'
      ? 'All Sessions'
      : db.sessions.find((s) => s.id === sessionFilter)?.name || selectedSession.name;

  const suggestAmountForFeeType = (sessionId: string, classId: string, feeType: string): number => {
    const struct = db.feeStructures.find((f) => f.sessionId === sessionId && f.classId === classId);
    const cls = db.classes.find((c) => c.id === classId);
    if (feeType === 'Tuition Fee') return struct?.tuitionFee || cls?.monthlyFee || 7000;
    if (feeType === 'Admission Fee') return struct?.admissionFee || 6000;
    if (feeType === 'Exam Fee') return struct?.examFee || 1800;
    if (feeType === 'Library & Lab Fee') return (struct?.libraryFee || 500) + (struct?.sportsLabFee || 900);
    return 1500;
  };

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
    const targetSesId =
      (sessionFilter !== 'all' && !isSessionLocked(sessionFilter) ? sessionFilter : '') ||
      activeSession?.id ||
      (!isSelectedSessionReadOnly ? selectedSessionId : '') ||
      db.sessions.find((s) => !isSessionLocked(s.id))?.id ||
      db.sessions[0]?.id ||
      '';
    const enrollmentsInTarget = db.enrollments.filter((e) => e.sessionId === targetSesId);
    const firstEnr = enrollmentsInTarget[0];
    setChSessionId(targetSesId);
    setChStudentId(firstEnr?.studentId || '');
    setChFeeType('Tuition Fee');
    setChMonth(new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }));
    setChAmount(
      firstEnr ? suggestAmountForFeeType(targetSesId, firstEnr.classId, 'Tuition Fee') : 7000
    );
    setChDueDate(new Date().toISOString().slice(0, 10));
    setChDescription('');
    setChDiscount(0);
    setChFine(0);
    setChallanModalOpen(true);
  };

  const handleGenerateChallan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chSessionId || !chStudentId) {
      showToast('error', 'Validation Error', 'Please select an academic session and student.');
      return;
    }
    const enr = chSessionEnrollments.find((en) => en.studentId === chStudentId);
    if (!enr) {
      showToast('error', 'Error', 'Student enrollment not found in the selected session.');
      return;
    }
    const baseFee = Number(chAmount) || 0;
    const discount = Number(chDiscount) || 0;
    const fine = Number(chFine) || 0;
    const totalAmount = Math.max(0, baseFee - discount + fine);
    if (totalAmount <= 0) {
      showToast('error', 'Validation Error', 'Total fee amount must be greater than zero.');
      return;
    }

    const res = generateFeeChallan({
      sessionId: chSessionId,
      studentId: enr.studentId,
      classId: enr.classId,
      sectionId: enr.sectionId,
      feeType: chFeeType,
      description: chDescription.trim(),
      month: chMonth.trim(),
      issueDate: new Date().toISOString().slice(0, 10),
      dueDate: chDueDate,
      tuitionAmount: baseFee,
      otherCharges: 0,
      discount,
      fine,
      totalAmount,
    });
    showToast(res.ok ? 'success' : 'error', 'Fee Generation', res.message);
    if (res.ok) {
      if (sessionFilter !== 'all' && sessionFilter !== chSessionId) {
        setSessionFilter(chSessionId);
      }
      setChallanModalOpen(false);
    }
  };

  const openPaymentModal = (c?: FeeChallan) => {
    if (c) {
      setPaymentStudentId(c.studentId);
      setPaymentChallanId(c.id);
      setPayAmount(Math.max(0, c.totalAmount - c.paidAmount));
      setAdjDiscount(c.discount);
      setAdjFine(c.fine);
    } else {
      const firstChallan = payableChallans[0];
      setPaymentStudentId(firstChallan?.studentId || '');
      setPaymentChallanId(firstChallan?.id || '');
      setPayAmount(firstChallan ? Math.max(0, firstChallan.totalAmount - firstChallan.paidAmount) : 0);
      setAdjDiscount(firstChallan?.discount || 0);
      setAdjFine(firstChallan?.fine || 0);
    }
    setPayMethod('Bank Transfer');
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayTxnNumber('');
    setPayNote('');
    setPaymentModalOpen(true);
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePaymentChallan) {
      showToast('error', 'Payment Error', 'Please select a generated fee record.');
      return;
    }
    const remaining = Math.max(0, activePaymentChallan.totalAmount - activePaymentChallan.paidAmount);
    if (Number(payAmount) <= 0) {
      showToast('error', 'Validation Error', 'Amount received must be greater than zero.');
      return;
    }
    if (Number(payAmount) > remaining) {
      showToast('error', 'Validation Error', `Payment cannot exceed remaining balance (${formatCurrency(remaining, currency)}).`);
      return;
    }

    const res = recordFeePayment(activePaymentChallan.id, {
      amount: Number(payAmount),
      date: payDate,
      method: payMethod,
      receiptNumber: payTxnNumber.trim() || undefined,
      transactionNumber: payTxnNumber.trim() || undefined,
      note: payNote.trim() || undefined,
    });
    showToast(res.ok ? 'success' : 'error', 'Fee Payment', res.message);
    if (res.ok && res.updatedChallan) {
      setPaymentModalOpen(false);
      setReceiptPreview({
        challan: res.updatedChallan,
        payment: res.paymentEntry,
      });
    }
  };

  const handleDownloadReceipt = () => {
    if (!receiptPreview) return;
    const { challan, payment } = receiptPreview;
    const stu = db.students.find((s) => s.id === challan.studentId);
    const cls = db.classes.find((c) => c.id === challan.classId);
    const sec = db.sections.find((s) => s.id === challan.sectionId);
    const ses = db.sessions.find((ss) => ss.id === challan.sessionId);
    const targetPayment = payment || challan.payments[challan.payments.length - 1];
    const remaining = Math.max(0, challan.totalAmount - challan.paidAmount);
    const receiptId = targetPayment?.receiptNumber || challan.challanNumber;

    const paymentRowsHtml = challan.payments
      .map(
        (p) => `<tr>
          <td>${escapeHtml(p.receiptNumber)}</td>
          <td>${escapeHtml(formatDateShort(p.date))}</td>
          <td>${escapeHtml(p.method)}</td>
          <td>${escapeHtml(p.note || '—')}</td>
          <td style="text-align:right;font-family:monospace;">${escapeHtml(formatCurrency(p.amount, currency))}</td>
        </tr>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Fee Receipt - ${escapeHtml(receiptId)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 32px; line-height: 1.5; }
  .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #1e3a8a; padding-bottom: 12px; margin-bottom: 20px; }
  .brand { font-size: 20px; font-weight: 800; color: #1e3a8a; }
  .sub { font-size: 12px; color: #475569; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 20px; border: 1px solid #cbd5e1; border-radius: 6px; padding: 14px; margin-bottom: 18px; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
  th { background: #f1f5f9; }
  .summary { margin-top: 16px; display: flex; gap: 16px; justify-content: flex-end; font-size: 14px; }
  .badge { font-weight: 700; color: #15803d; }
  .balance { font-weight: 700; color: #b91c1c; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">${escapeHtml(OFFICIAL_SCHOOL_NAME)}</div>
      <div class="sub">Official Student Fee Payment Receipt</div>
    </div>
    <div style="text-align:right;font-size:12px;">
      <div><strong>Receipt #:</strong> ${escapeHtml(receiptId)}</div>
      <div><strong>Issued:</strong> ${escapeHtml(new Date().toLocaleDateString('en-US'))}</div>
    </div>
  </div>
  <div class="grid">
    <div><strong>Student Name:</strong> ${escapeHtml(stu?.fullName || '—')}</div>
    <div><strong>Student ID:</strong> ${escapeHtml(challan.studentId)}</div>
    <div><strong>Class &amp; Section:</strong> ${escapeHtml(`${cls?.name || '—'} · ${sec?.name || '—'}`)}</div>
    <div><strong>Academic Session:</strong> ${escapeHtml(ses?.name || '—')}</div>
    <div><strong>Fee Record #:</strong> ${escapeHtml(challan.challanNumber)}</div>
    <div><strong>Fee Type:</strong> ${escapeHtml(challan.feeType || 'Tuition Fee')} (${escapeHtml(challan.month)})</div>
    ${
      targetPayment
        ? `<div><strong>Amount Received:</strong> <span class="badge">${escapeHtml(formatCurrency(targetPayment.amount, currency))}</span></div>
           <div><strong>Payment Date:</strong> ${escapeHtml(formatDateShort(targetPayment.date))} (${escapeHtml(targetPayment.method)})</div>`
        : ''
    }
  </div>
  <table>
    <thead>
      <tr>
        <th>Receipt / Txn #</th>
        <th>Payment Date</th>
        <th>Method</th>
        <th>Note</th>
        <th style="text-align:right;">Amount Paid</th>
      </tr>
    </thead>
    <tbody>${paymentRowsHtml}</tbody>
  </table>
  <div class="summary">
    <div><strong>Total Fee:</strong> ${escapeHtml(formatCurrency(challan.totalAmount, currency))}</div>
    <div><strong>Total Paid:</strong> <span class="badge">${escapeHtml(formatCurrency(challan.paidAmount, currency))}</span></div>
    <div><strong>Remaining Balance:</strong> <span class="balance">${escapeHtml(formatCurrency(remaining, currency))}</span></div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Fee_Receipt_${receiptId.replace(/[^a-zA-Z0-9_-]/g, '_')}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('success', 'Receipt Downloaded', `Saved receipt ${receiptId}.`);
  };

  const handleExportFees = () => {
    exportToCsv(
      `master_school_fees_${activeFilterSessionLabel.replace(/\s+/g, '_')}.csv`,
      [
        'Challan No',
        'Student ID',
        'Student Name',
        'Class',
        'Section',
        'Session',
        'Fee Type',
        'Period',
        'Due Date',
        'Total Fee',
        'Paid Amount',
        'Balance',
        'Status',
      ],
      filteredChallans.map(({ challan, stu, cls, sec, ses, effectiveStatus }) => [
        challan.challanNumber,
        challan.studentId,
        stu?.fullName || '',
        cls?.name || '',
        sec?.name || '',
        ses?.name || '',
        challan.feeType || 'Tuition Fee',
        challan.month,
        challan.dueDate,
        challan.totalAmount,
        challan.paidAmount,
        Math.max(0, challan.totalAmount - challan.paidAmount),
        effectiveStatus,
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
            Fee generation, payment collection, partial payments, and receipts · {activeFilterSessionLabel}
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
            disabled={payableChallans.length === 0}
            onClick={() => openPaymentModal()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
          >
            <CreditCard className="h-4 w-4" /> Add Fee Payment
          </button>
          <button
            type="button"
            onClick={openChallanModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-40"
          >
            <Plus className="h-4 w-4" /> Generate Fee
          </button>
        </div>
      </div>

      {/* Unified Financial Overview Ledger Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        <div className="p-4">
          <p className="text-xs text-slate-500">Total Billed ({activeFilterSessionLabel})</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">{formatCurrency(overview.billed, currency)}</p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500">Collected Revenue</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatCurrency(overview.collected, currency)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500">Pending / Outstanding Balance</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-red-700 dark:text-red-400">
            {formatCurrency(overview.pending, currency)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500">Fee Status Count</p>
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
          Student Fee Records &amp; Payments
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
          <div className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="relative sm:col-span-2 lg:col-span-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search fee #, student, receipt..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <select
              value={sessionFilter}
              onChange={(e) => {
                setSessionFilter(e.target.value);
                setClassFilter('all');
                setSectionFilter('all');
              }}
              aria-label="Filter by academic session"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">All Sessions</option>
              {db.sessions.map((ses) => (
                <option key={ses.id} value={ses.id}>
                  {ses.name} {ses.status === 'Active' ? '(Active)' : ''}
                </option>
              ))}
            </select>

            <select
              value={studentFilter}
              onChange={(e) => setStudentFilter(e.target.value)}
              aria-label="Filter by student"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">All Students</option>
              {db.students.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.fullName} ({st.id})
                </option>
              ))}
            </select>

            <select
              value={classFilter}
              onChange={(e) => {
                setClassFilter(e.target.value);
                setSectionFilter('all');
              }}
              aria-label="Filter by class"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">All Classes</option>
              {filterClasses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>

            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              aria-label="Filter by section"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">All Sections</option>
              {filterSections.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | FeeStatus)}
              aria-label="Filter by payment status"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">All Fee Statuses</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Partially Paid">Partially Paid</option>
              <option value="Paid">Paid</option>
              <option value="Overdue">Overdue</option>
            </select>
          </div>

          {filteredChallans.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<CreditCard className="h-6 w-6" />}
                title="No fee records found"
                description="Generate a student fee record or adjust your search and filter criteria."
                action={
                  <button
                    type="button"
                    onClick={openChallanModal}
                    className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950"
                  >
                    Generate Fee
                  </button>
                }
              />
            </div>
          ) : (
            <>
              {/* Mobile Challan Cards */}
              <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
                {filteredChallans.map(({ challan, stu, cls, sec, ses, effectiveStatus }) => {
                  const balance = Math.max(0, challan.totalAmount - challan.paidAmount);
                  const sessionLocked = isSessionLocked(challan.sessionId);
                  return (
                    <div key={challan.id} className="space-y-3 p-4 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-[11px] font-semibold text-blue-800 dark:text-blue-300">
                            {challan.challanNumber} · {challan.feeType || 'Tuition Fee'}
                          </p>
                          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{stu?.fullName}</p>
                          <p className="text-[11px] text-slate-500">
                            {challan.studentId} · {cls?.name} {sec?.name} · {ses?.name} · {challan.month}
                          </p>
                        </div>
                        <StatusLabel status={effectiveStatus} />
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
                        {!sessionLocked && balance > 0 && (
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
                          onClick={() => setDetailChallanId(challan.id)}
                          className="flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700"
                        >
                          <Eye className="h-3.5 w-3.5" /> History ({challan.payments.length})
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
                            onClick={() =>
                              setReceiptPreview({
                                challan,
                                payment: challan.payments[challan.payments.length - 1],
                              })
                            }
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
                      <th className="px-4 py-3 font-semibold">Fee #</th>
                      <th className="px-4 py-3 font-semibold">Student</th>
                      <th className="px-4 py-3 font-semibold">Fee Type · Period · Due</th>
                      <th className="px-4 py-3 text-right font-semibold">Total Fee</th>
                      <th className="px-4 py-3 text-right font-semibold">Paid</th>
                      <th className="px-4 py-3 text-right font-semibold">Balance</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredChallans.map(({ challan, stu, cls, sec, ses, effectiveStatus }) => {
                      const balance = Math.max(0, challan.totalAmount - challan.paidAmount);
                      const sessionLocked = isSessionLocked(challan.sessionId);
                      return (
                        <tr key={challan.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3 font-mono font-semibold text-blue-800 dark:text-blue-300 whitespace-nowrap">
                            {challan.challanNumber}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">{stu?.fullName}</p>
                            <p className="text-[11px] text-slate-500">
                              {challan.studentId} · {cls?.name} {sec?.name} · {ses?.name}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-800 dark:text-slate-200">
                              {challan.feeType || 'Tuition Fee'} · {challan.month}
                            </p>
                            <p className="text-[11px] tabular-nums text-slate-500">
                              Due {formatDateShort(challan.dueDate)}
                              {challan.description ? ` · ${challan.description}` : ''}
                            </p>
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
                            <StatusLabel status={effectiveStatus} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              {!sessionLocked && balance > 0 && (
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
                                onClick={() => setDetailChallanId(challan.id)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold hover:bg-slate-100 dark:border-slate-700"
                              >
                                <Eye className="h-3 w-3" /> History ({challan.payments.length})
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
                                  onClick={() =>
                                    setReceiptPreview({
                                      challan,
                                      payment: challan.payments[challan.payments.length - 1],
                                    })
                                  }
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
                  <th className="px-4 py-3 text-right font-semibold">Library &amp; Lab</th>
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
            <label className="mb-1 block font-semibold">Sports &amp; Lab Fee</label>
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

      {/* Generate Fee Modal */}
      <Modal
        open={challanModalOpen}
        onClose={() => setChallanModalOpen(false)}
        title="Generate Student Fee"
        subtitle="Create a student fee record and save it to LocalStorage."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleGenerateChallan} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">Academic Session *</label>
              <select
                required
                value={chSessionId}
                onChange={(e) => {
                  const nextSesId = e.target.value;
                  setChSessionId(nextSesId);
                  const nextEnrs = db.enrollments.filter((en) => {
                    if (en.sessionId !== nextSesId) return false;
                    const stu = db.students.find((s) => s.id === en.studentId);
                    return stu?.status !== 'Left';
                  });
                  const first = nextEnrs[0];
                  setChStudentId(first?.studentId || '');
                  if (first) {
                    setChAmount(suggestAmountForFeeType(nextSesId, first.classId, chFeeType));
                  }
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              >
                {db.sessions.map((ses) => (
                  <option key={ses.id} value={ses.id} disabled={isSessionLocked(ses.id)}>
                    {ses.name} ({ses.status}){isSessionLocked(ses.id) ? ' — Read-only' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-semibold">Student *</label>
              <select
                required
                value={chStudentId}
                onChange={(e) => {
                  const sid = e.target.value;
                  setChStudentId(sid);
                  const enr = chSessionEnrollments.find((en) => en.studentId === sid);
                  if (enr) {
                    setChAmount(suggestAmountForFeeType(chSessionId, enr.classId, chFeeType));
                  }
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">
                  {chSessionEnrollments.length === 0 ? 'No Enrolled Students in Session' : 'Select Student'}
                </option>
                {chSessionEnrollments.map((enr) => {
                  const stu = db.students.find((s) => s.id === enr.studentId);
                  const cls = db.classes.find((c) => c.id === enr.classId);
                  const sec = db.sections.find((s) => s.id === enr.sectionId);
                  return (
                    <option key={enr.id} value={enr.studentId}>
                      {stu?.fullName} ({enr.studentId}) — {cls?.name} {sec?.name}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {selectedChallanStudent && (
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div>
                <p className="text-[10px] text-slate-500">Student Name</p>
                <p className="font-semibold text-slate-900 dark:text-slate-100">{selectedChallanStudent.fullName}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">Student ID</p>
                <p className="font-mono font-semibold text-blue-800 dark:text-blue-300">{selectedChallanStudent.id}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">Class</p>
                <p className="font-semibold">{selectedChallanClass?.name || '—'}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">Section</p>
                <p className="font-semibold">{selectedChallanSection?.name || '—'}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">Fee Type *</label>
              <select
                required
                value={chFeeType}
                onChange={(e) => {
                  const nextType = e.target.value;
                  setChFeeType(nextType);
                  if (selectedChallanEnrollment) {
                    setChAmount(suggestAmountForFeeType(chSessionId, selectedChallanEnrollment.classId, nextType));
                  }
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              >
                {FEE_TYPES.map((ft) => (
                  <option key={ft} value={ft}>{ft}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Billing Month / Period *</label>
              <input
                type="text"
                required
                value={chMonth}
                onChange={(e) => setChMonth(e.target.value)}
                placeholder="e.g., December 2025"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Fee Amount *</label>
              <input
                type="number"
                min={1}
                required
                value={chAmount}
                onChange={(e) => setChAmount(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Due Date *</label>
              <input
                type="date"
                required
                value={chDueDate}
                onChange={(e) => setChDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Discount</label>
              <input
                type="number"
                min={0}
                value={chDiscount}
                onChange={(e) => setChDiscount(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Fine / Arrears</label>
              <input
                type="number"
                min={0}
                value={chFine}
                onChange={(e) => setChFine(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold">Description (Optional)</label>
            <input
              type="text"
              value={chDescription}
              onChange={(e) => setChDescription(e.target.value)}
              placeholder="Optional fee details or remarks"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Total Generated Fee:</span>
            <strong className="font-mono text-sm font-bold tabular-nums text-blue-900 dark:text-blue-300">
              {formatCurrency(Math.max(0, (Number(chAmount) || 0) - (Number(chDiscount) || 0) + (Number(chFine) || 0)), currency)}
            </strong>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" onClick={() => setChallanModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 font-semibold">Cancel</button>
            <button
              type="submit"
              disabled={!chStudentId || chSessionEnrollments.length === 0}
              className="rounded-lg bg-blue-900 px-5 py-2 font-semibold text-white hover:bg-blue-950 disabled:opacity-50"
            >
              Generate Fee
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Fee Payment & Adjustments Modal */}
      <Modal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title={activePaymentChallan ? `Add Fee Payment — ${activePaymentChallan.challanNumber}` : 'Add Fee Payment'}
        subtitle="Select student and generated fee record to enter a manual fee payment."
        maxWidth="max-w-lg"
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">Select Student *</label>
              <select
                value={paymentStudentId}
                onChange={(e) => {
                  const sid = e.target.value;
                  setPaymentStudentId(sid);
                  const firstFee = payableChallans.find((c) => c.studentId === sid);
                  setPaymentChallanId(firstFee?.id || '');
                  setPayAmount(firstFee ? Math.max(0, firstFee.totalAmount - firstFee.paidAmount) : 0);
                  setAdjDiscount(firstFee?.discount || 0);
                  setAdjFine(firstFee?.fine || 0);
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">Select Student</option>
                {payableStudents.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.fullName} ({st.id})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-semibold">Generated Fee Record *</label>
              <select
                value={paymentChallanId}
                onChange={(e) => {
                  const cid = e.target.value;
                  setPaymentChallanId(cid);
                  const ch = db.feeChallans.find((c) => c.id === cid);
                  setPayAmount(ch ? Math.max(0, ch.totalAmount - ch.paidAmount) : 0);
                  setAdjDiscount(ch?.discount || 0);
                  setAdjFine(ch?.fine || 0);
                }}
                disabled={!paymentStudentId || studentPayableChallans.length === 0}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">Select Fee Record</option>
                {studentPayableChallans.map((c) => {
                  const rem = Math.max(0, c.totalAmount - c.paidAmount);
                  return (
                    <option key={c.id} value={c.id}>
                      {c.challanNumber} · {c.feeType || 'Tuition Fee'} ({c.month}) — Bal: {formatCurrency(rem, currency)}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {activePaymentChallan && (
            <>
              <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-800/40">
                <div><span className="text-slate-500">Total Fee:</span> <strong className="font-mono tabular-nums">{formatCurrency(activePaymentChallan.totalAmount, currency)}</strong></div>
                <div><span className="text-slate-500">Total Paid:</span> <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{formatCurrency(activePaymentChallan.paidAmount, currency)}</strong></div>
                <div><span className="text-slate-500">Remaining:</span> <strong className="font-mono tabular-nums text-red-700 dark:text-red-400">{formatCurrency(Math.max(0, activePaymentChallan.totalAmount - activePaymentChallan.paidAmount), currency)}</strong></div>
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
                    const res = updateChallanAdjustments(activePaymentChallan.id, adjDiscount, adjFine);
                    showToast(res.ok ? 'success' : 'error', 'Adjustment', res.message);
                  }}
                  className="min-h-[34px] rounded-lg border border-slate-300 px-3 py-1.5 font-semibold hover:bg-slate-50 dark:border-slate-700"
                >
                  Update Discount/Fine
                </button>
              </div>

              <form onSubmit={handleRecordPayment} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold">Amount Received *</label>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, activePaymentChallan.totalAmount - activePaymentChallan.paidAmount)}
                      required
                      value={payAmount}
                      onChange={(e) => setPayAmount(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Payment Method *</label>
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value as FeePaymentEntry['method'])}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Cash">Cash</option>
                      <option value="Online">Online</option>
                      <option value="Cheque">Cheque</option>
                      <option value="Card">Card</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Payment Date *</label>
                    <input
                      type="date"
                      required
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Transaction / Receipt # (Optional)</label>
                    <input
                      type="text"
                      value={payTxnNumber}
                      onChange={(e) => setPayTxnNumber(e.target.value)}
                      placeholder="Auto-generated if left blank"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Note (Optional)</label>
                  <input
                    type="text"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    placeholder="Optional payment reference or remarks"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <button type="button" onClick={() => setPaymentModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 font-semibold">Cancel</button>
                  <button type="submit" className="rounded-lg bg-emerald-700 px-5 py-2 font-semibold text-white hover:bg-emerald-800">Record Payment</button>
                </div>
              </form>
            </>
          )}
        </div>
      </Modal>

      {/* Student Fee Details & Payment History Modal */}
      <Modal
        open={Boolean(detailChallan)}
        onClose={() => setDetailChallanId(null)}
        title={detailChallan ? `Fee Details & Payment History — ${detailChallan.challanNumber}` : ''}
      >
        {detailChallan && (() => {
          const stu = db.students.find((s) => s.id === detailChallan.studentId);
          const cls = db.classes.find((c) => c.id === detailChallan.classId);
          const sec = db.sections.find((s) => s.id === detailChallan.sectionId);
          const ses = db.sessions.find((ss) => ss.id === detailChallan.sessionId);
          const balance = Math.max(0, detailChallan.totalAmount - detailChallan.paidAmount);
          const effectiveStatus = getEffectiveFeeStatus(detailChallan);

          return (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-800/40">
                <div><span className="text-slate-500">Student:</span> <strong>{stu?.fullName} ({detailChallan.studentId})</strong></div>
                <div><span className="text-slate-500">Class &amp; Section:</span> <strong>{cls?.name} · {sec?.name}</strong></div>
                <div><span className="text-slate-500">Academic Session:</span> <strong>{ses?.name}</strong></div>
                <div><span className="text-slate-500">Fee Type &amp; Period:</span> <strong>{detailChallan.feeType || 'Tuition Fee'} ({detailChallan.month})</strong></div>
                <div><span className="text-slate-500">Due Date:</span> <strong>{formatDateShort(detailChallan.dueDate)}</strong></div>
                <div className="flex items-center gap-1.5"><span className="text-slate-500">Status:</span> <StatusLabel status={effectiveStatus} /></div>
                {detailChallan.description && (
                  <div className="sm:col-span-2"><span className="text-slate-500">Description:</span> {detailChallan.description}</div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 p-3 text-center dark:border-slate-800">
                <div>
                  <p className="text-[11px] text-slate-500">Total Fee</p>
                  <p className="mt-0.5 font-mono text-sm font-bold tabular-nums">{formatCurrency(detailChallan.totalAmount, currency)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Total Paid</p>
                  <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{formatCurrency(detailChallan.paidAmount, currency)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Remaining Balance</p>
                  <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-red-700 dark:text-red-400">{formatCurrency(balance, currency)}</p>
                </div>
              </div>

              {detailChallan.payments.length === 0 ? (
                <p className="text-slate-500">No payments recorded against this fee record yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[460px] text-left">
                    <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                      <tr>
                        <th className="px-3 py-2">Receipt / Txn #</th>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Method</th>
                        <th className="px-3 py-2 text-right">Amount</th>
                        <th className="px-3 py-2 text-right">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {detailChallan.payments.map((p) => (
                        <tr key={p.id}>
                          <td className="px-3 py-2">
                            <p className="font-mono font-semibold">{p.receiptNumber}</p>
                            {p.note && <p className="text-[11px] text-slate-500">{p.note}</p>}
                          </td>
                          <td className="px-3 py-2 tabular-nums">{formatDateShort(p.date)}</td>
                          <td className="px-3 py-2">{p.method}</td>
                          <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">{formatCurrency(p.amount, currency)}</td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => setReceiptPreview({ challan: detailChallan, payment: p })}
                              className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-slate-700 dark:text-emerald-400"
                            >
                              <Receipt className="h-3 w-3" /> View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {!isSessionLocked(detailChallan.sessionId) && balance > 0 && (
                <div className="flex justify-end border-t border-slate-200 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setDetailChallanId(null);
                      openPaymentModal(detailChallan);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white hover:bg-emerald-800"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Another Payment
                  </button>
                </div>
              )}
            </div>
          );
        })()}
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
          const ses = db.sessions.find((ss) => ss.id === printChallan.sessionId);
          const par = stu ? db.parents.find((p) => p.id === stu.parentId) : undefined;
          return (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-2.5 rounded border border-slate-300 p-4 sm:grid-cols-2">
                <div><strong>Challan Number:</strong> <span className="font-mono">{printChallan.challanNumber}</span></div>
                <div><strong>Academic Session:</strong> {ses?.name || selectedSession.name}</div>
                <div><strong>Student Name:</strong> {stu?.fullName} ({printChallan.studentId})</div>
                <div><strong>Class &amp; Section:</strong> {cls?.name} · {sec?.name}</div>
                <div><strong>Parent:</strong> {par?.fullName || '—'}</div>
                <div><strong>Fee Type &amp; Period:</strong> {printChallan.feeType || 'Tuition Fee'} · {printChallan.month} (Due: {formatDateShort(printChallan.dueDate)})</div>
              </div>
              <table className="w-full border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 p-2 text-left">Fee Head</th>
                    <th className="border border-slate-300 p-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td className="border border-slate-300 p-2">{printChallan.feeType || 'Monthly Tuition Fee'}</td><td className="border border-slate-300 p-2 text-right font-mono">{formatCurrency(printChallan.tuitionAmount, currency)}</td></tr>
                  {printChallan.otherCharges > 0 && (
                    <tr><td className="border border-slate-300 p-2">Library, Sports &amp; Lab Charges</td><td className="border border-slate-300 p-2 text-right font-mono">{formatCurrency(printChallan.otherCharges, currency)}</td></tr>
                  )}
                  <tr><td className="border border-slate-300 p-2">Concession / Discount</td><td className="border border-slate-300 p-2 text-right font-mono">-{formatCurrency(printChallan.discount, currency)}</td></tr>
                  <tr><td className="border border-slate-300 p-2">Late Fee / Fine</td><td className="border border-slate-300 p-2 text-right font-mono">+{formatCurrency(printChallan.fine, currency)}</td></tr>
                  <tr className="bg-slate-50 font-bold"><td className="border border-slate-300 p-2">Total Payable</td><td className="border border-slate-300 p-2 text-right font-mono">{formatCurrency(printChallan.totalAmount, currency)}</td></tr>
                  <tr><td className="border border-slate-300 p-2">Amount Paid</td><td className="border border-slate-300 p-2 text-right font-mono">{formatCurrency(printChallan.paidAmount, currency)}</td></tr>
                  <tr className="font-bold text-red-700"><td className="border border-slate-300 p-2">Remaining Balance</td><td className="border border-slate-300 p-2 text-right font-mono">{formatCurrency(Math.max(0, printChallan.totalAmount - printChallan.paidAmount), currency)}</td></tr>
                </tbody>
              </table>
            </div>
          );
        })()}
      </PrintPreviewModal>

      {/* Printable & Downloadable Payment Receipt */}
      <PrintPreviewModal
        open={Boolean(receiptPreview)}
        onClose={() => setReceiptPreview(null)}
        title={`Official Fee Payment Receipt — ${receiptPreview?.payment?.receiptNumber || receiptPreview?.challan.challanNumber || ''}`}
        headerActions={
          <button
            type="button"
            onClick={handleDownloadReceipt}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <Download className="h-4 w-4" />
            Download Receipt
          </button>
        }
      >
        {receiptPreview && (() => {
          const { challan, payment } = receiptPreview;
          const stu = db.students.find((s) => s.id === challan.studentId);
          const cls = db.classes.find((c) => c.id === challan.classId);
          const sec = db.sections.find((s) => s.id === challan.sectionId);
          const ses = db.sessions.find((ss) => ss.id === challan.sessionId);
          const activePay = payment || challan.payments[challan.payments.length - 1];
          const remaining = Math.max(0, challan.totalAmount - challan.paidAmount);

          return (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-2.5 rounded border border-slate-300 p-4 sm:grid-cols-2">
                <div><strong>Student Name:</strong> {stu?.fullName || '—'}</div>
                <div><strong>Student ID:</strong> <span className="font-mono">{challan.studentId}</span></div>
                <div><strong>Class &amp; Section:</strong> {cls?.name || '—'} · {sec?.name || '—'}</div>
                <div><strong>Academic Session:</strong> {ses?.name || '—'}</div>
                <div><strong>Fee Record #:</strong> <span className="font-mono">{challan.challanNumber}</span></div>
                <div><strong>Fee Type &amp; Period:</strong> {challan.feeType || 'Tuition Fee'} · {challan.month}</div>
                {activePay && (
                  <>
                    <div><strong>Receipt / Txn #:</strong> <span className="font-mono font-bold">{activePay.receiptNumber}</span></div>
                    <div><strong>Amount Received:</strong> <strong className="font-mono text-emerald-700">{formatCurrency(activePay.amount, currency)}</strong></div>
                    <div><strong>Payment Date:</strong> {formatDateShort(activePay.date)}</div>
                    <div><strong>Payment Method:</strong> {activePay.method}</div>
                  </>
                )}
              </div>

              <table className="w-full border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 p-2 text-left">Receipt #</th>
                    <th className="border border-slate-300 p-2 text-left">Payment Date</th>
                    <th className="border border-slate-300 p-2 text-left">Method</th>
                    <th className="border border-slate-300 p-2 text-left">Note</th>
                    <th className="border border-slate-300 p-2 text-right">Amount Paid</th>
                  </tr>
                </thead>
                <tbody>
                  {challan.payments.map((p) => (
                    <tr key={p.id} className={activePay?.id === p.id ? 'bg-emerald-50/60 font-semibold' : ''}>
                      <td className="border border-slate-300 p-2 font-mono">{p.receiptNumber}</td>
                      <td className="border border-slate-300 p-2 tabular-nums">{formatDateShort(p.date)}</td>
                      <td className="border border-slate-300 p-2">{p.method}</td>
                      <td className="border border-slate-300 p-2">{p.note || '—'}</td>
                      <td className="border border-slate-300 p-2 text-right font-mono">{formatCurrency(p.amount, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-300 bg-slate-50 px-4 py-3 font-bold">
                <span>Total Fee: <span className="font-mono">{formatCurrency(challan.totalAmount, currency)}</span></span>
                <span className="text-emerald-700">Total Paid: <span className="font-mono">{formatCurrency(challan.paidAmount, currency)}</span></span>
                <span className="text-red-700">Remaining Balance: <span className="font-mono">{formatCurrency(remaining, currency)}</span></span>
              </div>
            </div>
          );
        })()}
      </PrintPreviewModal>
    </div>
  );
};
