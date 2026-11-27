import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, CheckSquare, Download, Printer } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useToast } from '../context/ToastContext';
import { PromotionRecord } from '../types/school';
import { exportToCsv, formatDateShort } from '../utils/exportPrint';
import { EmptyState, PrintPreviewModal, StatusLabel } from '../components/ui/CommonUI';

interface DraftPromotionRow {
  selected: boolean;
  studentId: string;
  fromClassId: string;
  fromSectionId: string;
  fromRollNumber: string;
  toClassId: string;
  toSectionId: string;
  toRollNumber: string;
  status: PromotionRecord['status'];
  remarks: string;
}

export const PromotionPage: React.FC = () => {
  const { db, activeSession, promoteStudents } = useSchool();
  const { showToast } = useToast();

  const defaultFromSession = activeSession || db.sessions[0];
  const defaultToSession =
    db.sessions.find((s) => s.id !== defaultFromSession?.id && s.startDate >= (defaultFromSession?.startDate || '')) ||
    db.sessions.find((s) => s.id !== defaultFromSession?.id) ||
    db.sessions[db.sessions.length - 1];

  const [fromSessionId, setFromSessionId] = useState(defaultFromSession?.id || '');
  const [toSessionId, setToSessionId] = useState(defaultToSession?.id || '');
  const [sourceClassFilter, setSourceClassFilter] = useState('all');

  useEffect(() => {
    if (db.sessions.length === 0) return;
    if (!db.sessions.some((s) => s.id === fromSessionId)) {
      setFromSessionId((activeSession || db.sessions[0]).id);
    }
    if (!db.sessions.some((s) => s.id === toSessionId)) {
      const next =
        db.sessions.find((s) => s.id !== fromSessionId) || db.sessions[db.sessions.length - 1];
      setToSessionId(next?.id || '');
    }
  }, [db.sessions, fromSessionId, toSessionId, activeSession]);

  // Bulk destination controls
  const [bulkToClassId, setBulkToClassId] = useState('');
  const [bulkToSectionId, setBulkToSectionId] = useState('');
  const [bulkStatus, setBulkStatus] = useState<PromotionRecord['status']>('Promoted');

  // Draft overrides keyed by studentId
  const [drafts, setDrafts] = useState<Record<string, Partial<DraftPromotionRow>>>({});
  const [printOpen, setPrintOpen] = useState(false);

  const sourceClasses = useMemo(
    () => db.classes.filter((c) => c.sessionId === fromSessionId).sort((a, b) => a.numericLevel - b.numericLevel),
    [db.classes, fromSessionId]
  );

  const destClasses = useMemo(
    () => db.classes.filter((c) => c.sessionId === toSessionId).sort((a, b) => a.numericLevel - b.numericLevel),
    [db.classes, toSessionId]
  );

  const destSections = useMemo(
    () => db.sections.filter((s) => s.sessionId === toSessionId),
    [db.sections, toSessionId]
  );

  const eligibleRows = useMemo(() => {
    const sourceEnrollments = db.enrollments.filter((e) => {
      if (e.sessionId !== fromSessionId) return false;
      if (sourceClassFilter !== 'all' && e.classId !== sourceClassFilter) return false;
      const stu = db.students.find((s) => s.id === e.studentId);
      return stu?.status !== 'Left';
    });

    return sourceEnrollments.map((enr) => {
      const stu = db.students.find((s) => s.id === enr.studentId);
      const fromCls = db.classes.find((c) => c.id === enr.classId);
      const fromSec = db.sections.find((s) => s.id === enr.sectionId);

      const alreadyPromoted = db.promotions.some(
        (p) => p.studentId === enr.studentId && p.fromSessionId === fromSessionId && p.toSessionId === toSessionId
      );

      // Smart default next grade
      const nextCls =
        destClasses.find((c) => c.numericLevel === (fromCls?.numericLevel || 0) + 1) || destClasses[0];
      const nextSec = destSections.find((s) => s.classId === nextCls?.id) || destSections[0];

      const override = drafts[enr.studentId] || {};
      const toClassId = override.toClassId || nextCls?.id || '';
      const toSectionId =
        override.toSectionId ||
        destSections.find((s) => s.classId === toClassId)?.id ||
        nextSec?.id ||
        '';

      const defaultRoll = `${toClassId ? (db.classes.find((c) => c.id === toClassId)?.numericLevel || '') : ''}${
        db.sections.find((s) => s.id === toSectionId)?.name.replace('Section ', '') || 'A'
      }-${enr.rollNumber.split('-')[1] || '01'}`;

      return {
        enr,
        stu,
        fromCls,
        fromSec,
        alreadyPromoted,
        row: {
          selected: Boolean(override.selected) && !alreadyPromoted,
          studentId: enr.studentId,
          fromClassId: enr.classId,
          fromSectionId: enr.sectionId,
          fromRollNumber: enr.rollNumber,
          toClassId,
          toSectionId,
          toRollNumber: override.toRollNumber ?? defaultRoll,
          status: override.status || 'Promoted',
          remarks: override.remarks ?? 'Annual academic progression',
        } as DraftPromotionRow,
      };
    });
  }, [db.enrollments, db.students, db.classes, db.sections, db.promotions, fromSessionId, toSessionId, sourceClassFilter, destClasses, destSections, drafts]);

  const updateDraft = (studentId: string, patch: Partial<DraftPromotionRow>) => {
    setDrafts((prev) => ({
      ...prev,
      [studentId]: { ...prev[studentId], ...patch },
    }));
  };

  const selectAllAvailable = (checked: boolean) => {
    const next: Record<string, Partial<DraftPromotionRow>> = { ...drafts };
    eligibleRows.forEach(({ stu, alreadyPromoted }) => {
      if (stu && !alreadyPromoted) {
        next[stu.id] = { ...next[stu.id], selected: checked };
      }
    });
    setDrafts(next);
  };

  const applyBulkDestination = () => {
    const selectedIds = eligibleRows.filter((r) => r.row.selected).map((r) => r.row.studentId);
    if (selectedIds.length === 0) {
      showToast('error', 'No Students Selected', 'Select at least one student to apply bulk destination settings.');
      return;
    }
    const next = { ...drafts };
    selectedIds.forEach((id) => {
      next[id] = {
        ...next[id],
        ...(bulkToClassId ? { toClassId: bulkToClassId } : {}),
        ...(bulkToSectionId ? { toSectionId: bulkToSectionId } : {}),
        status: bulkStatus,
      };
    });
    setDrafts(next);
    showToast('info', 'Bulk Applied', `Updated destination for ${selectedIds.length} selected student(s).`);
  };

  const handleExecutePromotion = () => {
    const selectedItems = eligibleRows.filter((r) => r.row.selected).map((r) => r.row);
    if (selectedItems.length === 0) {
      showToast('error', 'No Students Selected', 'Check at least one student to promote.');
      return;
    }
    if (selectedItems.some((i) => (i.status === 'Promoted' || i.status === 'Retained') && (!i.toClassId || !i.toSectionId || !i.toRollNumber.trim()))) {
      showToast('error', 'Missing Destination', 'Ensure destination class, section, and new roll number are filled for all promoted/retained students.');
      return;
    }

    const res = promoteStudents({
      fromSessionId,
      toSessionId,
      items: selectedItems,
    });
    if (res.ok) {
      showToast('success', 'Promotion Complete', res.message);
      setDrafts({});
    } else {
      showToast('error', 'Promotion Blocked', res.message);
    }
  };

  const handleExportHistory = () => {
    exportToCsv(
      'master_school_promotion_history.csv',
      ['Date', 'Student ID', 'Student Name', 'From Session', 'From Class', 'From Roll', 'To Session', 'To Class', 'To Roll', 'Status', 'Remarks'],
      db.promotions.map((p) => [
        p.promotedDate,
        p.studentId,
        db.students.find((s) => s.id === p.studentId)?.fullName || '',
        db.sessions.find((s) => s.id === p.fromSessionId)?.name || '',
        db.classes.find((c) => c.id === p.fromClassId)?.name || '',
        p.fromRollNumber,
        db.sessions.find((s) => s.id === p.toSessionId)?.name || '',
        db.classes.find((c) => c.id === p.toClassId)?.name || '',
        p.toRollNumber,
        p.status,
        p.remarks,
      ])
    );
    showToast('success', 'Exported', 'Promotion report exported to CSV.');
  };

  const selectedCount = eligibleRows.filter((r) => r.row.selected).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Student Promotion Management</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Session-to-session progression · Preserves permanent Student ID and all previous academic records
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportHistory}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" /> Export Promotion Report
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

      {/* Step 1: Session Transition & Filter */}
      <div className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs font-bold text-slate-800 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-200">
          Step 1 · Select Source & Destination Academic Sessions
        </div>
        <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              From Academic Session
            </label>
            <select
              value={fromSessionId}
              onChange={(e) => {
                setFromSessionId(e.target.value);
                setSourceClassFilter('all');
                setDrafts({});
              }}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
            >
              {db.sessions.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.status})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              To Academic Session
            </label>
            <select
              value={toSessionId}
              onChange={(e) => {
                setToSessionId(e.target.value);
                setDrafts({});
              }}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
            >
              {db.sessions.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.status})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Filter Source Class
            </label>
            <select
              value={sourceClassFilter}
              onChange={(e) => setSourceClassFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="all">All Classes</option>
              {sourceClasses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Step 2: Bulk Assignment & Promotion Staging Roster */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/70 p-4 text-xs lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="w-full font-bold text-slate-900 sm:w-auto dark:text-slate-100">
              Step 2 · Bulk Assign ({selectedCount} selected):
            </span>
            <select
              value={bulkToClassId}
              onChange={(e) => {
                setBulkToClassId(e.target.value);
                setBulkToSectionId(destSections.find((s) => s.classId === e.target.value)?.id || '');
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 sm:w-auto sm:py-1.5 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">Destination Class...</option>
              {destClasses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              value={bulkToSectionId}
              onChange={(e) => setBulkToSectionId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 sm:w-auto sm:py-1.5 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">Destination Section...</option>
              {destSections
                .filter((s) => !bulkToClassId || s.classId === bulkToClassId)
                .map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
            </select>
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value as PromotionRecord['status'])}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 sm:w-auto sm:py-1.5 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="Promoted">Promoted</option>
              <option value="Retained">Retained</option>
              <option value="Left School">Left School</option>
              <option value="Transferred">Transferred</option>
            </select>
            <button
              type="button"
              onClick={applyBulkDestination}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-blue-900 hover:bg-slate-100 sm:w-auto sm:py-1.5 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-300"
            >
              Apply to Selected
            </button>
          </div>

          <button
            type="button"
            onClick={handleExecutePromotion}
            disabled={selectedCount === 0}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 font-semibold text-white hover:bg-blue-950 disabled:opacity-40 sm:w-auto"
          >
            <ArrowUpRight className="h-4 w-4" /> Step 3 · Execute Promotion ({selectedCount})
          </button>
        </div>
        {eligibleRows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<CheckSquare className="h-6 w-6" />}
              title="No enrollments in source session"
              description="Select a source academic session with enrolled students."
            />
          </div>
        ) : (
          <>
            {/* Mobile Promotion Staging Cards */}
            <div className="md:hidden">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-800/60">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    aria-label="Select all eligible students"
                    onChange={(e) => selectAllAvailable(e.target.checked)}
                    className="h-4 w-4 rounded text-blue-700"
                  />
                  Select All Eligible
                </label>
                <span className="font-mono text-[11px] text-slate-500">{selectedCount} selected</span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {eligibleRows.map(({ stu, fromCls, fromSec, alreadyPromoted, row }) => (
                  <div
                    key={row.studentId}
                    className={`space-y-3 p-4 text-xs ${alreadyPromoted ? 'bg-slate-50/70 opacity-75 dark:bg-slate-800/20' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <label className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          disabled={alreadyPromoted}
                          checked={row.selected}
                          onChange={(e) => updateDraft(row.studentId, { selected: e.target.checked })}
                          className="mt-0.5 h-4 w-4 rounded text-blue-700 disabled:opacity-40"
                        />
                        <div>
                          <p className="font-bold text-slate-900 dark:text-slate-100">{stu?.fullName}</p>
                          <p className="font-mono text-[11px] text-blue-700 dark:text-blue-300">{row.studentId}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            From: {fromCls?.name} · {fromSec?.name} (<span className="font-mono">{row.fromRollNumber}</span>)
                          </p>
                        </div>
                      </label>
                      {alreadyPromoted && (
                        <span className="shrink-0 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400">
                          Processed
                        </span>
                      )}
                    </div>

                    {!alreadyPromoted && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-500">Decision</label>
                          <select
                            value={row.status}
                            onChange={(e) => updateDraft(row.studentId, { status: e.target.value as PromotionRecord['status'] })}
                            className="min-h-[38px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                          >
                            <option value="Promoted">Promoted</option>
                            <option value="Retained">Retained</option>
                            <option value="Left School">Left School</option>
                            <option value="Transferred">Transferred</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-500">Destination Class</label>
                          <select
                            disabled={row.status === 'Left School' || row.status === 'Transferred'}
                            value={row.toClassId}
                            onChange={(e) => {
                              const cid = e.target.value;
                              const sec = destSections.find((s) => s.classId === cid);
                              updateDraft(row.studentId, { toClassId: cid, toSectionId: sec?.id || '' });
                            }}
                            className="min-h-[38px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800"
                          >
                            {destClasses.map((c) => (
                              <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-500">Destination Section</label>
                          <select
                            disabled={row.status === 'Left School' || row.status === 'Transferred'}
                            value={row.toSectionId}
                            onChange={(e) => updateDraft(row.studentId, { toSectionId: e.target.value })}
                            className="min-h-[38px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800"
                          >
                            {destSections
                              .filter((s) => s.classId === row.toClassId)
                              .map((s) => (
                                <option key={s.id} value={s.id}>{s.name}</option>
                              ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-500">New Roll No</label>
                          <input
                            type="text"
                            disabled={row.status === 'Left School' || row.status === 'Transferred'}
                            value={row.toRollNumber}
                            onChange={(e) => updateDraft(row.studentId, { toRollNumber: e.target.value })}
                            className="min-h-[38px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Desktop Promotion Staging Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <tr>
                    <th className="px-3 py-3">
                      <input
                        type="checkbox"
                        aria-label="Select all eligible students"
                        onChange={(e) => selectAllAvailable(e.target.checked)}
                        className="h-4 w-4 rounded text-blue-700"
                      />
                    </th>
                    <th className="px-3 py-3 font-semibold">Student (Permanent ID)</th>
                    <th className="px-3 py-3 font-semibold">Previous Placement</th>
                    <th className="px-3 py-3 font-semibold">Decision</th>
                    <th className="px-3 py-3 font-semibold">Destination Class</th>
                    <th className="px-3 py-3 font-semibold">Destination Section</th>
                    <th className="px-3 py-3 font-semibold">New Roll No</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {eligibleRows.map(({ stu, fromCls, fromSec, alreadyPromoted, row }) => (
                    <tr key={row.studentId} className={alreadyPromoted ? 'bg-slate-50/70 opacity-70 dark:bg-slate-800/20' : ''}>
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          disabled={alreadyPromoted}
                          checked={row.selected}
                          onChange={(e) => updateDraft(row.studentId, { selected: e.target.checked })}
                          className="h-4 w-4 rounded text-blue-700 disabled:opacity-40"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{stu?.fullName}</p>
                        <p className="font-mono text-[11px] text-blue-700 dark:text-blue-300">{row.studentId}</p>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                        {fromCls?.name} · {fromSec?.name} (<span className="font-mono">{row.fromRollNumber}</span>)
                      </td>
                      <td className="px-3 py-2.5">
                        {alreadyPromoted ? (
                          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            Already Processed
                          </span>
                        ) : (
                          <select
                            value={row.status}
                            onChange={(e) => updateDraft(row.studentId, { status: e.target.value as PromotionRecord['status'] })}
                            className="rounded-md border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                          >
                            <option value="Promoted">Promoted</option>
                            <option value="Retained">Retained</option>
                            <option value="Left School">Left School</option>
                            <option value="Transferred">Transferred</option>
                          </select>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          disabled={alreadyPromoted || row.status === 'Left School' || row.status === 'Transferred'}
                          value={row.toClassId}
                          onChange={(e) => {
                            const cid = e.target.value;
                            const sec = destSections.find((s) => s.classId === cid);
                            updateDraft(row.studentId, { toClassId: cid, toSectionId: sec?.id || '' });
                          }}
                          className="rounded-md border border-slate-300 px-2 py-1 text-xs disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800"
                        >
                          {destClasses.map((c) => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          disabled={alreadyPromoted || row.status === 'Left School' || row.status === 'Transferred'}
                          value={row.toSectionId}
                          onChange={(e) => updateDraft(row.studentId, { toSectionId: e.target.value })}
                          className="rounded-md border border-slate-300 px-2 py-1 text-xs disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800"
                        >
                          {destSections
                            .filter((s) => s.classId === row.toClassId)
                            .map((s) => (
                              <option key={s.id} value={s.id}>{s.name}</option>
                            ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          disabled={alreadyPromoted || row.status === 'Left School' || row.status === 'Transferred'}
                          value={row.toRollNumber}
                          onChange={(e) => updateDraft(row.studentId, { toRollNumber: e.target.value })}
                          className="w-24 rounded-md border border-slate-300 px-2 py-1 font-mono text-xs disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Promotion History */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Complete Promotion History ({db.promotions.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/60">
              <tr>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Student (Permanent ID)</th>
                <th className="px-3 py-2">Previous Session & Class</th>
                <th className="px-3 py-2">New Session & Class</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {db.promotions.map((p) => {
                const stu = db.students.find((s) => s.id === p.studentId);
                const fs = db.sessions.find((s) => s.id === p.fromSessionId)?.name;
                const ts = db.sessions.find((s) => s.id === p.toSessionId)?.name;
                const fc = db.classes.find((c) => c.id === p.fromClassId)?.name;
                const tc = db.classes.find((c) => c.id === p.toClassId)?.name;
                const fsec = db.sections.find((s) => s.id === p.fromSectionId)?.name;
                const tsec = db.sections.find((s) => s.id === p.toSectionId)?.name;
                return (
                  <tr key={p.id}>
                    <td className="px-3 py-2 tabular-nums">{formatDateShort(p.promotedDate)}</td>
                    <td className="px-3 py-2 font-semibold">{stu?.fullName} <span className="font-mono text-slate-500">({p.studentId})</span></td>
                    <td className="px-3 py-2">{fs} · {fc} {fsec} ({p.fromRollNumber})</td>
                    <td className="px-3 py-2 font-medium text-blue-800 dark:text-blue-300">
                      <ArrowRight className="mr-1 inline h-3 w-3" />
                      {ts} · {tc} {tsec} ({p.toRollNumber})
                    </td>
                    <td className="px-3 py-2"><StatusLabel status={p.status} /></td>
                    <td className="px-3 py-2 text-slate-500">{p.remarks}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <PrintPreviewModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        title="Student Promotion Report"
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b-2 border-slate-300 bg-slate-100">
                <th className="p-2 whitespace-nowrap">Date</th>
                <th className="p-2 whitespace-nowrap">Permanent ID</th>
                <th className="p-2">Student Name</th>
                <th className="p-2">Previous Placement</th>
                <th className="p-2">New Placement</th>
                <th className="p-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {db.promotions.map((p) => {
                const stu = db.students.find((s) => s.id === p.studentId);
                const fs = db.sessions.find((s) => s.id === p.fromSessionId)?.name;
                const ts = db.sessions.find((s) => s.id === p.toSessionId)?.name;
                const fc = db.classes.find((c) => c.id === p.fromClassId)?.name;
                const tc = db.classes.find((c) => c.id === p.toClassId)?.name;
                return (
                  <tr key={p.id} className="border-b border-slate-200">
                    <td className="p-2 tabular-nums whitespace-nowrap">{formatDateShort(p.promotedDate)}</td>
                    <td className="p-2 font-mono whitespace-nowrap">{p.studentId}</td>
                    <td className="p-2 font-semibold">{stu?.fullName}</td>
                    <td className="p-2">{fs} · {fc} ({p.fromRollNumber})</td>
                    <td className="p-2">{ts} · {tc} ({p.toRollNumber})</td>
                    <td className="p-2">{p.status}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </PrintPreviewModal>
    </div>
  );
};
