import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowSquareOut,
  ArrowsClockwise,
  CheckCircle,
  ChatCircleText,
  Clock,
  Eye,
  EyeSlash,
  MagnifyingGlass,
  Megaphone,
  NotePencil,
  Plus,
  SealCheck,
  ShieldCheck,
  Sparkle,
  Star,
  Trash,
  UsersThree,
  WarningCircle,
} from '@phosphor-icons/react';
import { BottomSheet } from '../components/BottomSheet';
import { CollapsingHeader } from '../components/CollapsingHeader';
import { NEWS_SOURCES } from '../data/news';
import {
  computeAdminKpis,
  filterFeedbackTickets,
  filterUserDirectory,
  formatRelativeTimestamp,
  formatShortDateLabel,
  mergeAdminUserPages,
  sanitizeAnnouncementDraft,
  sanitizeAppUpdateDraft,
  type AdminAppUpdateRecord,
  type AdminFeedbackTicket,
  type AdminUserCounts,
  type AdminUserRecord,
  type AnnouncementCategory,
  type AnnouncementDraftInput,
  type AppUpdateDraftInput,
  type CampusAnnouncementRecord,
  type FeedbackCategory,
  type FeedbackStatus,
} from '../lib/adminLogic';
import {
  createAdminAnnouncement,
  createAdminAppUpdate,
  deleteAdminAnnouncement,
  deleteAdminAppUpdate,
  deleteAdminFeedbackTicket,
  fetchAdminAnnouncements,
  fetchAdminAppUpdates,
  fetchAdminFeedback,
  fetchAdminUserCounts,
  fetchAdminUsersPage,
  updateAdminAnnouncement,
  updateAdminAppUpdate,
  updateAdminFeedbackTicket,
  type AdminUsersCursor,
} from '../lib/firebase';

interface AdminScreenProps {
  adminUid: string;
  adminEmail: string;
  onToast: (msg: string, tone?: 'default' | 'success' | 'info') => void;
  onAnnouncementsUpdated: () => Promise<void>;
  onAppUpdatesUpdated?: () => Promise<void>;
}

type AdminSectionTab = 'feedback' | 'announcements' | 'updates' | 'users';

const CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  'broken-link': 'Broken Link',
  suggestion: 'Suggestion',
  bug: 'Bug Report',
  other: 'Other',
};

const ANNOUNCEMENT_CATEGORIES: AnnouncementCategory[] = [
  'Announcements',
  'Admissions',
  'Academic',
  'Campus Life',
];

const EMPTY_ANNOUNCEMENT_DRAFT: AnnouncementDraftInput = {
  title: '',
  summary: '',
  category: 'Announcements',
  dateLabel: '',
  readTime: '2 min read',
  sourceLabel: 'UMak One Advisory',
  url: NEWS_SOURCES.announcements,
  featured: false,
  active: true,
};

export const AdminScreen: React.FC<AdminScreenProps> = ({
  adminUid,
  adminEmail,
  onToast,
  onAnnouncementsUpdated,
  onAppUpdatesUpdated,
}) => {
  const [section, setSection] = useState<AdminSectionTab>('feedback');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [tickets, setTickets] = useState<AdminFeedbackTicket[]>([]);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [userCounts, setUserCounts] = useState<AdminUserCounts | null>(null);
  const [usersCursor, setUsersCursor] = useState<AdminUsersCursor | null>(null);
  const [hasMoreUsers, setHasMoreUsers] = useState(false);
  const [loadingMoreUsers, setLoadingMoreUsers] = useState(false);
  const [announcements, setAnnouncements] = useState<CampusAnnouncementRecord[]>([]);
  const [appUpdates, setAppUpdates] = useState<AdminAppUpdateRecord[]>([]);

  // Feedback filters & inline editing
  const [fbStatusFilter, setFbStatusFilter] = useState<'all' | FeedbackStatus>('all');
  const [fbCatFilter, setFbCatFilter] = useState<'all' | FeedbackCategory>('all');
  const [fbQuery, setFbQuery] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);
  const [confirmDeleteTicketId, setConfirmDeleteTicketId] = useState<string | null>(null);

  // User directory filters
  const [userFilter, setUserFilter] = useState<'all' | 'umak' | 'external'>('all');
  const [userQuery, setUserQuery] = useState('');

  // Announcement composer / editor sheet
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [draftAnn, setDraftAnn] = useState<AnnouncementDraftInput>(EMPTY_ANNOUNCEMENT_DRAFT);
  const [annError, setAnnError] = useState<string | null>(null);
  const [savingAnn, setSavingAnn] = useState(false);
  const [busyAnnId, setBusyAnnId] = useState<string | null>(null);
  const [confirmDeleteAnnId, setConfirmDeleteAnnId] = useState<string | null>(null);

  // App Updates (What's New) composer / editor sheet
  const [updateEditorOpen, setUpdateEditorOpen] = useState(false);
  const [editingUpdateId, setEditingUpdateId] = useState<string | null>(null);
  const [draftUpdateVersion, setDraftUpdateVersion] = useState('v2.5');
  const [draftUpdateTitle, setDraftUpdateTitle] = useState('');
  const [draftUpdateSummary, setDraftUpdateSummary] = useState('');
  const [draftUpdateHighlightsText, setDraftUpdateHighlightsText] = useState('');
  const [draftUpdateActive, setDraftUpdateActive] = useState(true);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [savingUpdate, setSavingUpdate] = useState(false);
  const [busyUpdateId, setBusyUpdateId] = useState<string | null>(null);
  const [confirmDeleteUpdateId, setConfirmDeleteUpdateId] = useState<string | null>(null);

  const loadAll = useCallback(async (showToast = false) => {
    setLoading(true);
    setLoadError(null);
    try {
      const [fbList, usersPage, exactCounts, annList, updList] = await Promise.all([
        fetchAdminFeedback(100),
        fetchAdminUsersPage({ pageSize: 100 }),
        fetchAdminUserCounts().catch(() => null),
        fetchAdminAnnouncements(50),
        fetchAdminAppUpdates(30).catch(() => []),
      ]);
      setTickets(fbList);
      setUsers(usersPage.users);
      setUsersCursor(usersPage.lastDoc);
      setHasMoreUsers(usersPage.hasMore);
      setUserCounts(exactCounts);
      setAnnouncements(annList);
      setAppUpdates(updList);
      setNoteDrafts((prev) => {
        const next = { ...prev };
        for (const t of fbList) {
          if (next[t.id] === undefined) {
            next[t.id] = t.adminNote;
          }
        }
        return next;
      });
      if (showToast) {
        onToast('Admin dashboard refreshed', 'success');
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('permission')
          ? 'Firestore denied admin access. Make sure rules are deployed and you are signed in with the verified admin account.'
          : 'Unable to load admin data right now. Check your connection and retry.';
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  const handleLoadMoreUsers = useCallback(async () => {
    if (!usersCursor || loadingMoreUsers || !hasMoreUsers) return;
    setLoadingMoreUsers(true);
    try {
      const nextPage = await fetchAdminUsersPage({
        pageSize: 100,
        cursor: usersCursor,
      });
      setUsers((prev) => mergeAdminUserPages(prev, nextPage.users));
      setUsersCursor(nextPage.lastDoc);
      setHasMoreUsers(nextPage.hasMore);
    } catch {
      onToast('Could not load additional student accounts.', 'info');
    } finally {
      setLoadingMoreUsers(false);
    }
  }, [hasMoreUsers, loadingMoreUsers, onToast, usersCursor]);

  useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  const kpis = useMemo(
    () => computeAdminKpis(users, tickets, announcements, userCounts),
    [users, tickets, announcements, userCounts]
  );

  const visibleTickets = useMemo(
    () =>
      filterFeedbackTickets(tickets, {
        status: fbStatusFilter,
        category: fbCatFilter,
        query: fbQuery,
      }),
    [tickets, fbStatusFilter, fbCatFilter, fbQuery]
  );

  const visibleUsers = useMemo(
    () =>
      filterUserDirectory(users, {
        filter: userFilter,
        query: userQuery,
      }),
    [users, userFilter, userQuery]
  );

  if (!adminUid) return null;

  const handleUpdateTicket = async (
    ticket: AdminFeedbackTicket,
    nextStatus: FeedbackStatus,
    noteOverride?: string
  ) => {
    const note = noteOverride !== undefined ? noteOverride : (noteDrafts[ticket.id] ?? ticket.adminNote);
    setBusyTicketId(ticket.id);
    try {
      await updateAdminFeedbackTicket(ticket.id, nextStatus, note);
      setTickets((prev) =>
        prev.map((item) =>
          item.id === ticket.id
            ? { ...item, status: nextStatus, adminNote: note.trim(), updatedAtMs: Date.now() }
            : item
        )
      );
      onToast(`Ticket marked as ${nextStatus}`, 'success');
    } catch {
      onToast('Could not update feedback ticket.', 'info');
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleDeleteTicket = async (ticketId: string) => {
    setBusyTicketId(ticketId);
    try {
      await deleteAdminFeedbackTicket(ticketId);
      setTickets((prev) => prev.filter((item) => item.id !== ticketId));
      setConfirmDeleteTicketId(null);
      onToast('Feedback ticket deleted', 'info');
    } catch {
      onToast('Could not delete feedback ticket.', 'info');
    } finally {
      setBusyTicketId(null);
    }
  };

  const openNewAnnouncement = () => {
    setEditingAnnId(null);
    setDraftAnn({
      ...EMPTY_ANNOUNCEMENT_DRAFT,
      dateLabel: formatShortDateLabel(),
    });
    setAnnError(null);
    setEditorOpen(true);
  };

  const openEditAnnouncement = (ann: CampusAnnouncementRecord) => {
    setEditingAnnId(ann.id);
    setDraftAnn({
      title: ann.title,
      summary: ann.summary,
      category: ann.category,
      dateLabel: ann.dateLabel,
      readTime: ann.readTime,
      sourceLabel: ann.sourceLabel,
      url: ann.url,
      featured: ann.featured,
      active: ann.active,
    });
    setAnnError(null);
    setEditorOpen(true);
  };

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = sanitizeAnnouncementDraft(draftAnn);
    if (!check.valid) {
      setAnnError(check.error);
      return;
    }
    setAnnError(null);
    setSavingAnn(true);
    try {
      if (editingAnnId) {
        await updateAdminAnnouncement(editingAnnId, check.data);
        onToast('Campus advisory updated', 'success');
      } else {
        await createAdminAnnouncement(adminUid, check.data);
        onToast('Campus advisory published live', 'success');
      }
      setEditorOpen(false);
      await Promise.all([loadAll(false), onAnnouncementsUpdated()]);
    } catch (err) {
      setAnnError(
        err instanceof Error ? err.message : 'Unable to save advisory right now.'
      );
    } finally {
      setSavingAnn(false);
    }
  };

  const handleToggleAnnouncementFlag = async (
    ann: CampusAnnouncementRecord,
    field: 'active' | 'featured'
  ) => {
    setBusyAnnId(ann.id);
    try {
      const updatedDraft: AnnouncementDraftInput = {
        title: ann.title,
        summary: ann.summary,
        category: ann.category,
        dateLabel: ann.dateLabel,
        readTime: ann.readTime,
        sourceLabel: ann.sourceLabel,
        url: ann.url,
        featured: field === 'featured' ? !ann.featured : ann.featured,
        active: field === 'active' ? !ann.active : ann.active,
      };
      await updateAdminAnnouncement(ann.id, updatedDraft);
      setAnnouncements((prev) =>
        prev.map((item) =>
          item.id === ann.id
            ? {
                ...item,
                featured: updatedDraft.featured,
                active: updatedDraft.active,
                updatedAtMs: Date.now(),
              }
            : item
        )
      );
      await onAnnouncementsUpdated();
      onToast(
        field === 'active'
          ? updatedDraft.active
            ? 'Advisory published to students'
            : 'Advisory archived'
          : updatedDraft.featured
          ? 'Pinned as featured advisory'
          : 'Unpinned from featured',
        'success'
      );
    } catch {
      onToast('Could not update advisory.', 'info');
    } finally {
      setBusyAnnId(null);
    }
  };

  const handleDeleteAnnouncement = async (annId: string) => {
    setBusyAnnId(annId);
    try {
      await deleteAdminAnnouncement(annId);
      setAnnouncements((prev) => prev.filter((item) => item.id !== annId));
      setConfirmDeleteAnnId(null);
      await onAnnouncementsUpdated();
      onToast('Advisory deleted', 'info');
    } catch {
      onToast('Could not delete advisory.', 'info');
    } finally {
      setBusyAnnId(null);
    }
  };

  const openNewAppUpdate = () => {
    setEditingUpdateId(null);
    setDraftUpdateVersion('v2.5');
    setDraftUpdateTitle('');
    setDraftUpdateSummary('');
    setDraftUpdateHighlightsText('');
    setDraftUpdateActive(true);
    setUpdateError(null);
    setUpdateEditorOpen(true);
  };

  const openEditAppUpdate = (upd: AdminAppUpdateRecord) => {
    setEditingUpdateId(upd.id);
    setDraftUpdateVersion(upd.version);
    setDraftUpdateTitle(upd.title);
    setDraftUpdateSummary(upd.summary);
    setDraftUpdateHighlightsText(upd.highlights.join('\n'));
    setDraftUpdateActive(upd.active);
    setUpdateError(null);
    setUpdateEditorOpen(true);
  };

  const handleSaveAppUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const highlights = draftUpdateHighlightsText
      .split('\n')
      .map((line) => line.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean);
    const draftPayload: AppUpdateDraftInput = {
      version: draftUpdateVersion,
      title: draftUpdateTitle,
      summary: draftUpdateSummary,
      highlights,
      dateLabel: formatShortDateLabel(),
      active: draftUpdateActive,
    };
    const check = sanitizeAppUpdateDraft(draftPayload);
    if (!check.valid) {
      setUpdateError(check.error);
      return;
    }
    setUpdateError(null);
    setSavingUpdate(true);
    try {
      if (editingUpdateId) {
        await updateAdminAppUpdate(editingUpdateId, check.data);
        onToast('App update release note saved', 'success');
      } else {
        await createAdminAppUpdate(adminUid, check.data);
        onToast("What's New update published to all students!", 'success');
      }
      setUpdateEditorOpen(false);
      await Promise.all([loadAll(false), onAppUpdatesUpdated?.()]);
    } catch (err) {
      setUpdateError(
        err instanceof Error ? err.message : 'Unable to save app update right now.'
      );
    } finally {
      setSavingUpdate(false);
    }
  };

  const handleToggleAppUpdateActive = async (upd: AdminAppUpdateRecord) => {
    setBusyUpdateId(upd.id);
    try {
      const nextActive = !upd.active;
      await updateAdminAppUpdate(upd.id, {
        version: upd.version,
        title: upd.title,
        summary: upd.summary,
        highlights: upd.highlights,
        dateLabel: upd.dateLabel,
        active: nextActive,
      });
      setAppUpdates((prev) =>
        prev.map((item) =>
          item.id === upd.id ? { ...item, active: nextActive, updatedAtMs: Date.now() } : item
        )
      );
      await onAppUpdatesUpdated?.();
      onToast(
        nextActive ? "Update published to What's New" : 'Update hidden from students',
        'success'
      );
    } catch {
      onToast('Could not update release visibility.', 'info');
    } finally {
      setBusyUpdateId(null);
    }
  };

  const handleDeleteAppUpdate = async (updateId: string) => {
    setBusyUpdateId(updateId);
    try {
      await deleteAdminAppUpdate(updateId);
      setAppUpdates((prev) => prev.filter((item) => item.id !== updateId));
      setConfirmDeleteUpdateId(null);
      await onAppUpdatesUpdated?.();
      onToast('App update deleted', 'info');
    } catch {
      onToast('Could not delete app update.', 'info');
    } finally {
      setBusyUpdateId(null);
    }
  };

  return (
    <div className="pb-32 lg:pb-12">
      <CollapsingHeader
        title="Admin Console"
        subtitle={`Private operator dashboard · ${adminEmail}`}
        rightAction={
          <button
            type="button"
            onClick={() => void loadAll(true)}
            disabled={loading}
            aria-label="Refresh admin dashboard"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-white dark:bg-white/10 border border-slate-200/80 dark:border-white/10 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-100 shadow-xs active:scale-[0.97] transition cursor-pointer disabled:opacity-60"
          >
            <ArrowsClockwise
              className={`h-4 w-4 text-[#1D4ED8] dark:text-[#FACC15] ${loading ? 'animate-spin' : ''}`}
              weight="bold"
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        }
      />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Verified Private Session Banner */}
        <section
          className="rounded-3xl p-5 text-white border border-white/15 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          style={{
            background:
              'radial-gradient(circle at 90% 18%, rgba(250, 204, 21, 0.25), transparent 44%), linear-gradient(135deg, #0B1F4B 0%, #17388A 55%, #1D4ED8 100%)',
          }}
        >
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FACC15] text-[#0B1F4B] shadow-inner">
              <ShieldCheck className="h-6 w-6" weight="fill" aria-hidden="true" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#FEF08A]">
                Private Admin Access · Hidden from Students
              </p>
              <h2 className="mt-0.5 text-lg font-extrabold tracking-tight">
                UMak One Operations &amp; Moderation
              </h2>
              <p className="mt-0.5 text-xs text-blue-100/90">
                Manage student feedback tickets, publish live campus advisories, and review registered accounts.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openNewAnnouncement}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#FACC15] px-4 text-xs font-extrabold text-[#0B1F4B] shadow-sm hover:bg-[#FDE047] active:scale-[0.97] transition cursor-pointer"
          >
            <Plus className="h-4 w-4" weight="bold" aria-hidden="true" />
            <span>Post Campus Advisory</span>
          </button>
        </section>

        {loadError && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 p-4 text-xs text-rose-800 dark:text-rose-200"
          >
            <WarningCircle className="h-5 w-5 shrink-0 mt-0.5" weight="fill" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-bold">Admin Data Sync Error</p>
              <p>{loadError}</p>
            </div>
          </div>
        )}

        {/* KPI Strip */}
        <section aria-label="Platform metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Registered Users
              </span>
              <UsersThree className="h-5 w-5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {loading ? '—' : kpis.totalUsers.toLocaleString()}
            </p>
            <p className="mt-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              {kpis.umakVerifiedUsers.toLocaleString()} @umak.edu.ph · {kpis.externalUsers.toLocaleString()} external
            </p>
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Open Feedback
              </span>
              <ChatCircleText className="h-5 w-5 text-amber-500 dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {loading ? '—' : kpis.openFeedback}
            </p>
            <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {kpis.totalFeedback} total · {kpis.feedbackByCategory['broken-link']} broken links
            </p>
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Resolved Tickets
              </span>
              <CheckCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400" weight="duotone" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {loading ? '—' : kpis.resolvedFeedback}
            </p>
            <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {kpis.reviewedFeedback} in review
            </p>
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Live Advisories
              </span>
              <Megaphone className="h-5 w-5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {loading ? '—' : kpis.activeAnnouncements}
            </p>
            <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {kpis.totalAnnouncements} total published/archived
            </p>
          </div>
        </section>

        {/* Section Switcher */}
        <div
          role="tablist"
          aria-label="Admin sections"
          className="flex flex-wrap items-center gap-2 rounded-2xl bg-slate-200/70 dark:bg-white/8 p-1.5"
        >
          {(
            [
              {
                key: 'feedback' as AdminSectionTab,
                label: 'Feedback Inbox',
                badge: kpis.openFeedback,
                icon: ChatCircleText,
              },
              {
                key: 'announcements' as AdminSectionTab,
                label: 'Campus Advisories',
                badge: kpis.activeAnnouncements,
                icon: Megaphone,
              },
              {
                key: 'updates' as AdminSectionTab,
                label: 'App Updates',
                badge: appUpdates.filter((u) => u.active).length,
                icon: Sparkle,
              },
              {
                key: 'users' as AdminSectionTab,
                label: 'Registered Students',
                badge: kpis.totalUsers,
                icon: UsersThree,
              },
            ]
          ).map(({ key, label, badge, icon: Icon }) => {
            const active = section === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSection(key)}
                className={`flex flex-1 min-w-[140px] min-h-[44px] items-center justify-center gap-2 rounded-xl px-3.5 text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#1D4ED8] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" weight={active ? 'fill' : 'duotone'} aria-hidden="true" />
                <span>{label}</span>
                <span
                  className={`rounded-lg px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                    active
                      ? 'bg-blue-100 dark:bg-white/20 text-[#1D4ED8] dark:text-white'
                      : 'bg-slate-300/60 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {badge}
                </span>
              </button>
            );
          })}
        </div>

        {/* ============================================================== */}
        {/* TAB 1: STUDENT FEEDBACK INBOX                                  */}
        {/* ============================================================== */}
        {section === 'feedback' && (
          <section className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <MagnifyingGlass
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                  weight="bold"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={fbQuery}
                  onChange={(e) => setFbQuery(e.target.value)}
                  placeholder="Search message, student name, email, or ID..."
                  className="w-full min-h-[44px] rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0B1733] pl-10 pr-3.5 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'open', 'reviewed', 'resolved'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setFbStatusFilter(status)}
                    className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold capitalize transition cursor-pointer ${
                      fbStatusFilter === status
                        ? 'bg-[#1D4ED8] text-white'
                        : 'bg-white dark:bg-[#0B1733] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {status}
                  </button>
                ))}
                <select
                  aria-label="Filter feedback by category"
                  value={fbCatFilter}
                  onChange={(e) => setFbCatFilter(e.target.value as 'all' | FeedbackCategory)}
                  className="min-h-[38px] rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1733] px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  <option value="all">All Categories</option>
                  <option value="broken-link">Broken Link</option>
                  <option value="suggestion">Suggestion</option>
                  <option value="bug">Bug Report</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-32 rounded-3xl bg-slate-200/70 dark:bg-white/8 animate-pulse"
                  />
                ))}
              </div>
            ) : visibleTickets.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-10 text-center space-y-2">
                <ChatCircleText
                  className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600"
                  weight="duotone"
                  aria-hidden="true"
                />
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  No feedback tickets match your filter
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  When signed-in students submit reports via Profile &rarr; Help &amp; Feedback, they appear here in real time.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {visibleTickets.map((ticket) => {
                  const isBusy = busyTicketId === ticket.id;
                  const draftNote = noteDrafts[ticket.id] ?? ticket.adminNote;
                  const noteChanged = draftNote.trim() !== ticket.adminNote.trim();
                  const statusColor =
                    ticket.status === 'resolved'
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/25'
                      : ticket.status === 'reviewed'
                      ? 'bg-blue-50 dark:bg-blue-500/15 text-[#1D4ED8] dark:text-blue-300 border-blue-200 dark:border-blue-500/25'
                      : 'bg-amber-50 dark:bg-amber-400/15 text-amber-800 dark:text-[#FEF08A] border-amber-200 dark:border-amber-400/25';

                  return (
                    <article
                      key={ticket.id}
                      className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-5 shadow-xs space-y-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900 dark:text-white">
                              {ticket.senderName}
                            </span>
                            {ticket.studentNumber && (
                              <span className="rounded-lg bg-slate-100 dark:bg-white/10 px-2 py-0.5 text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200">
                                {ticket.studentNumber}
                              </span>
                            )}
                            <span className="rounded-lg bg-slate-100 dark:bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              {CATEGORY_LABELS[ticket.category]}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap">
                            <span>{ticket.senderEmail || 'No email provided'}</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                              {formatRelativeTimestamp(ticket.createdAtMs)}
                            </span>
                          </p>
                        </div>

                        <span
                          className={`inline-flex items-center rounded-xl border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${statusColor}`}
                        >
                          {ticket.status}
                        </span>
                      </div>

                      <p className="rounded-2xl bg-slate-50 dark:bg-white/5 p-3.5 text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-wrap">
                        {ticket.message}
                      </p>

                      {/* Admin Internal Note */}
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          maxLength={500}
                          value={draftNote}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                          }
                          placeholder="Add internal admin note (e.g. Verified link fixed on Dec 13)..."
                          className="flex-1 min-h-[42px] rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-white/5 px-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
                        />
                        {noteChanged && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleUpdateTicket(ticket, ticket.status, draftNote)}
                            className="min-h-[42px] rounded-xl bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white hover:bg-[#1E40AF] transition cursor-pointer disabled:opacity-50"
                          >
                            Save Note
                          </button>
                        )}
                      </div>

                      {/* Ticket Action Row */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/8">
                        <div className="flex flex-wrap items-center gap-2">
                          {ticket.status !== 'reviewed' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleUpdateTicket(ticket, 'reviewed')}
                              className="min-h-[38px] rounded-xl bg-blue-50 dark:bg-blue-500/15 px-3 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-500/25 transition cursor-pointer disabled:opacity-50"
                            >
                              Mark Reviewed
                            </button>
                          )}
                          {ticket.status !== 'resolved' ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleUpdateTicket(ticket, 'resolved')}
                              className="min-h-[38px] rounded-xl bg-emerald-50 dark:bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 transition cursor-pointer disabled:opacity-50"
                            >
                              Mark Resolved
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleUpdateTicket(ticket, 'open')}
                              className="min-h-[38px] rounded-xl bg-amber-50 dark:bg-amber-400/15 px-3 text-xs font-semibold text-amber-800 dark:text-[#FEF08A] hover:bg-amber-100 transition cursor-pointer disabled:opacity-50"
                            >
                              Reopen
                            </button>
                          )}
                        </div>

                        {confirmDeleteTicketId === ticket.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteTicket(ticket.id)}
                              className="min-h-[38px] rounded-xl bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-700 transition cursor-pointer disabled:opacity-50"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteTicketId(null)}
                              className="min-h-[38px] rounded-xl bg-slate-100 dark:bg-white/10 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteTicketId(ticket.id)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition cursor-pointer disabled:opacity-50"
                          >
                            <Trash className="h-4 w-4" weight="duotone" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ============================================================== */}
        {/* TAB 2: LIVE CAMPUS ADVISORIES CMS                              */}
        {/* ============================================================== */}
        {section === 'announcements' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Live Campus Advisories ({announcements.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Active advisories appear immediately at the top of every student&rsquo;s Home and News feed.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewAnnouncement}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-[#1D4ED8] px-4 text-xs font-bold text-white hover:bg-[#1E40AF] active:scale-[0.97] transition cursor-pointer"
              >
                <Plus className="h-4 w-4" weight="bold" aria-hidden="true" />
                <span>New Advisory</span>
              </button>
            </div>

            {announcements.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-10 text-center space-y-2.5">
                <Megaphone
                  className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600"
                  weight="duotone"
                  aria-hidden="true"
                />
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  No custom advisories published yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Students currently see bundled UMak advisories. Publish a live advisory here to broadcast urgent schedule changes, suspension notices, or enrollment reminders.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {announcements.map((ann) => {
                  const isBusy = busyAnnId === ann.id;
                  return (
                    <article
                      key={ann.id}
                      className="flex flex-col justify-between rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-5 shadow-xs space-y-3"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#1D4ED8] dark:text-[#FACC15]">
                            {ann.category} · {ann.dateLabel}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {ann.featured && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 dark:bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-[#FEF08A]">
                                <Star className="h-3 w-3" weight="fill" aria-hidden="true" />
                                Featured
                              </span>
                            )}
                            <span
                              className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                                ann.active
                                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {ann.active ? 'Live' : 'Archived'}
                            </span>
                          </div>
                        </div>

                        <h4 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                          {ann.title}
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {ann.summary}
                        </p>
                        <a
                          href={ann.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-300 hover:underline break-all"
                        >
                          <span>{ann.sourceLabel}</span>
                          <ArrowSquareOut className="h-3.5 w-3.5 shrink-0" weight="bold" aria-hidden="true" />
                        </a>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-white/8">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openEditAnnouncement(ann)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-slate-100 dark:bg-white/10 px-2.5 text-xs font-semibold text-slate-800 dark:text-white hover:bg-slate-200 transition cursor-pointer"
                          >
                            <NotePencil className="h-3.5 w-3.5" weight="duotone" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleAnnouncementFlag(ann, 'active')}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-slate-100 dark:bg-white/10 px-2.5 text-xs font-semibold text-slate-800 dark:text-white hover:bg-slate-200 transition cursor-pointer"
                          >
                            {ann.active ? (
                              <>
                                <EyeSlash className="h-3.5 w-3.5" weight="duotone" aria-hidden="true" />
                                <span>Archive</span>
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" weight="duotone" aria-hidden="true" />
                                <span>Publish</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleAnnouncementFlag(ann, 'featured')}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-amber-50 dark:bg-amber-400/15 px-2.5 text-xs font-semibold text-amber-800 dark:text-[#FEF08A] hover:bg-amber-100 transition cursor-pointer"
                          >
                            <Star className="h-3.5 w-3.5" weight={ann.featured ? 'fill' : 'duotone'} aria-hidden="true" />
                            <span>{ann.featured ? 'Unpin' : 'Feature'}</span>
                          </button>
                        </div>

                        {confirmDeleteAnnId === ann.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteAnnouncement(ann.id)}
                              className="min-h-[36px] rounded-xl bg-rose-600 px-2.5 text-xs font-bold text-white cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAnnId(null)}
                              className="min-h-[36px] rounded-xl bg-slate-100 dark:bg-white/10 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteAnnId(ann.id)}
                            aria-label={`Delete ${ann.title}`}
                            className="flex h-9 w-9 items-center justify-center rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition cursor-pointer"
                          >
                            <Trash className="h-4 w-4" weight="duotone" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ============================================================== */}
        {/* TAB 3: WHAT'S NEW APP UPDATES CMS                              */}
        {/* ============================================================== */}
        {section === 'updates' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  What&apos;s New Release Notes ({appUpdates.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Publish an update note here to automatically show students a &ldquo;What&apos;s New&rdquo; popup the next time they open UMak One.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewAppUpdate}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-[#1D4ED8] px-4 text-xs font-bold text-white hover:bg-[#1E40AF] active:scale-[0.97] transition cursor-pointer"
              >
                <Plus className="h-4 w-4" weight="bold" aria-hidden="true" />
                <span>Publish App Update</span>
              </button>
            </div>

            {appUpdates.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-10 text-center space-y-2.5">
                <Sparkle
                  className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600"
                  weight="duotone"
                  aria-hidden="true"
                />
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  No live app updates published yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Students currently see the built-in changelog. Publish a new release note whenever you ship a feature or bug fix so everyone gets notified automatically.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {appUpdates.map((upd) => {
                  const isBusy = busyUpdateId === upd.id;
                  return (
                    <article
                      key={upd.id}
                      className="flex flex-col justify-between rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-5 shadow-xs space-y-3"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 dark:bg-blue-500/15 px-2.5 py-0.5 text-xs font-extrabold text-[#1D4ED8] dark:text-[#FACC15]">
                            {upd.version} · {upd.dateLabel}
                          </span>
                          <span
                            className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                              upd.active
                                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {upd.active ? 'Live Popup' : 'Hidden'}
                          </span>
                        </div>
                        <h4 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                          {upd.title}
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {upd.summary}
                        </p>
                        {upd.highlights.length > 0 && (
                          <ul className="space-y-1 pt-1">
                            {upd.highlights.map((h, i) => (
                              <li
                                key={`${upd.id}-h-${i}`}
                                className="flex items-start gap-1.5 text-[11.5px] text-slate-700 dark:text-slate-200"
                              >
                                <CheckCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" weight="fill" aria-hidden="true" />
                                <span>{h}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-white/8">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openEditAppUpdate(upd)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-slate-100 dark:bg-white/10 px-2.5 text-xs font-semibold text-slate-800 dark:text-white hover:bg-slate-200 transition cursor-pointer"
                          >
                            <NotePencil className="h-3.5 w-3.5" weight="duotone" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleAppUpdateActive(upd)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-slate-100 dark:bg-white/10 px-2.5 text-xs font-semibold text-slate-800 dark:text-white hover:bg-slate-200 transition cursor-pointer"
                          >
                            {upd.active ? (
                              <>
                                <EyeSlash className="h-3.5 w-3.5" weight="duotone" aria-hidden="true" />
                                <span>Hide</span>
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" weight="duotone" aria-hidden="true" />
                                <span>Publish</span>
                              </>
                            )}
                          </button>
                        </div>

                        {confirmDeleteUpdateId === upd.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteAppUpdate(upd.id)}
                              className="min-h-[36px] rounded-xl bg-rose-600 px-2.5 text-xs font-bold text-white cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUpdateId(null)}
                              className="min-h-[36px] rounded-xl bg-slate-100 dark:bg-white/10 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteUpdateId(upd.id)}
                            aria-label={`Delete ${upd.title}`}
                            className="flex h-9 w-9 items-center justify-center rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition cursor-pointer"
                          >
                            <Trash className="h-4 w-4" weight="duotone" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ============================================================== */}
        {/* TAB 4: REGISTERED STUDENTS DIRECTORY                           */}
        {/* ============================================================== */}
        {section === 'users' && (
          <section className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <MagnifyingGlass
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                  weight="bold"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Search name, email, student number, college..."
                  className="w-full min-h-[44px] rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0B1733] pl-10 pr-3.5 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { key: 'all', label: `All (${kpis.totalUsers.toLocaleString()})` },
                    { key: 'umak', label: `@umak.edu.ph (${kpis.umakVerifiedUsers.toLocaleString()})` },
                    { key: 'external', label: `External (${kpis.externalUsers.toLocaleString()})` },
                  ] as const
                ).map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setUserFilter(key)}
                    className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold transition cursor-pointer ${
                      userFilter === key
                        ? 'bg-[#1D4ED8] text-white'
                        : 'bg-white dark:bg-[#0B1733] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {hasMoreUsers && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-400/20 px-4 py-2.5 text-xs text-slate-700 dark:text-slate-200">
                <span>
                  Showing <strong className="tabular-nums">{users.length.toLocaleString()}</strong> loaded of{' '}
                  <strong className="tabular-nums">{kpis.totalUsers.toLocaleString()}</strong> registered students
                </span>
                <button
                  type="button"
                  onClick={() => void handleLoadMoreUsers()}
                  disabled={loadingMoreUsers}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] text-white px-3 py-1.5 text-[11px] font-bold hover:opacity-95 active:scale-[0.98] disabled:opacity-60 transition cursor-pointer"
                >
                  <ArrowsClockwise
                    className={`h-3.5 w-3.5 ${loadingMoreUsers ? 'animate-spin' : ''}`}
                    weight="bold"
                    aria-hidden="true"
                  />
                  <span>{loadingMoreUsers ? 'Loading...' : 'Load more students'}</span>
                </button>
              </div>
            )}

            {visibleUsers.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-10 text-center space-y-2">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  No registered accounts match your search
                </p>
                {hasMoreUsers && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Older registrations may not be loaded yet — tap Load more students above to search further back.
                  </p>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {visibleUsers.map((user) => (
                  <div
                    key={user.uid}
                    className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4 shadow-xs flex items-start gap-3.5"
                  >
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName}
                        referrerPolicy="no-referrer"
                        className="h-11 w-11 shrink-0 rounded-2xl object-cover border border-slate-200 dark:border-white/15"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-100 dark:bg-blue-500/20 text-xs font-extrabold text-[#1D4ED8] dark:text-[#FACC15]">
                        {(user.displayName || 'MH').slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {user.displayName}
                        </p>
                        {user.isUmakAccount && (
                          <SealCheck
                            className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                            weight="fill"
                            aria-label="UMak verified"
                          />
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {user.email}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {user.studentNumber && (
                          <span className="rounded-lg bg-slate-100 dark:bg-white/10 px-2 py-0.5 text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200">
                            {user.studentNumber}
                          </span>
                        )}
                        {user.yearLevel && (
                          <span className="rounded-lg bg-blue-50 dark:bg-blue-500/15 px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-300">
                            {user.yearLevel}
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400">
                          {user.favoritesCount} favorites · active {formatRelativeTimestamp(user.updatedAtMs)}
                        </span>
                      </div>
                      {(user.program || user.college) && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {user.program}
                          {user.college ? ` · ${user.college}` : ''}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {hasMoreUsers && visibleUsers.length > 0 && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => void handleLoadMoreUsers()}
                  disabled={loadingMoreUsers}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200 dark:border-white/12 px-5 text-xs font-bold text-slate-800 dark:text-white hover:bg-slate-50 dark:hover:bg-white/10 disabled:opacity-60 transition cursor-pointer shadow-xs"
                >
                  <ArrowsClockwise
                    className={`h-4 w-4 ${loadingMoreUsers ? 'animate-spin' : ''}`}
                    weight="bold"
                    aria-hidden="true"
                  />
                  <span>
                    {loadingMoreUsers
                      ? 'Loading more students...'
                      : `Load more students (${users.length.toLocaleString()} of ${kpis.totalUsers.toLocaleString()} loaded)`}
                  </span>
                </button>
              </div>
            )}
          </section>
        )}
      </main>

      {/* Publish / Edit Campus Advisory Sheet */}
      <BottomSheet
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingAnnId ? 'Edit Campus Advisory' : 'Publish Campus Advisory'}
        subtitle="Broadcast updates directly to the UMak One Home & News feeds"
        footer={
          <button
            type="submit"
            form="admin-announcement-form"
            disabled={savingAnn}
            className="w-full min-h-[48px] rounded-2xl bg-[#1D4ED8] text-sm font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-[#1E40AF] active:scale-[0.97] transition cursor-pointer disabled:opacity-60"
          >
            {savingAnn
              ? 'Saving...'
              : editingAnnId
              ? 'Save Advisory Changes'
              : 'Publish Advisory'}
          </button>
        }
      >
        <form id="admin-announcement-form" onSubmit={handleSaveAnnouncement} className="space-y-4">
          {annError && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-200"
            >
              {annError}
            </p>
          )}

          <div>
            <label
              htmlFor="ann-title"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Headline *
            </label>
            <input
              id="ann-title"
              type="text"
              required
              minLength={3}
              maxLength={140}
              value={draftAnn.title}
              onChange={(e) => setDraftAnn((d) => ({ ...d, title: e.target.value }))}
              placeholder="e.g. Extended OLEA Enrollment Schedule for 2nd Semester"
              className="w-full min-h-[46px] rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ann-category"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Category
              </label>
              <select
                id="ann-category"
                value={draftAnn.category}
                onChange={(e) =>
                  setDraftAnn((d) => ({ ...d, category: e.target.value as AnnouncementCategory }))
                }
                className="w-full min-h-[46px] rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] px-3.5 text-sm text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
              >
                {ANNOUNCEMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ann-source"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Source Label
              </label>
              <input
                id="ann-source"
                type="text"
                maxLength={60}
                value={draftAnn.sourceLabel ?? ''}
                onChange={(e) => setDraftAnn((d) => ({ ...d, sourceLabel: e.target.value }))}
                placeholder="e.g. Office of the Registrar"
                className="w-full min-h-[46px] rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="ann-summary"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Summary *
            </label>
            <textarea
              id="ann-summary"
              rows={3}
              required
              minLength={5}
              maxLength={600}
              value={draftAnn.summary}
              onChange={(e) => setDraftAnn((d) => ({ ...d, summary: e.target.value }))}
              placeholder="Write a clear summary for students..."
              className="w-full rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 p-3.5 text-sm text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="ann-url"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Official Link (https://)
            </label>
            <input
              id="ann-url"
              type="url"
              maxLength={300}
              value={draftAnn.url ?? ''}
              onChange={(e) => setDraftAnn((d) => ({ ...d, url: e.target.value }))}
              placeholder="https://www.umak.edu.ph/category/announcements/"
              className="w-full min-h-[46px] rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={draftAnn.active}
                onChange={(e) => setDraftAnn((d) => ({ ...d, active: e.target.checked }))}
                className="h-4 w-4 rounded accent-[#1D4ED8]"
              />
              <span>Publish live to students</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={draftAnn.featured}
                onChange={(e) => setDraftAnn((d) => ({ ...d, featured: e.target.checked }))}
                className="h-4 w-4 rounded accent-[#1D4ED8]"
              />
              <span>Pin as Featured on News</span>
            </label>
          </div>
        </form>
      </BottomSheet>

      {/* Publish / Edit What's New App Update Sheet */}
      <BottomSheet
        open={updateEditorOpen}
        onClose={() => setUpdateEditorOpen(false)}
        title={editingUpdateId ? 'Edit App Update' : "Publish What's New Update"}
        subtitle="Students automatically see this release note when they open UMak One"
        footer={
          <button
            type="submit"
            form="admin-app-update-form"
            disabled={savingUpdate}
            className="w-full min-h-[48px] rounded-2xl bg-[#1D4ED8] text-sm font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-[#1E40AF] active:scale-[0.97] transition cursor-pointer disabled:opacity-60"
          >
            {savingUpdate
              ? 'Saving...'
              : editingUpdateId
              ? 'Save Update Changes'
              : 'Publish App Update'}
          </button>
        }
      >
        <form id="admin-app-update-form" onSubmit={handleSaveAppUpdate} className="space-y-4">
          {updateError && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-200"
            >
              {updateError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="upd-version"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Version *
              </label>
              <input
                id="upd-version"
                type="text"
                required
                minLength={2}
                maxLength={24}
                value={draftUpdateVersion}
                onChange={(e) => setDraftUpdateVersion(e.target.value)}
                placeholder="v2.5"
                className="w-full min-h-[46px] rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 px-3.5 text-sm font-mono text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="upd-title"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Release Title *
              </label>
              <input
                id="upd-title"
                type="text"
                required
                minLength={3}
                maxLength={140}
                value={draftUpdateTitle}
                onChange={(e) => setDraftUpdateTitle(e.target.value)}
                placeholder="e.g. Digitalized UMak ID & Faster Ask Heron"
                className="w-full min-h-[46px] rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="upd-summary"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Summary *
            </label>
            <textarea
              id="upd-summary"
              rows={3}
              required
              minLength={5}
              maxLength={600}
              value={draftUpdateSummary}
              onChange={(e) => setDraftUpdateSummary(e.target.value)}
              placeholder="Explain what is new or fixed in plain language..."
              className="w-full rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 p-3.5 text-sm text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="upd-highlights"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Bullet Highlights (one per line, up to 8)
            </label>
            <textarea
              id="upd-highlights"
              rows={4}
              value={draftUpdateHighlightsText}
              onChange={(e) => setDraftUpdateHighlightsText(e.target.value)}
              placeholder={'New Digitalized UMak ID preset (Front & Back)\nAuto-extracts student details on upload\nFixed live preview issues'}
              className="w-full rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 p-3.5 text-sm text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={draftUpdateActive}
              onChange={(e) => setDraftUpdateActive(e.target.checked)}
              className="h-4 w-4 rounded accent-[#1D4ED8]"
            />
            <span>Notify students automatically in What&apos;s New</span>
          </label>
        </form>
      </BottomSheet>
    </div>
  );
};

export default AdminScreen;
