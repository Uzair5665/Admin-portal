import React, { useMemo, useState } from 'react';
import { AlertCircle, Calendar, Edit3, Plus, Printer, Trash2 } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useToast } from '../context/ToastContext';
import { TimetableEntry, Weekday } from '../types/school';
import { EmptyState, Modal, PrintPreviewModal } from '../components/ui/CommonUI';

const WEEKDAYS: Weekday[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const TimetablePage: React.FC = () => {
  const {
    db,
    selectedSession,
    selectedSessionId,
    isSelectedSessionReadOnly,
    addTimetableEntry,
    updateTimetableEntry,
    deleteTimetableEntry,
  } = useSchool();
  const { showToast } = useToast();

  const sessionClasses = useMemo(
    () => db.classes.filter((c) => c.sessionId === selectedSessionId).sort((a, b) => a.numericLevel - b.numericLevel),
    [db.classes, selectedSessionId]
  );
  const sessionSections = useMemo(
    () => db.sections.filter((s) => s.sessionId === selectedSessionId),
    [db.sections, selectedSessionId]
  );

  const [selectedClassId, setSelectedClassId] = useState(sessionClasses[3]?.id || sessionClasses[0]?.id || '');
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [viewMode, setViewMode] = useState<'weekly' | 'daily'>('weekly');
  const [selectedDay, setSelectedDay] = useState<Weekday>('Monday');
  const [printOpen, setPrintOpen] = useState(false);

  // Form Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimetableEntry | null>(null);
  const [conflictError, setConflictError] = useState('');
  const [day, setDay] = useState<Weekday>('Monday');
  const [periodNumber, setPeriodNumber] = useState(1);
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('08:45');
  const [subjectId, setSubjectId] = useState(db.subjects[0]?.id || '');
  const [teacherId, setTeacherId] = useState(db.teachers[0]?.id || '');
  const [room, setRoom] = useState('R-204');

  const resolvedClassId = sessionClasses.some((c) => c.id === selectedClassId)
    ? selectedClassId
    : sessionClasses[0]?.id || '';

  const matchingSections = sessionSections.filter((s) => s.classId === resolvedClassId);
  const resolvedSectionId = matchingSections.some((s) => s.id === selectedSectionId)
    ? selectedSectionId
    : matchingSections[0]?.id || '';

  const activeSection = db.sections.find((s) => s.id === resolvedSectionId);
  const activeClass = db.classes.find((c) => c.id === resolvedClassId);

  const sectionEntries = useMemo(() => {
    return db.timetable
      .filter((t) => t.sessionId === selectedSessionId && t.sectionId === resolvedSectionId)
      .sort((a, b) => a.periodNumber - b.periodNumber || a.startTime.localeCompare(b.startTime));
  }, [db.timetable, selectedSessionId, resolvedSectionId]);

  const openAdd = (presetDay?: Weekday) => {
    setEditingEntry(null);
    setConflictError('');
    setDay(presetDay || selectedDay);
    setPeriodNumber(1);
    setStartTime('08:00');
    setEndTime('08:45');
    setSubjectId(db.subjects[0]?.id || '');
    setTeacherId(db.teachers.find((t) => t.status === 'Active')?.id || db.teachers[0]?.id || '');
    setRoom(activeSection?.roomNumber || 'R-101');
    setFormOpen(true);
  };

  const openEdit = (entry: TimetableEntry) => {
    setEditingEntry(entry);
    setConflictError('');
    setDay(entry.day);
    setPeriodNumber(entry.periodNumber);
    setStartTime(entry.startTime);
    setEndTime(entry.endTime);
    setSubjectId(entry.subjectId);
    setTeacherId(entry.teacherId);
    setRoom(entry.room);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setConflictError('');
    if (!resolvedClassId || !resolvedSectionId || !subjectId || !teacherId) {
      setConflictError('Class, section, subject, and teacher are required.');
      return;
    }

    const payload = {
      sessionId: selectedSessionId,
      classId: resolvedClassId,
      sectionId: resolvedSectionId,
      day,
      periodNumber: Number(periodNumber),
      startTime,
      endTime,
      subjectId,
      teacherId,
      room: room.trim(),
    };

    const res = editingEntry
      ? updateTimetableEntry({ ...payload, id: editingEntry.id })
      : addTimetableEntry(payload);

    if (res.ok) {
      showToast('success', 'Timetable Saved', res.message);
      setFormOpen(false);
    } else {
      setConflictError(res.message);
      showToast('error', 'Schedule Conflict', res.message);
    }
  };

  const daysToDisplay = viewMode === 'weekly' ? WEEKDAYS : [selectedDay];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Timetable Management</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Session-wise weekly & daily schedules with automatic teacher, section, and room conflict prevention · {selectedSession.name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPrintOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Printer className="h-3.5 w-3.5" /> Print Timetable
          </button>
          <button
            type="button"
            disabled={isSelectedSessionReadOnly || !resolvedSectionId}
            onClick={() => openAdd()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-40"
          >
            <Plus className="h-4 w-4" /> Add Period Slot
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-center">
          <select
            value={resolvedClassId}
            onChange={(e) => {
              setSelectedClassId(e.target.value);
              const firstSec = sessionSections.find((s) => s.classId === e.target.value);
              setSelectedSectionId(firstSec?.id || '');
            }}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold sm:w-auto dark:border-slate-700 dark:bg-slate-800"
          >
            {sessionClasses.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select
            value={resolvedSectionId}
            onChange={(e) => setSelectedSectionId(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold sm:w-auto dark:border-slate-700 dark:bg-slate-800"
          >
            {matchingSections.map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({s.roomNumber})</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex w-full items-center gap-1 rounded-lg bg-slate-100 p-1 sm:w-auto dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`min-h-[34px] flex-1 rounded-md px-3 py-1.5 text-xs font-semibold sm:flex-none ${
                viewMode === 'weekly' ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-700 dark:text-white' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Weekly Timetable
            </button>
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`min-h-[34px] flex-1 rounded-md px-3 py-1.5 text-xs font-semibold sm:flex-none ${
                viewMode === 'daily' ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-700 dark:text-white' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Daily View
            </button>
          </div>
          {viewMode === 'daily' && (
            <select
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value as Weekday)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold sm:w-auto dark:border-slate-700 dark:bg-slate-800"
            >
              {WEEKDAYS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Timetable Grid / Matrix */}
      {!resolvedSectionId ? (
        <EmptyState icon={<Calendar className="h-6 w-6" />} title="No section selected" description="Create a class and section first to configure timetables." />
      ) : (
        <>
          {/* Structured Weekly Matrix (Desktop lg+) */}
          {viewMode === 'weekly' && (() => {
            const periods = Array.from(
              new Set([1, 2, 3, 4, ...sectionEntries.map((e) => e.periodNumber)])
            ).sort((a, b) => a - b);
            return (
              <div className="hidden overflow-hidden rounded-lg border border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                      <tr>
                        <th className="w-24 border-r border-slate-200 px-3 py-3 font-semibold dark:border-slate-800">Period</th>
                        {WEEKDAYS.map((d) => (
                          <th key={d} className="border-r border-slate-200 px-3 py-3 font-semibold last:border-r-0 dark:border-slate-800">
                            <div className="flex items-center justify-between gap-1">
                              <span>{d}</span>
                              {!isSelectedSessionReadOnly && (
                                <button
                                  type="button"
                                  onClick={() => openAdd(d)}
                                  className="text-[11px] font-semibold text-blue-900 hover:underline dark:text-blue-400"
                                >
                                  + Add
                                </button>
                              )}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {periods.map((pNum) => (
                        <tr key={pNum} className="align-top">
                          <td className="border-r border-slate-200 bg-slate-50/50 px-3 py-3 font-mono font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-800/20 dark:text-slate-300">
                            Period {pNum}
                          </td>
                          {WEEKDAYS.map((d) => {
                            const cellSlots = sectionEntries.filter((e) => e.day === d && e.periodNumber === pNum);
                            return (
                              <td key={d} className="min-w-[155px] border-r border-slate-200 p-2.5 last:border-r-0 dark:border-slate-800">
                                {cellSlots.length === 0 ? (
                                  <span className="text-[11px] text-slate-300 dark:text-slate-700">—</span>
                                ) : (
                                  <div className="space-y-2">
                                    {cellSlots.map((slot) => {
                                      const sub = db.subjects.find((s) => s.id === slot.subjectId);
                                      const tch = db.teachers.find((t) => t.id === slot.teacherId);
                                      return (
                                        <div key={slot.id} className="space-y-1">
                                          <p className="font-mono text-[10px] font-semibold tabular-nums text-blue-900 dark:text-blue-300">
                                            {slot.startTime}–{slot.endTime} · {slot.room}
                                          </p>
                                          <p className="font-bold text-slate-900 dark:text-slate-100">{sub?.name}</p>
                                          <p className="text-[11px] text-slate-500 dark:text-slate-400">{tch?.fullName}</p>
                                          {!isSelectedSessionReadOnly && (
                                            <div className="flex items-center gap-2 pt-1 text-[11px]">
                                              <button type="button" onClick={() => openEdit(slot)} className="font-medium text-blue-900 hover:underline dark:text-blue-400">
                                                Edit
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  const res = deleteTimetableEntry(slot.id);
                                                  showToast(res.ok ? 'success' : 'error', 'Timetable', res.message);
                                                }}
                                                className="font-medium text-red-700 hover:underline dark:text-red-400"
                                              >
                                                Remove
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {/* Stacked Day View (Always shown for Daily View, and for Weekly on < lg screens) */}
          <div className={`space-y-4 ${viewMode === 'weekly' ? 'lg:hidden' : ''}`}>
            {daysToDisplay.map((d) => {
              const daySlots = sectionEntries.filter((e) => e.day === d);
              return (
                <div key={d} className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{d}</h3>
                    {!isSelectedSessionReadOnly && (
                      <button
                        type="button"
                        onClick={() => openAdd(d)}
                        className="text-xs font-semibold text-blue-900 hover:underline dark:text-blue-400"
                      >
                        + Add Slot
                      </button>
                    )}
                  </div>
                  {daySlots.length === 0 ? (
                    <p className="text-xs text-slate-400">No periods scheduled for {d}.</p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {daySlots.map((slot) => {
                        const sub = db.subjects.find((s) => s.id === slot.subjectId);
                        const tch = db.teachers.find((t) => t.id === slot.teacherId);
                        return (
                          <div key={slot.id} className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40">
                            <div>
                              <div className="flex items-center justify-between text-[11px] font-semibold text-blue-900 dark:text-blue-300">
                                <span>Period {slot.periodNumber}</span>
                                <span className="font-mono tabular-nums">{slot.startTime}–{slot.endTime}</span>
                              </div>
                              <p className="mt-1 font-bold text-slate-900 dark:text-slate-100">{sub?.name}</p>
                              <p className="mt-0.5 text-slate-600 dark:text-slate-400">{tch?.fullName}</p>
                              <p className="mt-0.5 font-mono text-[11px] text-slate-500">Room {slot.room}</p>
                            </div>
                            {!isSelectedSessionReadOnly && (
                              <div className="mt-2.5 flex justify-end gap-2 border-t border-slate-200 pt-2 dark:border-slate-700">
                                <button type="button" onClick={() => openEdit(slot)} className="text-blue-900 hover:underline dark:text-blue-400">
                                  <Edit3 className="inline h-3.5 w-3.5" /> Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const res = deleteTimetableEntry(slot.id);
                                    showToast(res.ok ? 'success' : 'error', 'Timetable', res.message);
                                  }}
                                  className="text-red-700 hover:underline dark:text-red-400"
                                >
                                  <Trash2 className="inline h-3.5 w-3.5" /> Remove
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Add / Edit Timetable Entry Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingEntry ? 'Edit Timetable Slot' : `Add Timetable Slot — ${activeClass?.name || ''} ${activeSection?.name || ''}`}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {conflictError && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{conflictError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">Day</label>
              <select value={day} onChange={(e) => setDay(e.target.value as Weekday)} className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                {WEEKDAYS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Period #</label>
              <input type="number" min={1} max={10} value={periodNumber} onChange={(e) => setPeriodNumber(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Start Time</label>
              <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">End Time</label>
              <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Subject</label>
              <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                {db.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Teacher</label>
              <select value={teacherId} onChange={(e) => setTeacherId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                {db.teachers.filter((t) => t.status !== 'Left').map((t) => (
                  <option key={t.id} value={t.id}>{t.fullName}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold">Classroom / Lab</label>
              <input type="text" required value={room} onChange={(e) => setRoom(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800" />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 font-semibold">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2 font-semibold text-white hover:bg-blue-950">Save Timetable Slot</button>
          </div>
        </form>
      </Modal>

      {/* Print Timetable */}
      <PrintPreviewModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        title={`Class Timetable — ${activeClass?.name || ''} ${activeSection?.name || ''} (${selectedSession.name})`}
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-left text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 p-2">Day</th>
                <th className="border border-slate-300 p-2">Period</th>
                <th className="border border-slate-300 p-2 whitespace-nowrap">Time</th>
                <th className="border border-slate-300 p-2">Subject</th>
                <th className="border border-slate-300 p-2">Teacher</th>
                <th className="border border-slate-300 p-2">Room</th>
              </tr>
            </thead>
            <tbody>
              {sectionEntries.map((slot) => (
                <tr key={slot.id}>
                  <td className="border border-slate-300 p-2 font-semibold">{slot.day}</td>
                  <td className="border border-slate-300 p-2 font-mono">P{slot.periodNumber}</td>
                  <td className="border border-slate-300 p-2 font-mono whitespace-nowrap">{slot.startTime}–{slot.endTime}</td>
                  <td className="border border-slate-300 p-2">{db.subjects.find((s) => s.id === slot.subjectId)?.name}</td>
                  <td className="border border-slate-300 p-2">{db.teachers.find((t) => t.id === slot.teacherId)?.fullName}</td>
                  <td className="border border-slate-300 p-2 font-mono">{slot.room}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PrintPreviewModal>
    </div>
  );
};
