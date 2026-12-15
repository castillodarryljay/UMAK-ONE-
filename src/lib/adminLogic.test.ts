import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_NEWS_ITEMS } from '../data/news';
import {
  computeAdminKpis,
  filterFeedbackTickets,
  filterUserDirectory,
  isSafeHttpUrl,
  mergeAdminUserPages,
  mergeLiveAnnouncementsWithNews,
  mergeLiveAppUpdatesWithDefaults,
  sanitizeAnnouncementDraft,
  sanitizeAppUpdateDraft,
  type AdminFeedbackTicket,
  type AdminUserRecord,
  type CampusAnnouncementRecord,
} from './adminLogic';

test('isSafeHttpUrl allows only https/http URLs and blocks javascript/data payloads', () => {
  assert.equal(isSafeHttpUrl('https://www.umak.edu.ph/category/announcements/'), true);
  assert.equal(isSafeHttpUrl('http://umak.edu.ph/scantopay'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeHttpUrl('vbscript:msgbox(1)'), false);
  assert.equal(isSafeHttpUrl('not-a-url'), false);
  assert.equal(isSafeHttpUrl(''), false);
});

test('sanitizeAnnouncementDraft validates fields, sets safe defaults, and rejects unsafe URLs', () => {
  const valid = sanitizeAnnouncementDraft(
    {
      title: '  Extended OLEA Window  ',
      summary: 'Continuing students have until Friday 5PM to complete enlistment.',
      category: 'Academic',
      url: '',
      featured: true,
      active: true,
    },
    new Date('2026-12-13T08:00:00Z')
  );
  assert.equal(valid.valid, true);
  if (valid.valid) {
    assert.equal(valid.data.title, 'Extended OLEA Window');
    assert.equal(valid.data.url, 'https://www.umak.edu.ph/category/announcements/');
    assert.equal(valid.data.sourceLabel, 'UMak One Advisory');
    assert.equal(valid.data.featured, true);
  }

  const badUrl = sanitizeAnnouncementDraft({
    title: 'Suspicious Link',
    summary: 'Attempting script injection in URL.',
    category: 'Announcements',
    url: 'javascript:alert(document.cookie)',
    featured: false,
    active: true,
  });
  assert.equal(badUrl.valid, false);

  const shortTitle = sanitizeAnnouncementDraft({
    title: 'Hi',
    summary: 'Valid summary text here.',
    category: 'Announcements',
    featured: false,
    active: true,
  });
  assert.equal(shortTitle.valid, false);
});

test('computeAdminKpis aggregates users, feedback statuses/categories, and active advisories', () => {
  const users: AdminUserRecord[] = [
    {
      uid: 'u1',
      email: 'juan@umak.edu.ph',
      isUmakAccount: true,
      displayName: 'Juan Dela Cruz',
      photoURL: '',
      studentNumber: 'K12345678',
      college: 'CCS',
      program: 'BSCS',
      yearLevel: '3rd Year',
      favoritesCount: 4,
      createdAtMs: 1000,
      updatedAtMs: 2000,
    },
    {
      uid: 'u2',
      email: 'guest@gmail.com',
      isUmakAccount: false,
      displayName: 'Guest Heron',
      photoURL: '',
      studentNumber: 'K87654321',
      college: 'CCIS',
      program: 'BSIT',
      yearLevel: '1st Year',
      favoritesCount: 2,
      createdAtMs: 1000,
      updatedAtMs: 2000,
    },
  ];

  const tickets: AdminFeedbackTicket[] = [
    {
      id: 'fb1',
      uid: 'u1',
      senderName: 'Juan Dela Cruz',
      senderEmail: 'juan@umak.edu.ph',
      studentNumber: 'K12345678',
      category: 'broken-link',
      message: 'OLEA link gave 502 error this morning.',
      status: 'open',
      adminNote: '',
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
    {
      id: 'fb2',
      uid: 'u2',
      senderName: 'Guest Heron',
      senderEmail: 'guest@gmail.com',
      studentNumber: 'K87654321',
      category: 'suggestion',
      message: 'Please add library hours card.',
      status: 'resolved',
      adminNote: 'Added in v2',
      createdAtMs: 1500,
      updatedAtMs: 1800,
    },
  ];

  const announcements: CampusAnnouncementRecord[] = [
    {
      id: 'a1',
      title: 'Live Advisory',
      summary: 'Active campus update',
      category: 'Announcements',
      dateLabel: 'Dec 13, 2026',
      readTime: '2 min read',
      sourceLabel: 'UMak One',
      url: 'https://www.umak.edu.ph/',
      featured: true,
      active: true,
      authorUid: 'admin-1',
      createdAtMs: 2000,
      updatedAtMs: 2000,
    },
    {
      id: 'a2',
      title: 'Archived Draft',
      summary: 'Hidden draft',
      category: 'Academic',
      dateLabel: 'Dec 10, 2026',
      readTime: '2 min read',
      sourceLabel: 'UMak One',
      url: 'https://www.umak.edu.ph/',
      featured: false,
      active: false,
      authorUid: 'admin-1',
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
  ];

  const kpis = computeAdminKpis(users, tickets, announcements);
  assert.equal(kpis.totalUsers, 2);
  assert.equal(kpis.umakVerifiedUsers, 1);
  assert.equal(kpis.externalUsers, 1);
  assert.equal(kpis.openFeedback, 1);
  assert.equal(kpis.resolvedFeedback, 1);
  assert.equal(kpis.feedbackByCategory['broken-link'], 1);
  assert.equal(kpis.activeAnnouncements, 1);
  assert.equal(kpis.totalAnnouncements, 2);

  // Filter helpers
  assert.equal(
    filterFeedbackTickets(tickets, { status: 'open', category: 'all', query: 'olea' }).length,
    1
  );
  assert.equal(
    filterFeedbackTickets(tickets, { status: 'all', category: 'bug', query: '' }).length,
    0
  );
  assert.equal(filterUserDirectory(users, { filter: 'umak', query: 'juan' }).length, 1);
  assert.equal(filterUserDirectory(users, { filter: 'external', query: '' }).length, 1);

  // Exact server-side counts override capped 100-item page length
  const serverKpis = computeAdminKpis(users, tickets, announcements, {
    totalUsers: 147,
    umakVerifiedUsers: 112,
    externalUsers: 35,
  });
  assert.equal(serverKpis.totalUsers, 147);
  assert.equal(serverKpis.umakVerifiedUsers, 112);
  assert.equal(serverKpis.externalUsers, 35);

  // Paginated page merging deduplicates by uid while keeping fresher record
  const mergedPages = mergeAdminUserPages(users, [
    { ...users[0], displayName: 'Juan Updated' },
    {
      ...users[1],
      uid: 'u3',
      email: 'newstudent@umak.edu.ph',
      isUmakAccount: true,
      displayName: 'New Student',
    },
  ]);
  assert.equal(mergedPages.length, 3);
  assert.equal(mergedPages.find((u) => u.uid === 'u1')?.displayName, 'Juan Updated');
  assert.equal(mergedPages.some((u) => u.uid === 'u3'), true);
});

test('mergeLiveAnnouncementsWithNews prepends only active safe advisories with featured first', () => {
  const live: CampusAnnouncementRecord[] = [
    {
      id: 'regular-1',
      title: 'Regular Live Update',
      summary: 'Non-featured live notice.',
      category: 'Announcements',
      dateLabel: 'Dec 13, 2026',
      readTime: '2 min read',
      sourceLabel: 'UMak One',
      url: 'https://www.umak.edu.ph/',
      featured: false,
      active: true,
      authorUid: 'admin',
      createdAtMs: 5000,
      updatedAtMs: 5000,
    },
    {
      id: 'featured-1',
      title: 'Urgent Featured Notice',
      summary: 'Classes shifted online today.',
      category: 'Announcements',
      dateLabel: 'Dec 13, 2026',
      readTime: '1 min read',
      sourceLabel: 'UMak Admin',
      url: 'https://www.umak.edu.ph/category/announcements/',
      featured: true,
      active: true,
      authorUid: 'admin',
      createdAtMs: 3000,
      updatedAtMs: 3000,
    },
    {
      id: 'archived-1',
      title: 'Hidden Archived Advisory',
      summary: 'Should never appear to students.',
      category: 'Academic',
      dateLabel: 'Dec 12, 2026',
      readTime: '2 min read',
      sourceLabel: 'UMak Admin',
      url: 'https://www.umak.edu.ph/',
      featured: true,
      active: false,
      authorUid: 'admin',
      createdAtMs: 9000,
      updatedAtMs: 9000,
    },
    {
      id: 'unsafe-1',
      title: 'Malicious URL Advisory',
      summary: 'Should be dropped by URL guard.',
      category: 'Academic',
      dateLabel: 'Dec 12, 2026',
      readTime: '2 min read',
      sourceLabel: 'UMak Admin',
      url: 'javascript:alert(1)',
      featured: true,
      active: true,
      authorUid: 'admin',
      createdAtMs: 9999,
      updatedAtMs: 9999,
    },
  ];

  const merged = mergeLiveAnnouncementsWithNews(live, INITIAL_NEWS_ITEMS);
  assert.equal(merged[0].id, 'live-featured-1');
  assert.equal(merged[1].id, 'live-regular-1');
  assert.equal(
    merged.some((item) => item.id === 'live-archived-1' || item.id === 'live-unsafe-1'),
    false
  );
  assert.equal(merged.length, INITIAL_NEWS_ITEMS.length + 2);
});

test('sanitizeAppUpdateDraft validates version, title, summary, and trims up to 8 highlights', () => {
  const valid = sanitizeAppUpdateDraft(
    {
      version: ' v2.5 ',
      title: '  Digitalized UMak ID Update ',
      summary: 'Auto-extracts student details into the official UMak ID preset.',
      highlights: ['  Line 1  ', '', 'Line 2', 'Line 3', '4', '5', '6', '7', '8', '9'],
      active: true,
    },
    new Date('2026-12-13T10:00:00Z')
  );
  assert.equal(valid.valid, true);
  if (valid.valid) {
    assert.equal(valid.data.version, 'v2.5');
    assert.equal(valid.data.title, 'Digitalized UMak ID Update');
    assert.equal(valid.data.highlights.length, 8);
    assert.equal(valid.data.highlights[0], 'Line 1');
  }

  const badVer = sanitizeAppUpdateDraft({
    version: 'v',
    title: 'Valid title',
    summary: 'Valid summary text',
    highlights: [],
    active: true,
  });
  assert.equal(badVer.valid, false);
});

test('mergeLiveAppUpdatesWithDefaults sorts live active updates first and excludes hidden updates', () => {
  const live = [
    {
      id: 'live-1',
      version: 'v2.5',
      title: 'Live Release',
      summary: 'New feature rollout.',
      highlights: ['Feature A'],
      dateLabel: 'Dec 14, 2026',
      active: true,
      createdAtMs: 5000,
    },
    {
      id: 'live-hidden',
      version: 'v2.6',
      title: 'Hidden Draft',
      summary: 'Draft not ready.',
      highlights: [],
      dateLabel: 'Dec 15, 2026',
      active: false,
      createdAtMs: 9000,
    },
  ];
  const builtIn = [
    {
      id: 'builtin-v2-4',
      version: 'v2.4',
      title: 'Built-in Release',
      summary: 'Shipped update.',
      highlights: ['Feature B'],
      dateLabel: 'Dec 13, 2026',
      active: true,
      createdAtMs: 2000,
    },
  ];

  const merged = mergeLiveAppUpdatesWithDefaults(live, builtIn);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'live-1');
  assert.equal(merged[1].id, 'builtin-v2-4');
});

