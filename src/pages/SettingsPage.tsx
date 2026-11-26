import React, { useState } from 'react';
import { Eye, EyeOff, Lock, RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useToast } from '../context/ToastContext';
import { SchoolSettings } from '../types/school';
import { INITIAL_SEED_DATA } from '../data/seedData';
import { OFFICIAL_SCHOOL_NAME } from '../utils/exportPrint';
import { ConfirmDialog, SchoolLogo } from '../components/ui/CommonUI';

export const SettingsPage: React.FC = () => {
  const { db, updateSettings, changeAdminPassword, resetDemoData } = useSchool();
  const { showToast } = useToast();

  const [form, setForm] = useState<SchoolSettings>(() => db.settings);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateSettings({
      ...form,
      schoolName: OFFICIAL_SCHOOL_NAME,
    });
    showToast(res.ok ? 'success' : 'error', 'Settings Saved', res.message);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd !== confirmPwd) {
      showToast('error', 'Mismatch', 'New password and confirmation do not match.');
      return;
    }
    setSavingPwd(true);
    try {
      const res = await changeAdminPassword(currentPwd, newPwd);
      showToast(res.ok ? 'success' : 'error', 'Password Update', res.message);
      if (res.ok) {
        setCurrentPwd('');
        setNewPwd('');
        setConfirmPwd('');
      }
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="flex items-center gap-3.5">
          <div className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5 dark:border-slate-800">
            <SchoolLogo imgClassName="h-11 w-auto object-contain" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">System Settings</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {OFFICIAL_SCHOOL_NAME} institutional details, academic rules, fee defaults, exam scale, and preferences
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setResetDialogOpen(true)}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:bg-slate-900 dark:text-red-400"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
        </button>
      </div>

      {/* Grouped Settings Sheet */}
      <form
        onSubmit={handleSaveSettings}
        className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Group 1: Official Institutional Details */}
        <section className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-12 lg:p-6">
          <div className="lg:col-span-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">School Identity & Contact</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Official school name and uploaded crest logo are locked and applied across Login, Sidebar, Reports, Fee Challans, and Result Cards.
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-900 dark:text-blue-400">
              <Lock className="h-3.5 w-3.5" /> Identity Locked: {OFFICIAL_SCHOOL_NAME}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 lg:col-span-8">
            <div>
              <label className="mb-1 block font-semibold">Official School Name</label>
              <input
                type="text"
                value={OFFICIAL_SCHOOL_NAME}
                readOnly
                className="w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Principal Name</label>
              <input
                type="text"
                value={form.principalName}
                onChange={(e) => setForm({ ...form, principalName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Tagline</label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Primary Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Official Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">City</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold">Campus Address</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
        </section>

        {/* Group 2: Academic, Fee & Attendance Policies */}
        <section className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-12 lg:p-6">
          <div className="lg:col-span-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Academic, Fee & Attendance Defaults</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Default section capacities, roll numbering prefixes, currency label, challan format, and attendance thresholds.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 lg:col-span-8 lg:grid-cols-4">
            <div>
              <label className="mb-1 block font-semibold">Section Capacity</label>
              <input
                type="number"
                value={form.academicSettings.defaultSectionCapacity}
                onChange={(e) =>
                  setForm({
                    ...form,
                    academicSettings: { ...form.academicSettings, defaultSectionCapacity: Number(e.target.value) },
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Default Pass %</label>
              <input
                type="number"
                value={form.academicSettings.defaultPassPercentage}
                onChange={(e) =>
                  setForm({
                    ...form,
                    academicSettings: { ...form.academicSettings, defaultPassPercentage: Number(e.target.value) },
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Working Days / Mo</label>
              <input
                type="number"
                value={form.academicSettings.defaultWorkingDays}
                onChange={(e) =>
                  setForm({
                    ...form,
                    academicSettings: { ...form.academicSettings, defaultWorkingDays: Number(e.target.value) },
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Roll No Prefix</label>
              <input
                type="text"
                value={form.academicSettings.rollNumberPrefix}
                onChange={(e) =>
                  setForm({
                    ...form,
                    academicSettings: { ...form.academicSettings, rollNumberPrefix: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Currency Symbol</label>
              <input
                type="text"
                value={form.feeSettings.currencySymbol}
                onChange={(e) =>
                  setForm({ ...form, feeSettings: { ...form.feeSettings, currencySymbol: e.target.value } })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Challan Prefix</label>
              <input
                type="text"
                value={form.feeSettings.challanPrefix}
                onChange={(e) =>
                  setForm({ ...form, feeSettings: { ...form.feeSettings, challanPrefix: e.target.value } })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">School Start Time</label>
              <input
                type="time"
                value={form.attendanceSettings.schoolStartTime}
                onChange={(e) =>
                  setForm({
                    ...form,
                    attendanceSettings: { ...form.attendanceSettings, schoolStartTime: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Min Attendance %</label>
              <input
                type="number"
                value={form.attendanceSettings.minimumAttendancePercent}
                onChange={(e) =>
                  setForm({
                    ...form,
                    attendanceSettings: {
                      ...form.attendanceSettings,
                      minimumAttendancePercent: Number(e.target.value),
                    },
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
        </section>

        {/* Group 3: Exam Grading Scale */}
        <section className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-12 lg:p-6">
          <div className="lg:col-span-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Examination Grading Scale (%)</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Minimum percentage boundaries applied when generating term result cards and GPA summaries.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-5 lg:col-span-8">
            <div>
              <label className="mb-1 block font-semibold">Grade A+</label>
              <input
                type="number"
                value={form.examSettings.gradeAPlusMin}
                onChange={(e) =>
                  setForm({ ...form, examSettings: { ...form.examSettings, gradeAPlusMin: Number(e.target.value) } })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Grade A</label>
              <input
                type="number"
                value={form.examSettings.gradeAMin}
                onChange={(e) =>
                  setForm({ ...form, examSettings: { ...form.examSettings, gradeAMin: Number(e.target.value) } })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Grade B</label>
              <input
                type="number"
                value={form.examSettings.gradeBMin}
                onChange={(e) =>
                  setForm({ ...form, examSettings: { ...form.examSettings, gradeBMin: Number(e.target.value) } })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Grade C</label>
              <input
                type="number"
                value={form.examSettings.gradeCMin}
                onChange={(e) =>
                  setForm({ ...form, examSettings: { ...form.examSettings, gradeCMin: Number(e.target.value) } })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="mb-1 block font-semibold">Grade D (Pass)</label>
              <input
                type="number"
                value={form.examSettings.gradeDMin}
                onChange={(e) =>
                  setForm({ ...form, examSettings: { ...form.examSettings, gradeDMin: Number(e.target.value) } })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
        </section>

        {/* Group 4: Interface Preferences & Admin Display Profile */}
        <section className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-12 lg:p-6">
          <div className="lg:col-span-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Display & Administrator Profile</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Control workspace appearance, dense table padding, breadcrumb visibility, and signed-in display profile.
            </p>
          </div>
          <div className="space-y-4 text-xs lg:col-span-8">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2.5 dark:border-slate-700">
                <span className="font-medium">Dark Mode</span>
                <input
                  type="checkbox"
                  checked={form.uiPreferences.darkMode}
                  onChange={(e) =>
                    setForm({ ...form, uiPreferences: { ...form.uiPreferences, darkMode: e.target.checked } })
                  }
                  className="h-4 w-4 rounded text-blue-900"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2.5 dark:border-slate-700">
                <span className="font-medium">Compact Table Rows</span>
                <input
                  type="checkbox"
                  checked={form.uiPreferences.compactTables}
                  onChange={(e) =>
                    setForm({ ...form, uiPreferences: { ...form.uiPreferences, compactTables: e.target.checked } })
                  }
                  className="h-4 w-4 rounded text-blue-900"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2.5 dark:border-slate-700">
                <span className="font-medium">Header Breadcrumbs</span>
                <input
                  type="checkbox"
                  checked={form.uiPreferences.showBreadcrumbs}
                  onChange={(e) =>
                    setForm({ ...form, uiPreferences: { ...form.uiPreferences, showBreadcrumbs: e.target.checked } })
                  }
                  className="h-4 w-4 rounded text-blue-900"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold">Admin Display Name</label>
                <input
                  type="text"
                  value={form.adminProfile.name}
                  onChange={(e) =>
                    setForm({ ...form, adminProfile: { ...form.adminProfile, name: e.target.value } })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Admin Email</label>
                <input
                  type="email"
                  value={form.adminProfile.email}
                  onChange={(e) =>
                    setForm({ ...form, adminProfile: { ...form.adminProfile, email: e.target.value } })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Save Bar */}
        <div className="flex items-center justify-end bg-slate-50/70 px-5 py-3.5 dark:bg-slate-800/40">
          <button
            type="submit"
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-blue-900 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-950 sm:w-auto"
          >
            <Save className="h-4 w-4" /> Save Settings
          </button>
        </div>
      </form>

      {/* Change Admin Password */}
      <form
        onSubmit={handlePasswordChange}
        className="grid grid-cols-1 gap-5 rounded-lg border border-slate-200 bg-white p-5 lg:grid-cols-12 lg:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="lg:col-span-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-red-700 dark:text-red-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Security & Password</h3>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Update the administrator portal password (saved locally in this browser).
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:col-span-8 lg:grid-cols-4">
          <div className="relative">
            <input
              type={showCurrentPwd ? 'text' : 'password'}
              required
              value={currentPwd}
              onChange={(e) => setCurrentPwd(e.target.value)}
              placeholder="Current Password"
              className="w-full rounded-lg border border-slate-300 py-2 pl-3 pr-9 dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="button"
              onClick={() => setShowCurrentPwd((v) => !v)}
              aria-label={showCurrentPwd ? 'Hide current password' : 'Show current password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              {showCurrentPwd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
          <div className="relative">
            <input
              type={showNewPwd ? 'text' : 'password'}
              required
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              placeholder="New Password (min 6)"
              className="w-full rounded-lg border border-slate-300 py-2 pl-3 pr-9 dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="button"
              onClick={() => setShowNewPwd((v) => !v)}
              aria-label={showNewPwd ? 'Hide new password' : 'Show new password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              {showNewPwd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
          <div className="relative">
            <input
              type={showConfirmPwd ? 'text' : 'password'}
              required
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              placeholder="Confirm Password"
              className="w-full rounded-lg border border-slate-300 py-2 pl-3 pr-9 dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPwd((v) => !v)}
              aria-label={showConfirmPwd ? 'Hide confirm password' : 'Show confirm password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              {showConfirmPwd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
          <button
            type="submit"
            disabled={savingPwd}
            className="min-h-[40px] rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-blue-900 dark:hover:bg-blue-950"
          >
            {savingPwd ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={resetDialogOpen}
        onClose={() => setResetDialogOpen(false)}
        onConfirm={() => {
          resetDemoData();
          setForm(INITIAL_SEED_DATA.settings);
          showToast('info', 'Demo Data Restored', 'All localStorage records have been reset to initial Master School System data.');
        }}
        title="Reset Demo Data?"
        message="This will restore all students, parents, teachers, sessions, fees, exams, and settings in localStorage back to the initial demonstration dataset."
        confirmLabel="Reset Data"
        danger
      />
    </div>
  );
};
