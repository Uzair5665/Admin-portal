import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  Link2,
  Plus,
  RotateCcw,
  Search,
  Unlink,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useToast } from '../context/ToastContext';
import { Parent, ParentRelation, ParentStatus } from '../types/school';
import { formatDateShort } from '../utils/exportPrint';
import { ConfirmDialog, EmptyState, Modal, Pagination, StatusLabel } from '../components/ui/CommonUI';

export const ParentsPage: React.FC = () => {
  const {
    db,
    selectedSessionId,
    generateNextParentId,
    addParent,
    updateParent,
    updateParentStatus,
    linkStudentsToParent,
    unlinkStudentFromParent,
  } = useSchool();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'multi' | 'single'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ParentStatus>('all');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [formOpen, setFormOpen] = useState(false);
  const [editingParent, setEditingParent] = useState<Parent | null>(null);
  const [viewingParent, setViewingParent] = useState<Parent | null>(null);
  const [statusActionTarget, setStatusActionTarget] = useState<{ parent: Parent; nextStatus: ParentStatus } | null>(null);
  const [linkModalParent, setLinkModalParent] = useState<Parent | null>(null);

  const renderParentStatusBadge = (status: ParentStatus = 'Active') => {
    if (status === 'Inactive') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span>Inactive</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>Active</span>
      </span>
    );
  };

  // Parent Form State
  const [fullName, setFullName] = useState('');
  const [relation, setRelation] = useState<ParentRelation>('Father');
  const [cnicOrId, setCnicOrId] = useState('');
  const [phone, setPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [email, setEmail] = useState('');
  const [defaultPassword, setDefaultPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showDefaultPassword, setShowDefaultPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [occupation, setOccupation] = useState('');
  const [address, setAddress] = useState('');

  // Add / Edit Parent: Searchable Multi-Select Student Picker
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [studentPickerSearch, setStudentPickerSearch] = useState('');
  const [studentDropdownOpen, setStudentDropdownOpen] = useState(false);

  // Link Existing Student(s) Modal State
  const [linkSelectedIds, setLinkSelectedIds] = useState<string[]>([]);
  const [linkSearch, setLinkSearch] = useState('');
  const [linkUnlinkedOnly, setLinkUnlinkedOnly] = useState(false);
  const [linkRelation, setLinkRelation] = useState<ParentRelation>('Father');

  // Catalog of all students with Class & Section metadata (prioritizing selectedSessionId, falling back to latest enrollment)
  const studentOptions = useMemo(() => {
    return db.students
      .filter((stu) => stu.status !== 'Left')
      .map((stu) => {
        const enr =
          db.enrollments.find((e) => e.studentId === stu.id && e.sessionId === selectedSessionId) ||
          db.enrollments.find((e) => e.studentId === stu.id);
        const cls = enr ? db.classes.find((c) => c.id === enr.classId) : undefined;
        const sec = enr ? db.sections.find((s) => s.id === enr.sectionId) : undefined;
        const currentParent = stu.parentId ? db.parents.find((p) => p.id === stu.parentId) : undefined;
        return {
          student: stu,
          className: cls?.name || 'Unassigned',
          sectionName: sec?.name || '—',
          currentParent,
        };
      });
  }, [db.students, db.enrollments, db.classes, db.sections, db.parents, selectedSessionId]);

  const filteredPickerStudents = useMemo(() => {
    const q = studentPickerSearch.trim().toLowerCase();
    return studentOptions.filter((opt) => {
      if (!q) return true;
      return (
        opt.student.fullName.toLowerCase().includes(q) ||
        opt.student.id.toLowerCase().includes(q) ||
        opt.className.toLowerCase().includes(q) ||
        opt.sectionName.toLowerCase().includes(q)
      );
    });
  }, [studentOptions, studentPickerSearch]);

  const filteredLinkModalStudents = useMemo(() => {
    if (!linkModalParent) return [];
    const q = linkSearch.trim().toLowerCase();
    return studentOptions.filter((opt) => {
      // Prevent duplicate linking to the same parent
      if (opt.student.parentId === linkModalParent.id) return false;
      if (linkUnlinkedOnly && Boolean(opt.student.parentId)) return false;
      if (!q) return true;
      return (
        opt.student.fullName.toLowerCase().includes(q) ||
        opt.student.id.toLowerCase().includes(q) ||
        opt.className.toLowerCase().includes(q) ||
        opt.sectionName.toLowerCase().includes(q)
      );
    });
  }, [studentOptions, linkModalParent, linkSearch, linkUnlinkedOnly]);

  const parentRows = useMemo(() => {
    return db.parents
      .map((parent) => {
        const children = db.students.filter((s) => s.parentId === parent.id);
        return { parent, children };
      })
      .filter(({ parent, children }) => {
        const parentStatus: ParentStatus = parent.status || 'Active';
        if (statusFilter !== 'all' && parentStatus !== statusFilter) return false;
        if (filterType === 'multi' && children.length < 2) return false;
        if (filterType === 'single' && children.length !== 1) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const childMatch = children.some((c) => c.fullName.toLowerCase().includes(q) || c.id.toLowerCase().includes(q));
          const match =
            parent.fullName.toLowerCase().includes(q) ||
            parent.id.toLowerCase().includes(q) ||
            parent.phone.toLowerCase().includes(q) ||
            parent.email.toLowerCase().includes(q) ||
            childMatch;
          if (!match) return false;
        }
        return true;
      });
  }, [db.parents, db.students, statusFilter, filterType, search]);

  const totalPages = Math.max(1, Math.ceil(parentRows.length / pageSize));
  const paginatedRows = parentRows.slice((page - 1) * pageSize, page * pageSize);

  const openAddParent = () => {
    setEditingParent(null);
    setFullName('');
    setRelation('Father');
    setCnicOrId('');
    setPhone('');
    setAlternatePhone('');
    setEmail('');
    setDefaultPassword('');
    setConfirmPassword('');
    setShowDefaultPassword(false);
    setShowConfirmPassword(false);
    setOccupation('');
    setAddress('');
    setSelectedStudentIds([]);
    setStudentPickerSearch('');
    setStudentDropdownOpen(false);
    setFormOpen(true);
  };

  const openEditParent = (p: Parent) => {
    setEditingParent(p);
    setFullName(p.fullName);
    setRelation(p.relation);
    setCnicOrId(p.cnicOrId);
    setPhone(p.phone);
    setAlternatePhone(p.alternatePhone || '');
    setEmail(p.email);
    setDefaultPassword('');
    setConfirmPassword('');
    setShowDefaultPassword(false);
    setShowConfirmPassword(false);
    setOccupation(p.occupation);
    setAddress(p.address);
    setSelectedStudentIds(db.students.filter((s) => s.parentId === p.id && s.status !== 'Left').map((s) => s.id));
    setStudentPickerSearch('');
    setStudentDropdownOpen(false);
    setFormOpen(true);
  };

  const toggleStudentSelection = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const handleSaveParent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !email.trim()) {
      showToast('error', 'Validation Error', 'Parent full name, phone number, and email address are required.');
      return;
    }

    if (!editingParent) {
      if (defaultPassword.length < 6) {
        showToast('error', 'Password Required', 'Default password must be at least 6 characters.');
        return;
      }
      if (defaultPassword !== confirmPassword) {
        showToast('error', 'Password Mismatch', 'Default password and confirm password do not match.');
        return;
      }
    } else if (defaultPassword || confirmPassword) {
      if (defaultPassword.length < 6) {
        showToast('error', 'Invalid Password', 'New password must be at least 6 characters.');
        return;
      }
      if (defaultPassword !== confirmPassword) {
        showToast('error', 'Password Mismatch', 'New password and confirm password do not match.');
        return;
      }
    }

    if (editingParent) {
      const res = updateParent(
        {
          ...editingParent,
          fullName: fullName.trim(),
          relation,
          cnicOrId: cnicOrId.trim(),
          phone: phone.trim(),
          alternatePhone: alternatePhone.trim() || undefined,
          email: email.trim().toLowerCase(),
          occupation: occupation.trim() || 'Not specified',
          address: address.trim() || '—',
        },
        selectedStudentIds,
        defaultPassword ? { password: defaultPassword, confirmPassword } : undefined
      );
      if (res.ok) {
        showToast('success', 'Parent Updated', res.message);
        setFormOpen(false);
      } else {
        showToast('error', 'Update Failed', res.message);
      }
    } else {
      const res = addParent(
        {
          fullName: fullName.trim(),
          relation,
          cnicOrId: cnicOrId.trim(),
          phone: phone.trim(),
          alternatePhone: alternatePhone.trim() || undefined,
          email: email.trim().toLowerCase(),
          occupation: occupation.trim() || 'Not specified',
          address: address.trim() || '—',
        },
        selectedStudentIds,
        { password: defaultPassword, confirmPassword }
      );
      if (res.ok) {
        showToast('success', 'Parent Registered', res.message);
        setFormOpen(false);
      } else {
        showToast('error', 'Registration Failed', res.message);
      }
    }
  };

  const handleLinkStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkModalParent) return;
    if (linkSelectedIds.length === 0) {
      showToast('error', 'No Student Selected', 'Please select one or more existing students to link.');
      return;
    }
    const res = linkStudentsToParent(linkSelectedIds, linkModalParent.id, linkRelation);
    if (res.ok) {
      showToast('success', 'Students Linked', res.message);
      setLinkModalParent(null);
    } else {
      showToast('error', 'Link Failed', res.message);
    }
  };

  const handleUnlinkChild = (studentId: string) => {
    const res = unlinkStudentFromParent(studentId);
    if (res.ok) {
      showToast('success', 'Student Unlinked', res.message);
    } else {
      showToast('error', 'Unlink Failed', res.message);
    }
  };

  const openLinkStudentModal = (parent: Parent) => {
    setLinkModalParent(parent);
    setLinkSelectedIds([]);
    setLinkSearch('');
    setLinkUnlinkedOnly(false);
    setLinkRelation(parent.relation);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Parents Management</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Register parent profiles and manage parent-child relationships exclusively in the Admin Panel
          </p>
        </div>
        <button
          type="button"
          onClick={openAddParent}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950"
        >
          <Plus className="h-4 w-4" /> Add Parent
        </button>
      </div>

      {/* Unified Parents Workspace */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-800/40">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by parent name, ID, phone, email, or child name..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | ParentStatus);
                setPage(1);
              }}
              aria-label="Filter parents by status"
              className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="all">All Parents</option>
              <option value="Active">Active Parents</option>
              <option value="Inactive">Inactive Parents</option>
            </select>
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
              {([
                { id: 'all', label: 'All Parents' },
                { id: 'multi', label: 'Multi-Child Families' },
                { id: 'single', label: 'Single Child' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFilterType(tab.id);
                    setPage(1);
                  }}
                  className={`min-h-[34px] flex-1 sm:flex-none rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    filterType === tab.id
                      ? 'bg-white text-blue-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        {parentRows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="No parent profiles found"
              description="Adjust your search filter or register a new parent profile."
            />
          </div>
        ) : (
          <>
            {/* Mobile Parent Cards */}
            <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
              {paginatedRows.map(({ parent, children }) => {
                const parentStatus: ParentStatus = parent.status || 'Active';
                const isInactive = parentStatus === 'Inactive';
                return (
                <div key={parent.id} className="space-y-3 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-semibold text-blue-800 dark:text-blue-300">{parent.id}</p>
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{parent.fullName}</p>
                      <p className="text-[11px] text-slate-500">
                        Relationship: {parent.relation}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {renderParentStatusBadge(parentStatus)}
                      <span className="text-[11px] font-semibold tabular-nums text-blue-900 dark:text-blue-300">
                        {children.length} {children.length === 1 ? 'Child' : 'Children'}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1 rounded-lg bg-slate-50 p-2.5 text-[11px] dark:bg-slate-800/50">
                    <p><span className="text-slate-500">Phone:</span> <strong className="tabular-nums">{parent.phone}</strong></p>
                    <p className="truncate"><span className="text-slate-500">Email:</span> <strong>{parent.email}</strong></p>
                    <p><span className="text-slate-500">Students:</span> <strong>{children.map((c) => c.fullName).join(', ') || 'None yet'}</strong></p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setViewingParent(parent)}
                      className="flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                    >
                      <Eye className="h-3.5 w-3.5" /> View
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditParent(parent)}
                      className="flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      disabled={isInactive}
                      onClick={() => openLinkStudentModal(parent)}
                      title={isInactive ? 'Reactivate parent account to link students' : 'Link student to parent'}
                      className="flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:text-emerald-400"
                    >
                      <Link2 className="h-3.5 w-3.5" /> Link Student
                    </button>
                    {isInactive ? (
                      <button
                        type="button"
                        onClick={() => setStatusActionTarget({ parent, nextStatus: 'Active' })}
                        className="flex min-h-[36px] items-center justify-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/30 dark:text-emerald-300 dark:hover:bg-emerald-950/50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Reactivate
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setStatusActionTarget({ parent, nextStatus: 'Inactive' })}
                        className="flex min-h-[36px] items-center justify-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-950/50"
                      >
                        <UserX className="h-3.5 w-3.5" /> Deactivate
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
                    <th className="px-4 py-3 font-semibold">Parent ID</th>
                    <th className="px-4 py-3 font-semibold">Parent Name</th>
                    <th className="px-4 py-3 font-semibold">Contact &amp; Email</th>
                    <th className="px-4 py-3 font-semibold">Linked Children</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginatedRows.map(({ parent, children }) => {
                    const parentStatus: ParentStatus = parent.status || 'Active';
                    const isInactive = parentStatus === 'Inactive';
                    return (
                    <tr key={parent.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-mono font-semibold text-blue-800 tabular-nums dark:text-blue-300">
                        {parent.id}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{parent.fullName}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Relationship: {parent.relation}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800 tabular-nums dark:text-slate-200">{parent.phone}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{parent.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {children.length} {children.length === 1 ? 'Child' : 'Children'}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {children.map((c) => c.fullName).join(', ') || 'No children linked yet'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {renderParentStatusBadge(parentStatus)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingParent(parent)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                          >
                            <Eye className="h-3.5 w-3.5" /> View
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditParent(parent)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            disabled={isInactive}
                            onClick={() => openLinkStudentModal(parent)}
                            title={isInactive ? 'Reactivate parent account to link students' : 'Link student to parent'}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:text-emerald-400"
                          >
                            <Link2 className="h-3.5 w-3.5" /> Link Student
                          </button>
                          {isInactive ? (
                            <button
                              type="button"
                              onClick={() => setStatusActionTarget({ parent, nextStatus: 'Active' })}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/30 dark:text-emerald-300 dark:hover:bg-emerald-950/50"
                            >
                              <RotateCcw className="h-3.5 w-3.5" /> Reactivate
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setStatusActionTarget({ parent, nextStatus: 'Inactive' })}
                              className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-950/50"
                            >
                              <UserX className="h-3.5 w-3.5" /> Deactivate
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
            <Pagination page={page} totalPages={totalPages} totalItems={parentRows.length} pageSize={pageSize} onPageChange={setPage} />
          </>
        )}
      </div>

      {/* Add / Edit Parent Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingParent ? `Edit Parent — ${editingParent.id}` : `Add Parent Profile (${generateNextParentId()})`}
        subtitle="Unique parent profile shared across all children in the family."
      >
        <form onSubmit={handleSaveParent} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold">Parent Full Name *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Tariq Mahmood"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Relationship with Student *</label>
            <select
              value={relation}
              onChange={(e) => setRelation(e.target.value as ParentRelation)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="Father">Father</option>
              <option value="Guardian">Guardian</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Phone Number *</label>
            <input
              type="text"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+92 300 0000000"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="parent@example.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {editingParent ? 'New Password (Optional)' : 'Default Password *'}
            </label>
            <div className="relative">
              <input
                type={showDefaultPassword ? 'text' : 'password'}
                required={!editingParent}
                value={defaultPassword}
                onChange={(e) => setDefaultPassword(e.target.value)}
                placeholder={editingParent ? 'Leave blank to keep existing' : 'Minimum 6 characters'}
                className="w-full rounded-lg border border-slate-300 py-2 pl-3 pr-9 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="button"
                onClick={() => setShowDefaultPassword((v) => !v)}
                aria-label={showDefaultPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                {showDefaultPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {editingParent ? 'Confirm New Password' : 'Confirm Password *'}
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                required={!editingParent || Boolean(defaultPassword)}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full rounded-lg border border-slate-300 py-2 pl-3 pr-9 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                {showConfirmPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">CNIC / National ID</label>
            <input
              type="text"
              value={cnicOrId}
              onChange={(e) => setCnicOrId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Occupation</label>
            <input
              type="text"
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold">Residential Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Optional residential address"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          {/* Searchable Multi-Select Existing Student Linking */}
          <div className="sm:col-span-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                  Link Existing Student(s)
                </label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Search and select one or more previously registered students to link automatically.
                </p>
              </div>
              <span className="text-[11px] font-semibold text-blue-900 dark:text-blue-300">
                {selectedStudentIds.length} selected
              </span>
            </div>

            {/* Selected Student Chips */}
            {selectedStudentIds.length > 0 && (
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                {selectedStudentIds.map((sid) => {
                  const opt = studentOptions.find((o) => o.student.id === sid);
                  if (!opt) return null;
                  return (
                    <span
                      key={sid}
                      className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-900 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-200"
                    >
                      <span className="font-semibold">{opt.student.fullName}</span>
                      <span className="font-mono text-[10px] text-blue-700 dark:text-blue-300">({opt.student.id})</span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">
                        · {opt.className} / {opt.sectionName}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleStudentSelection(sid)}
                        aria-label={`Remove ${opt.student.fullName}`}
                        className="ml-0.5 rounded p-0.5 text-blue-700 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-blue-900"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            {/* Searchable Dropdown Trigger & Panel */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setStudentDropdownOpen((open) => !open)}
                className="flex w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-xs text-slate-700 hover:border-blue-900 focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <span className="truncate">
                  {selectedStudentIds.length === 0
                    ? 'Select registered student(s) by Name, ID, Class, or Section...'
                    : `${selectedStudentIds.length} student(s) selected — click to add or change`}
                </span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${studentDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {studentDropdownOpen && (
                <div className="mt-1.5 overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
                  <div className="border-b border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-800/60">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={studentPickerSearch}
                        onChange={(e) => setStudentPickerSearch(e.target.value)}
                        placeholder="Search student name, ID, class, or section..."
                        className="w-full rounded-md border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="max-h-52 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                    {filteredPickerStudents.length === 0 ? (
                      <p className="p-3 text-center text-[11px] text-slate-500">No students match your search.</p>
                    ) : (
                      filteredPickerStudents.map((opt) => {
                        const isSelected = selectedStudentIds.includes(opt.student.id);
                        const linkedElsewhere =
                          opt.currentParent && (!editingParent || opt.currentParent.id !== editingParent.id);
                        return (
                          <button
                            key={opt.student.id}
                            type="button"
                            onClick={() => toggleStudentSelection(opt.student.id)}
                            className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
                              isSelected
                                ? 'bg-blue-50/90 dark:bg-blue-950/40'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                  isSelected
                                    ? 'border-blue-900 bg-blue-900 text-white'
                                    : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800'
                                }`}
                              >
                                {isSelected && <Check className="h-3 w-3" />}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                                  {opt.student.fullName}{' '}
                                  <span className="font-mono text-[11px] font-medium text-blue-800 dark:text-blue-300">
                                    ({opt.student.id})
                                  </span>
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Class: {opt.className} · Section: {opt.sectionName}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 text-[10px] font-semibold ${
                                !opt.currentParent
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : linkedElsewhere
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-blue-800 dark:text-blue-300'
                              }`}
                            >
                              {!opt.currentParent
                                ? 'Unlinked'
                                : linkedElsewhere
                                ? `Linked: ${opt.currentParent.fullName}`
                                : 'Linked Here'}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 sm:col-span-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold">
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-900 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-950"
            >
              {editingParent ? 'Save Changes' : 'Create Parent Profile'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Parent Profile & Children Modal */}
      <Modal
        open={Boolean(viewingParent)}
        onClose={() => setViewingParent(null)}
        title={viewingParent ? `${viewingParent.fullName} (${viewingParent.id})` : ''}
        subtitle="Parent Contact Information & Linked Children"
        maxWidth="max-w-3xl"
      >
        {viewingParent && (() => {
          const children = db.students.filter((s) => s.parentId === viewingParent.id);
          return (
            <div className="space-y-5 text-xs">
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-800/40">
                <div><span className="text-slate-500">Parent Full Name:</span> <strong>{viewingParent.fullName}</strong></div>
                <div><span className="text-slate-500">Relationship:</span> <strong>{viewingParent.relation}</strong></div>
                <div><span className="text-slate-500">Phone:</span> <strong className="tabular-nums">{viewingParent.phone}</strong></div>
                <div><span className="text-slate-500">Email:</span> <strong>{viewingParent.email}</strong></div>
                <div><span className="text-slate-500">CNIC / ID:</span> <strong className="font-mono">{viewingParent.cnicOrId || '—'}</strong></div>
                <div><span className="text-slate-500">Occupation:</span> <strong>{viewingParent.occupation}</strong></div>
                <div>
                  <span className="text-slate-500">Default Password Record:</span>{' '}
                  <strong className={viewingParent.hasPassword ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300'}>
                    {viewingParent.hasPassword ? 'Recorded (Admin Only)' : 'Not Set'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Account Status:</span>{' '}
                  <span className="ml-1 inline-block align-middle">
                    {renderParentStatusBadge(viewingParent.status || 'Active')}
                  </span>
                </div>
                <div className="sm:col-span-2"><span className="text-slate-500">Address:</span> <strong>{viewingParent.address}</strong></div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Children Under This Parent ({children.length})
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={(viewingParent.status || 'Active') === 'Inactive'}
                    onClick={() => openLinkStudentModal(viewingParent)}
                    title={(viewingParent.status || 'Active') === 'Inactive' ? 'Reactivate parent account to link students' : 'Link student'}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-3 py-1.5 font-semibold text-white hover:bg-blue-950 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Link2 className="h-3.5 w-3.5" /> Link Existing Student
                  </button>
                </div>
              </div>

              {children.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-slate-500">
                  No students linked to this parent yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] text-left">
                    <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                      <tr>
                        <th className="px-3 py-2">Permanent ID</th>
                        <th className="px-3 py-2">Child Name</th>
                        <th className="px-3 py-2">Current Class</th>
                        <th className="px-3 py-2">Admission Date</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {children.map((ch) => {
                        const enr = db.enrollments.find((e) => e.studentId === ch.id && e.sessionId === selectedSessionId);
                        const cls = enr ? db.classes.find((c) => c.id === enr.classId) : undefined;
                        const sec = enr ? db.sections.find((s) => s.id === enr.sectionId) : undefined;
                        return (
                          <tr key={ch.id}>
                            <td className="px-3 py-2 font-mono font-semibold text-blue-700 dark:text-blue-300">{ch.id}</td>
                            <td className="px-3 py-2 font-semibold">{ch.fullName}</td>
                            <td className="px-3 py-2">{cls ? `${cls.name} (${sec?.name}) · Roll ${enr?.rollNumber}` : '—'}</td>
                            <td className="px-3 py-2 tabular-nums">{formatDateShort(ch.admissionDate)}</td>
                            <td className="px-3 py-2"><StatusLabel status={ch.status} /></td>
                            <td className="px-3 py-2 text-right">
                              <button
                                type="button"
                                onClick={() => handleUnlinkChild(ch.id)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/30"
                              >
                                <Unlink className="h-3 w-3" /> Unlink
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Link Existing Student(s) Modal */}
      <Modal
        open={Boolean(linkModalParent)}
        onClose={() => setLinkModalParent(null)}
        title={`Link Existing Students to ${linkModalParent?.fullName || ''}`}
        subtitle={`Parent ID: ${linkModalParent?.id || ''} — select one or more registered students`}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleLinkStudent} className="space-y-4 text-xs">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="font-semibold text-slate-800 dark:text-slate-200">
                Search Students ({linkSelectedIds.length} selected)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={linkUnlinkedOnly}
                  onChange={(e) => setLinkUnlinkedOnly(e.target.checked)}
                  className="rounded border-slate-300 text-blue-900 focus:ring-blue-900"
                />
                Show unlinked students only
              </label>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={linkSearch}
                onChange={(e) => setLinkSearch(e.target.value)}
                placeholder="Search by Student Name, ID, Class, or Section..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-3 text-xs focus:border-blue-900 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
              {filteredLinkModalStudents.length === 0 ? (
                <p className="p-4 text-center text-slate-500">No eligible students match your search.</p>
              ) : (
                filteredLinkModalStudents.map((opt) => {
                  const checked = linkSelectedIds.includes(opt.student.id);
                  return (
                    <button
                      key={opt.student.id}
                      type="button"
                      onClick={() =>
                        setLinkSelectedIds((prev) =>
                          prev.includes(opt.student.id)
                            ? prev.filter((id) => id !== opt.student.id)
                            : [...prev, opt.student.id]
                        )
                      }
                      className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors ${
                        checked ? 'bg-blue-50/90 dark:bg-blue-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? 'border-blue-900 bg-blue-900 text-white'
                              : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                            {opt.student.fullName}{' '}
                            <span className="font-mono text-[11px] text-blue-800 dark:text-blue-300">
                              ({opt.student.id})
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Class: {opt.className} · Section: {opt.sectionName}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 text-[10px] font-semibold ${
                          opt.currentParent ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {opt.currentParent ? `Reassign from ${opt.currentParent.fullName}` : 'Unlinked'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold">Relationship with Student</label>
            <select
              value={linkRelation}
              onChange={(e) => setLinkRelation(e.target.value as ParentRelation)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="Father">Father</option>
              <option value="Guardian">Guardian</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setLinkModalParent(null)} className="rounded-lg border border-slate-200 px-4 py-2 font-semibold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={linkSelectedIds.length === 0}
              className="rounded-lg bg-blue-900 px-4 py-2 font-semibold text-white hover:bg-blue-950 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Link Selected ({linkSelectedIds.length})
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(statusActionTarget)}
        onClose={() => setStatusActionTarget(null)}
        onConfirm={() => {
          if (!statusActionTarget) return;
          const { parent, nextStatus } = statusActionTarget;
          const res = updateParentStatus(parent.id, nextStatus);
          if (res.ok) {
            showToast(
              'success',
              nextStatus === 'Inactive' ? 'Parent Deactivated' : 'Parent Reactivated',
              res.message
            );
            if (viewingParent?.id === parent.id) {
              setViewingParent((prev) => (prev ? { ...prev, status: nextStatus } : prev));
            }
          } else {
            showToast('error', 'Action Failed', res.message);
          }
          setStatusActionTarget(null);
        }}
        title={
          statusActionTarget?.nextStatus === 'Inactive'
            ? 'Deactivate Parent Account'
            : 'Reactivate Parent Account'
        }
        message={
          statusActionTarget?.nextStatus === 'Inactive'
            ? 'Are you sure you want to deactivate this parent account?'
            : 'Are you sure you want to reactivate this parent account?'
        }
        confirmLabel={
          statusActionTarget?.nextStatus === 'Inactive'
            ? 'Confirm Deactivation'
            : 'Confirm Reactivation'
        }
        danger={statusActionTarget?.nextStatus === 'Inactive'}
      />
    </div>
  );
};
