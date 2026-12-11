import test from 'node:test';
import { visibleComments } from '../lib/comments.ts';
import { parseGuideSuggestion } from '../lib/guide-suggestions.ts';
import assert from 'node:assert/strict';
import { liveResponse } from '../lib/live-response.ts';
import { claimPromptSlot, recordPromptVisit } from '../lib/prompt-slot.ts';

test('competing invitations count one visit and only claim one session slot', () => {
  const memory = new Map();
  const storage = { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) };
  const local = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const session = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: storage });
  try {
    assert.equal(recordPromptVisit('/'), 1);
    assert.equal(recordPromptVisit('/'), 1);
    assert.equal(recordPromptVisit('/guides'), 2);
    assert.equal(claimPromptSlot(), true);
    assert.equal(claimPromptSlot(), false);
    assert.equal(memory.get('atlas-invite-shown'), '1');
  } finally {
    if (local) Object.defineProperty(globalThis, 'localStorage', local); else delete globalThis.localStorage;
    if (session) Object.defineProperty(globalThis, 'sessionStorage', session); else delete globalThis.sessionStorage;
  }
});

test('public live reads share a bounded CDN cache without browser freshness or stale serving', async () => {
  const response = liveResponse({ version: 'new-revision' });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { version: 'new-revision' });
  assert.equal(response.headers.get('Cache-Control'), 'public, max-age=0, must-revalidate');
  assert.equal(response.headers.get('Vercel-CDN-Cache-Control'), 'public, s-maxage=5, must-revalidate');
  assert.equal(response.headers.has('Set-Cookie'), false);
});

test('live read errors never enter the shared cache', async () => {
  for (const status of [400, 401, 403, 429, 500, 503]) {
    const response = liveResponse({ error: 'Unavailable' }, status);
    assert.equal(response.status, status);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('Vercel-CDN-Cache-Control'), 'no-store');
  }
});

test('guide suggestions require bounded text and evidence present in the steps', () => {
  const steps = 'Open the student portal. Bring your admission letter to the office.';
  const valid = { summary: 'Prepare your documents and open the student portal.', key_facts: [{ label: 'Bring', value: 'Admission letter', evidence: 'Bring your admission letter' }] };
  assert.deepEqual(parseGuideSuggestion(valid, steps), valid);
  assert.deepEqual(parseGuideSuggestion({ summary: 'Open the portal.', key_facts: [] }, steps).key_facts, []);
  assert.throws(() => parseGuideSuggestion({ ...valid, key_facts: [{ label: 'Fee', value: '5000', evidence: 'Pay 5000' }] }, steps));
  assert.throws(() => parseGuideSuggestion({ ...valid, summary: 'a'.repeat(501) }, steps));
  assert.throws(() => parseGuideSuggestion({ ...valid, key_facts: [{ label: 'Fee:\nWho', value: '5000', evidence: 'Open the student portal' }] }, steps));
  assert.throws(() => parseGuideSuggestion(null, steps));
});

test('comment threads hide descendants of hidden parents and tolerate unordered replies', () => {
  const rows = [
    { id: 'grandchild', parent_id: 'reply' },
    { id: 'reply', parent_id: 'root' },
    { id: 'hidden-child', parent_id: 'hidden' },
    { id: 'hidden-grandchild', parent_id: 'hidden-child' },
    { id: 'root', parent_id: null },
    { id: 'cycle-a', parent_id: 'cycle-b' },
    { id: 'cycle-b', parent_id: 'cycle-a' },
  ];
  assert.deepEqual(visibleComments(rows).map((c) => c.id), ['grandchild', 'reply', 'root']);
  assert.deepEqual(visibleComments(rows.filter((c) => c.id !== 'root')), []);
});
import { searchGuides } from '../lib/search.ts';
import { statusOf, fmt, daysLeft, cleanStatus } from '../lib/status.ts';
import { hasContact, ipHash } from '../lib/guard.ts';
import { parseAdminUsers, makeSession, verifySession, passwordMatches, SESSION_MS } from '../lib/admin-token.ts';
import { forEveryone, visibleFor, matchOf, matchLabel, audienceFirst, cleanIds, normalizeAudience, audienceUsage, replaceId, audienceText } from '../lib/audience.ts';
import { canAsk, parseStored, engaged, skipPath } from '../lib/push-prompt.ts';
import { isPushEndpoint, parseSubscription, cleanTopics, filterFor } from '../lib/push-validate.ts';
import { cleanGuideSlugs, resolveRecommended, notificationPath } from '../lib/recommend.ts';
import { parseFeedback, FEEDBACK_MAX, FEEDBACK_PAGE_MAX } from '../lib/feedback.ts';
import { hit } from '../lib/rate.ts';

const sampleGuides = [
  {
    slug: 'student-portal',
    title: 'Find the student portal',
    category: 'University systems',
    summary: 'Open the official UNILESA student portal for registration, results and records.',
    steps: ['Open the official portal link below.', 'Sign in with your matric number and password.'],
    mistakes: ['Entering your password on unofficial sites.'],
    source: { title: 'Portal', owner: 'UNILESA', url: 'https://example.com', lastVerified: null },
  },
  {
    slug: 'hostel-accommodation',
    title: 'Apply for hostel accommodation',
    category: 'Accommodation',
    summary: 'How to apply for hostel rooms and bed spaces on campus.',
    steps: ['Log in to accommodation portal.', 'Pick your room.', 'Pay dues.'],
    mistakes: ['Paying into private accounts.'],
    source: { title: 'Hostel notice', owner: 'Student Affairs', url: 'https://example.com', lastVerified: '2026-11-01' },
  },
];

test('searchGuides matches direct query and synonyms', () => {
  const bySynonym = searchGuides(sampleGuides, 'hall');
  assert.equal(bySynonym.length, 1);
  assert.equal(bySynonym[0].slug, 'hostel-accommodation');

  const byStopwords = searchGuides(sampleGuides, 'how can i find the student portal');
  assert.equal(byStopwords.length, 1);
  assert.equal(byStopwords[0].slug, 'student-portal');

  const byTypo = searchGuides(sampleGuides, 'accomodation'); // missing second 'm'
  assert.equal(byTypo.length, 1);
  assert.equal(byTypo[0].slug, 'hostel-accommodation');
});

test('statusOf calculates verified, review, expired, and closed correctly', () => {
  const today = new Date().toISOString().slice(0, 10);
  const oldDate = new Date(Date.now() - 100 * 86_400_000).toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

  assert.equal(statusOf(null), 'review');
  assert.equal(statusOf(today), 'verified');
  assert.equal(statusOf(oldDate), 'expired');
  assert.equal(statusOf(today, yesterday), 'closed');
  assert.equal(statusOf(today, tomorrow), 'verified');
});

test('hasContact accurately detects phone numbers, emails and links', () => {
  assert.equal(hasContact('Call me on 08071777770 please'), true);
  assert.equal(hasContact('Contact us at help@example.com'), true);
  assert.equal(hasContact('Check this out: https://phishing.example'), true);
  assert.equal(hasContact('Go to www.example.com'), true);
  assert.equal(hasContact('Just remember to bring your original receipt to the faculty office.'), false);
});


test('parseAdminUsers reads ADMIN_USERS and keeps ADMIN_PASSWORD as the "admin" fallback', () => {
  const users = parseAdminUsers('ada:longpassword1, Tunde:long:pass:2,bad,x:,:nope', 'legacy-pass');
  assert.deepEqual(users.map((u) => u.name), ['ada', 'tunde', 'admin']);
  assert.equal(users[1].password, 'long:pass:2'); // everything after the first colon
  assert.deepEqual(parseAdminUsers('admin:from-list', 'legacy-pass').map((u) => u.password), ['from-list']); // list wins over fallback
  assert.deepEqual(parseAdminUsers(undefined, undefined), []);
  assert.deepEqual(parseAdminUsers(undefined, 'legacy-pass').map((u) => u.name), ['admin']);
});

test('admin sessions are bound to the user, password and salt', () => {
  const users = parseAdminUsers('ada:longpassword1,tunde:longpassword2');
  const [ada] = users;
  const salt = 'a-long-random-salt';
  const token = makeSession(ada, salt);
  assert.equal(verifySession(token, users, salt), 'ada');
  assert.equal(verifySession(token, users, 'other-salt'), null);
  assert.equal(verifySession(token, [{ name: 'ada', password: 'changed-password' }], salt), null); // password change logs out
  assert.equal(verifySession(token, [users[1]], salt), null); // removed user logs out
  assert.equal(verifySession(token.replace('ada.', 'tunde.'), users, salt), null); // cannot switch user
  assert.equal(verifySession(token + 'x', users, salt), null);
  assert.equal(verifySession('garbage', users, salt), null);
  const old = makeSession(ada, salt, Date.now() - SESSION_MS - 1000);
  assert.equal(verifySession(old, users, salt), null); // expired
  assert.equal(passwordMatches('longpassword1', 'longpassword1'), true);
  assert.equal(passwordMatches('longpassword1', 'longpassword2'), false);
});

test('audience: empty lists mean everyone, a chosen faculty or department sees its own items first', () => {
  const all = { id: 'a' };
  const sci = { id: 'b', audience_faculties: ['science'] };
  const cs = { id: 'c', audience_departments: ['cs'] };
  const law = { id: 'd', audience_faculties: ['law'] };
  const none = { faculty: '', department: '' };
  const csStudent = { faculty: 'science', department: 'cs' };
  const sciOnly = { faculty: 'science', department: '' };
  assert.equal(forEveryone(all), true);
  assert.equal(forEveryone(sci), false);
  assert.equal(visibleFor(law, none), true); // nothing chosen: show everything
  assert.equal(visibleFor(law, csStudent), false);
  assert.equal(visibleFor(all, csStudent), true);
  assert.equal(visibleFor(sci, csStudent), true); // the student's faculty
  assert.equal(visibleFor(cs, csStudent), true); // the student's department
  assert.equal(visibleFor(cs, sciOnly), false); // a faculty-only student does not get department-only items
  assert.equal(matchOf(cs, csStudent), 'department');
  assert.equal(matchOf(sci, csStudent), 'faculty');
  assert.equal(matchOf(all, csStudent), null);
  assert.equal(matchOf(sci, none), null);
  assert.equal(matchLabel('department'), 'For your department');
  assert.equal(matchLabel('faculty'), 'For your faculty');
  assert.equal(matchLabel(null), null);
  assert.deepEqual(audienceFirst([all, sci, cs, law], csStudent).map((x) => x.id), ['b', 'c', 'a', 'd']);
  assert.deepEqual(audienceFirst([all, sci], none).map((x) => x.id), ['a', 'b']);
  assert.deepEqual(cleanIds(['cs', 'cs', 'Bad Id', 5, 'law']), ['cs', 'law']);
  assert.deepEqual(cleanIds('nope'), []);
});

test('normalizeAudience keeps real ids and drops departments already covered by a whole faculty', () => {
  const depts = [{ id: 'cs', faculty_id: 'science' }, { id: 'bio', faculty_id: 'science' }, { id: 'tax', faculty_id: 'law' }];
  assert.deepEqual(normalizeAudience(['science'], ['cs', 'tax'], ['science', 'law'], depts), { audience_faculties: ['science'], audience_departments: ['tax'] });
  assert.deepEqual(normalizeAudience(['ghost'], ['nope'], ['science'], depts), { audience_faculties: [], audience_departments: [] });
  assert.deepEqual(normalizeAudience('x', undefined, ['science'], depts), { audience_faculties: [], audience_departments: [] });
  assert.deepEqual(normalizeAudience(['science', 'science'], ['cs', 'cs'], ['science', 'law'], depts).audience_faculties, ['science']);
});

test('reassigning and deleting a faculty or department: usage counts and id swaps', () => {
  const guides = [{ audience_departments: ['cs'] }, { audience_departments: ['cs', 'law'] }, { audience_faculties: ['science'] }];
  const updates = [{ audience_departments: ['cs'] }];
  const u = audienceUsage('department', 'cs', guides, updates);
  assert.deepEqual([u.guides, u.updates, u.inUse, u.parts], [2, 1, true, '2 guides and 1 update']);
  assert.equal(audienceUsage('department', 'cs', [{ audience_departments: ['cs'] }], []).parts, '1 guide');
  assert.equal(audienceUsage('faculty', 'science', guides, updates).parts, '1 guide');
  assert.equal(audienceUsage('faculty', 'law', guides, updates).inUse, false);
  assert.deepEqual(replaceId(['cs', 'law'], 'cs', 'bio'), ['bio', 'law']);
  assert.deepEqual(replaceId(['cs', 'bio'], 'cs', 'bio'), ['bio']); // no duplicates after the swap
  assert.deepEqual(replaceId(null, 'cs', 'bio'), []);
  const names = audienceText({ audience_faculties: ['science'], audience_departments: ['tax'] }, [{ id: 'science', name: 'Science' }], [{ id: 'tax', name: 'Tax Law' }]);
  assert.equal(names, 'Science (whole faculty), Tax Law');
  assert.equal(audienceText({}, [], []), 'Everyone');
});

test('push audience filter: everyone, by faculty, by department, or both', () => {
  const topic = '&topics=cs.' + encodeURIComponent('["urgent"]');
  assert.equal(filterFor([], []), topic);
  assert.equal(filterFor(['science'], []), '&or=' + encodeURIComponent('(faculty_id.in.(science))') + topic);
  assert.equal(filterFor([], ['cs', 'bio']), '&or=' + encodeURIComponent('(department_id.in.(cs,bio))') + topic);
  assert.equal(filterFor(['law'], ['cs']), '&or=' + encodeURIComponent('(faculty_id.in.(law),department_id.in.(cs))') + topic);
  assert.ok(filterFor([], [], 'guides').includes(encodeURIComponent('["guides"]')));
});

test('the push soft prompt asks once, snoozes for 14 days and respects "no thanks"', () => {
  const now = Date.UTC(2026, 10, 6);
  const day = 86_400_000;
  assert.equal(canAsk(null, now), true);
  assert.equal(canAsk({ choice: 'yes', at: now - 100 * day }, now), false);
  assert.equal(canAsk({ choice: 'never', at: now - 100 * day }, now), false);
  assert.equal(canAsk({ choice: 'later', at: now - 13 * day }, now), false);
  assert.equal(canAsk({ choice: 'later', at: now - 14 * day }, now), true);
  assert.deepEqual(parseStored(JSON.stringify({ choice: 'later', at: 5 })), { choice: 'later', at: 5 });
  assert.equal(parseStored('{"choice":"maybe","at":1}'), null);
  assert.equal(parseStored('not json'), null);
  assert.equal(parseStored(null), null);
  // Engagement: never on first load, then the second page view or 20 seconds.
  assert.equal(engaged(1, 0), false);
  assert.equal(engaged(1, 19_999), false);
  assert.equal(engaged(2, 0), true);
  assert.equal(engaged(1, 20_000), true);
  assert.equal(skipPath('/admin'), true);
  assert.equal(skipPath('/notifications'), true);
  assert.equal(skipPath('/settings'), true);
  assert.equal(skipPath('/install'), true);
  assert.equal(skipPath('/guides/course-registration'), false);
  assert.equal(skipPath('/'), false);
});

test('an editor can set the status by hand, and it always wins over the automatic one', () => {
  const today = new Date().toISOString().slice(0, 10);
  const old = new Date(Date.now() - 200 * 86_400_000).toISOString().slice(0, 10);
  const past = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  assert.equal(statusOf(today, null, null), 'verified'); // no override: automatic
  assert.equal(statusOf(old, null, 'verified'), 'verified'); // stale date, but set by hand
  assert.equal(statusOf(null, null, 'expired'), 'expired');
  assert.equal(statusOf(today, past, 'review'), 'review'); // valid-until has passed, but set by hand
  assert.equal(statusOf(today, null, 'closed'), 'closed');
  assert.equal(cleanStatus('closed'), 'closed');
  assert.equal(cleanStatus('Verified'), null);
  assert.equal(cleanStatus(''), null);
  assert.equal(cleanStatus(undefined), null);
  const guides = [{ slug: 'one', title: 'One', category: 'c', source: { lastVerified: old }, validUntil: null, statusOverride: 'verified' }];
  assert.equal(resolveRecommended(['one'], guides, statusOf)[0].status, 'verified'); // recommended cards use it too
});

test('push endpoints are limited to real push services', () => {
  assert.equal(isPushEndpoint('https://fcm.googleapis.com/fcm/send/abc'), true);
  assert.equal(isPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/abc'), true);
  assert.equal(isPushEndpoint('https://web.push.apple.com/abc'), true);
  assert.equal(isPushEndpoint('https://db5p.notify.windows.com/?token=abc'), true);
  assert.equal(isPushEndpoint('http://fcm.googleapis.com/fcm/send/abc'), false);
  assert.equal(isPushEndpoint('https://127.0.0.1/x'), false);
  assert.equal(isPushEndpoint('https://evil.example.com/fcm.googleapis.com'), false);
  assert.equal(isPushEndpoint('https://fcm.googleapis.com.evil.example.com/x'), false);
  assert.equal(isPushEndpoint('https://user:pw@fcm.googleapis.com/x'), false);
  const keys = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) };
  assert.ok(parseSubscription({ endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys }));
  assert.equal(parseSubscription({ endpoint: 'https://fcm.googleapis.com/x', keys: { ...keys, auth: 'short' } }), null);
  assert.equal(parseSubscription({ endpoint: 'https://fcm.googleapis.com/x' }), null);
});

test('rate limiter blocks after the limit', () => {
  const key = 'test:' + Math.random();
  for (let i = 0; i < 3; i++) assert.equal(hit(key, 3, 60_000), 0);
  assert.ok(hit(key, 3, 60_000) > 0);
});

test('cleanGuideSlugs keeps up to 3 valid, unique slugs', () => {
  assert.deepEqual(cleanGuideSlugs(['a', 'b', 'a', 'c', 'd']), ['a', 'b', 'c']);
  assert.deepEqual(cleanGuideSlugs(['ok-1', 'Bad Slug', 5, null, '../x', '']), ['ok-1']);
  assert.deepEqual(cleanGuideSlugs('nope'), []);
  assert.deepEqual(cleanGuideSlugs(undefined), []);
});

test('resolveRecommended skips guides that are unpublished or deleted, quietly', () => {
  const g = (slug) => ({ slug, title: slug.toUpperCase(), category: 'c', source: { lastVerified: '2026-11-01' }, validUntil: null });
  const published = [g('one'), g('two')];
  const status = () => 'verified';
  assert.deepEqual(resolveRecommended(['two', 'gone', 'one'], published, status).map((r) => r.slug), ['two', 'one']); // order kept, missing skipped
  assert.deepEqual(resolveRecommended(['gone'], published, status), []);
  assert.deepEqual(resolveRecommended(null, published, status), []);
  assert.equal(resolveRecommended(['one'], published, status)[0].status, 'verified');
});

test('a push notification opens a guide only when exactly one published guide is recommended', () => {
  const published = ['one', 'two', 'three'];
  assert.equal(notificationPath(['one'], published), '/guides/one');
  assert.equal(notificationPath([], published), null);
  assert.equal(notificationPath(['one', 'two'], published), null);
  assert.equal(notificationPath(['one', 'two', 'three'], published), null);
  assert.equal(notificationPath(['gone'], published), null); // unpublished or deleted: fall back to /updates
  assert.equal(notificationPath(undefined, published), null);
});

test('parseFeedback accepts clean feedback and rejects the rest', () => {
  const ok = parseFeedback({ kind: 'outdated', message: '  The hostel fee on this page looks old.  ', page: ' /guides/hostel ' }, hasContact);
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.value, { kind: 'outdated', message: 'The hostel fee on this page looks old.', page: '/guides/hostel' });
  assert.equal(parseFeedback({ kind: 'other', message: 'Something is wrong here' }, hasContact).value.page, null);
  assert.equal(parseFeedback({ kind: 'nope', message: 'Something is wrong here' }, hasContact).ok, false);
  assert.equal(parseFeedback({ kind: 'other', message: 'hi' }, hasContact).ok, false); // too short
  assert.equal(parseFeedback({ kind: 'other', message: 'x'.repeat(FEEDBACK_MAX + 1) }, hasContact).ok, false);
  assert.equal(parseFeedback({ kind: 'other', message: 'x'.repeat(FEEDBACK_MAX) }, hasContact).ok, true);
  assert.equal(parseFeedback({ kind: 'other', message: 'See https://phishing.example now' }, hasContact).ok, false);
  assert.equal(parseFeedback({ kind: 'other', message: 'Call me on 08071777770 please' }, hasContact).ok, false);
  assert.equal(parseFeedback({ kind: 'other', message: 'Email me at help@example.com' }, hasContact).ok, false);
  assert.equal(parseFeedback({ kind: 'other', message: 'Something is wrong here', page: 'www.example.com' }, hasContact).ok, false);
  assert.equal(parseFeedback({ kind: 'other', message: 'Something is wrong here', page: 'p'.repeat(300) }, hasContact).value.page.length, FEEDBACK_PAGE_MAX);
  assert.equal(parseFeedback(null, hasContact).ok, false);
});

test('cleanTopics keeps known topics and defaults old devices to urgent', () => {
  assert.deepEqual(cleanTopics(undefined), ['urgent']); // older clients send nothing
  assert.deepEqual(cleanTopics('urgent'), ['urgent']);
  assert.deepEqual(cleanTopics(['guides', 'urgent']), ['urgent', 'guides']);
  assert.deepEqual(cleanTopics(['guides', 'bogus', 5]), ['guides']);
  assert.deepEqual(cleanTopics([]), []); // the student turned every topic off
});

import './push-test-route.mjs';
import './postcss-security.mjs';
import './rate-security.mjs';
