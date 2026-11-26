import React, { useMemo, useState } from 'react';
import { Edit3, Eye, Globe, Lock, Megaphone, Plus, Search, Trash2 } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { useToast } from '../context/ToastContext';
import { Notice, NoticeAudience, NoticeCategory, NoticeStatus } from '../types/school';
import { formatDateShort } from '../utils/exportPrint';
import { ConfirmDialog, EmptyState, Modal, StatusLabel } from '../components/ui/CommonUI';

const CATEGORIES: NoticeCategory[] = ['General', 'Academic', 'Examination', 'Fee', 'Holiday', 'Events'];
const AUDIENCES: NoticeAudience[] = ['All', 'Teachers', 'Parents', 'Students'];

export const NoticesPage: React.FC = () => {
  const { db, selectedSession, selectedSessionId, addNotice, updateNotice, deleteNotice, toggleNoticePublish } = useSchool();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | NoticeCategory>('all');
  const [audienceFilter, setAudienceFilter] = useState<'all' | NoticeAudience>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | NoticeStatus>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState<Notice | null>(null);
  const [viewingNotice, setViewingNotice] = useState<Notice | null>(null);
  const [deletingNotice, setDeletingNotice] = useState<Notice | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<NoticeCategory>('General');
  const [audience, setAudience] = useState<NoticeAudience>('All');
  const [publishDate, setPublishDate] = useState(new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<NoticeStatus>('Published');
  const [content, setContent] = useState('');

  const filteredNotices = useMemo(() => {
    return db.notices
      .filter((n) => categoryFilter === 'all' || n.category === categoryFilter)
      .filter((n) => audienceFilter === 'all' || n.audience === audienceFilter)
      .filter((n) => statusFilter === 'all' || n.status === statusFilter)
      .filter((n) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q);
      })
      .sort((a, b) => b.publishDate.localeCompare(a.publishDate));
  }, [db.notices, categoryFilter, audienceFilter, statusFilter, search]);

  const openAdd = () => {
    setEditingNotice(null);
    setTitle('');
    setCategory('General');
    setAudience('All');
    setPublishDate(new Date().toISOString().slice(0, 10));
    setStatus('Published');
    setContent('');
    setFormOpen(true);
  };

  const openEdit = (n: Notice) => {
    setEditingNotice(n);
    setTitle(n.title);
    setCategory(n.category);
    setAudience(n.audience);
    setPublishDate(n.publishDate);
    setStatus(n.status);
    setContent(n.content);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      showToast('error', 'Validation Error', 'Notice title and message body are required.');
      return;
    }
    if (editingNotice) {
      const res = updateNotice({
        ...editingNotice,
        title: title.trim(),
        category,
        audience,
        publishDate,
        status,
        content: content.trim(),
      });
      showToast(res.ok ? 'success' : 'error', 'Notices', res.message);
      if (res.ok) setFormOpen(false);
    } else {
      const res = addNotice({
        sessionId: selectedSessionId,
        title: title.trim(),
        category,
        audience,
        publishDate,
        status,
        content: content.trim(),
        createdBy: db.settings.adminProfile.name,
      });
      showToast(res.ok ? 'success' : 'error', 'Notices', res.message);
      if (res.ok) setFormOpen(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Notices & Messages</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Broadcast school announcements to Teachers, Parents, and Students · Session {selectedSession.name}
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950"
        >
          <Plus className="h-4 w-4" /> Create Notice
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notice title or content..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs focus:border-blue-900 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value as 'all' | NoticeCategory)} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
          <option value="all">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={audienceFilter} onChange={(e) => setAudienceFilter(e.target.value as 'all' | NoticeAudience)} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
          <option value="all">All Audiences</option>
          {AUDIENCES.map((a) => <option key={a} value={a}>To: {a}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'all' | NoticeStatus)} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
          <option value="all">All Statuses</option>
          <option value="Published">Published</option>
          <option value="Unpublished">Unpublished</option>
        </select>
      </div>

      {/* Notices List */}
      {filteredNotices.length === 0 ? (
        <EmptyState icon={<Megaphone className="h-6 w-6" />} title="No notices found" description="Adjust your search or create a new school notice." />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredNotices.map((notice) => (
            <div key={notice.id} className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[11px] font-semibold text-blue-900 dark:text-blue-400">
                    {notice.category} · Audience: {notice.audience} · {formatDateShort(notice.publishDate)}
                  </p>
                  <StatusLabel status={notice.status} />
                </div>
                <h3 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">{notice.title}</h3>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{notice.content}</p>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                <span className="text-[11px] text-slate-400">By {notice.createdBy}</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setViewingNotice(notice)}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 dark:border-slate-700"
                  >
                    <Eye className="h-3 w-3" /> View
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const res = toggleNoticePublish(notice.id);
                      showToast(res.ok ? 'success' : 'error', 'Notice Status', res.message);
                    }}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 dark:border-slate-700"
                  >
                    {notice.status === 'Published' ? <><Lock className="h-3 w-3" /> Unpublish</> : <><Globe className="h-3 w-3" /> Publish</>}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(notice)}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400"
                  >
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingNotice(notice)}
                    aria-label="Delete notice"
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editingNotice ? 'Edit Notice' : 'Create Notice / Announcement'}>
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block font-semibold">Notice Title *</label>
            <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
            <div>
              <label className="mb-1 block font-semibold">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as NoticeCategory)} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Send To</label>
              <select value={audience} onChange={(e) => setAudience(e.target.value as NoticeAudience)} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800">
                {AUDIENCES.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Publish Date</label>
              <input type="date" value={publishDate} onChange={(e) => setPublishDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as NoticeStatus)} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800">
                <option value="Published">Published</option>
                <option value="Unpublished">Unpublished</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold">Message Content *</label>
            <textarea rows={4} required value={content} onChange={(e) => setContent(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 font-semibold">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2 font-semibold text-white hover:bg-blue-950">Save Notice</button>
          </div>
        </form>
      </Modal>

      {/* View Notice Modal */}
      <Modal open={Boolean(viewingNotice)} onClose={() => setViewingNotice(null)} title={viewingNotice?.title || ''}>
        {viewingNotice && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500">
              <span>{viewingNotice.category} · Audience: <strong>{viewingNotice.audience}</strong> · {formatDateShort(viewingNotice.publishDate)}</span>
              <StatusLabel status={viewingNotice.status} />
            </div>
            <p className="rounded-lg border border-slate-200 bg-slate-50 p-4 leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-200">
              {viewingNotice.content}
            </p>
            <p className="text-[11px] text-slate-500">Published by {viewingNotice.createdBy}</p>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingNotice)}
        onClose={() => setDeletingNotice(null)}
        onConfirm={() => {
          if (!deletingNotice) return;
          const res = deleteNotice(deletingNotice.id);
          showToast(res.ok ? 'success' : 'error', 'Notice Deleted', res.message);
        }}
        title="Delete Notice?"
        message={`Are you sure you want to delete "${deletingNotice?.title || ''}"?`}
        confirmLabel="Delete Notice"
        danger
      />
    </div>
  );
};
