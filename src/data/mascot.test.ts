import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getAskHeronMoodPose,
  getGreetingMascotPose,
  getHeronMascotAsset,
  getHeronPoseSrc,
  getNewsCategoryMascotPose,
  getServiceCategoryMascotPose,
  HERON_MASCOT_LIST,
  HERON_MASCOT_MAP,
} from './mascot';

const PUBLIC_MASCOT_DIR = path.resolve(process.cwd(), 'public/mascot');

test('all 24 UMak Heron mascot PNGs are registered and exist on disk', () => {
  assert.equal(HERON_MASCOT_LIST.length, 24);

  const ids = new Set<string>();
  const srcs = new Set<string>();

  for (const item of HERON_MASCOT_LIST) {
    assert.ok(item.id.length > 0);
    assert.ok(item.label.length > 0);
    assert.ok(item.alt.length > 0);
    assert.ok(item.src.startsWith('/mascot/') && item.src.endsWith('.png'));
    assert.equal(ids.has(item.id), false, `Duplicate mascot id: ${item.id}`);
    assert.equal(srcs.has(item.src), false, `Duplicate mascot src: ${item.src}`);
    ids.add(item.id);
    srcs.add(item.src);

    assert.deepEqual(HERON_MASCOT_MAP[item.id], item);
    assert.equal(getHeronPoseSrc(item.id), item.src);

    const diskPath = path.join(PUBLIC_MASCOT_DIR, path.basename(item.src));
    assert.equal(fs.existsSync(diskPath), true, `Missing mascot PNG on disk: ${diskPath}`);
    assert.ok(fs.statSync(diskPath).size > 10_000, `Mascot PNG unexpectedly small: ${diskPath}`);
  }
});

test('getGreetingMascotPose covers all 24 hours cleanly', () => {
  assert.equal(getGreetingMascotPose(7), 'coffee-break');
  assert.equal(getGreetingMascotPose(10), 'walking-backpack-schedule');
  assert.equal(getGreetingMascotPose(15), 'drinking-boba-milk-tea');
  assert.equal(getGreetingMascotPose(19), 'reading-book-glasses');
  assert.equal(getGreetingMascotPose(1), 'sleeping-at-desk');
  assert.equal(getGreetingMascotPose(23), 'sleeping-at-desk');
  // Handles negative or >=24 inputs safely
  assert.ok(HERON_MASCOT_MAP[getGreetingMascotPose(-3)]);
  assert.ok(HERON_MASCOT_MAP[getGreetingMascotPose(27)]);
});

test('category mascot selectors return valid poses for every Services and News category', () => {
  assert.equal(getServiceCategoryMascotPose('Student Portals'), 'using-phone');
  assert.equal(getServiceCategoryMascotPose('Admissions'), 'graduation-diploma');
  assert.equal(getServiceCategoryMascotPose('Offices'), 'presenting-pointing');
  assert.equal(getServiceCategoryMascotPose('Learning'), 'reading-book-glasses');
  assert.equal(getServiceCategoryMascotPose('Forms'), 'checklist-clipboard');

  assert.equal(getNewsCategoryMascotPose('All'), 'announcement-megaphone');
  assert.equal(getNewsCategoryMascotPose('Announcements'), 'announcement-megaphone');
  assert.equal(getNewsCategoryMascotPose('Admissions'), 'graduation-diploma');
  assert.equal(getNewsCategoryMascotPose('Academic'), 'reading-book-glasses');
  assert.equal(getNewsCategoryMascotPose('Campus Life'), 'basketball-spin');
});

test('getAskHeronMoodPose reacts to streaming, empty state, and message topics', () => {
  assert.equal(getAskHeronMoodPose({ isStreaming: true, messageCount: 2 }), 'thinking');
  assert.equal(getAskHeronMoodPose({ isStreaming: false, messageCount: 0 }), 'wave-hello');
  assert.equal(
    getAskHeronMoodPose({ isStreaming: false, messageCount: 2, lastText: 'Here is the CLP-QF-06 PDF form.' }),
    'checklist-clipboard'
  );
  assert.equal(
    getAskHeronMoodPose({ isStreaming: false, messageCount: 2, lastText: 'Scan to Pay is open via QR Ph.' }),
    'scan-qr-phone'
  );
  assert.equal(
    getAskHeronMoodPose({ isStreaming: false, messageCount: 2, lastText: 'Your computed GWA is 1.35.' }),
    'reading-book-glasses'
  );
  assert.equal(
    getAskHeronMoodPose({ isStreaming: false, messageCount: 2, lastText: 'Subject: ITC Password Reset Request' }),
    'typing-laptop'
  );
  assert.equal(
    getAskHeronMoodPose({ isStreaming: false, messageCount: 2, lastText: 'Hello there, Heron!' }),
    'presenting-pointing'
  );
  assert.equal(getHeronMascotAsset('wave-hello').id, 'wave-hello');
});
