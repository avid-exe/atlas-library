import test from 'node:test';
import assert from 'node:assert/strict';
import { searchGuides } from '../lib/search.ts';
import { statusOf, fmt, daysLeft } from '../lib/status.ts';
import { hasContact, ipHash } from '../lib/guard.ts';
import { parseAdminUsers, makeSession, verifySession, passwordMatches, SESSION_MS } from '../lib/admin-token.ts';
import { visibleFor, deptFirst, isForDepartment, cleanDepartmentIds, departmentUsage, withoutDepartment } from '../lib/department.ts';
import { isPushEndpoint, parseSubscription } from '../lib/push-validate.ts';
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

test('department helpers: empty list means everyone, chosen department comes first', () => {
  const all = { id: 'a' };
  const cs = { id: 'b', departments: ['cs'] };
  const law = { id: 'c', departments: ['law'] };
  assert.equal(visibleFor(cs, ''), true); // nothing chosen: show everything
  assert.equal(visibleFor(law, 'cs'), false);
  assert.equal(visibleFor(all, 'cs'), true);
  assert.equal(isForDepartment(all, 'cs'), false);
  assert.deepEqual(deptFirst([all, cs], 'cs').map((x) => x.id), ['b', 'a']);
  assert.deepEqual(deptFirst([all, cs], '').map((x) => x.id), ['a', 'b']);
  assert.deepEqual(cleanDepartmentIds(['cs', 'cs', 'Bad Id', 5, 'law']), ['cs', 'law']);
  assert.deepEqual(cleanDepartmentIds('nope'), []);
});

test('deleting a department: usage counts, who becomes public, and what is left on each item', () => {
  const unused = departmentUsage('cs', [], []);
  assert.equal(unused.inUse, false);
  assert.equal(unused.parts, '');

  const guides = [{ departments: ['cs'] }, { departments: ['cs', 'law'] }];
  const updates = [{ departments: ['cs'] }];
  const u = departmentUsage('cs', guides, updates);
  assert.equal(u.inUse, true);
  assert.equal(u.guides, 2);
  assert.equal(u.updates, 1);
  assert.equal(u.becomePublic, 2); // the guide and the update that only had cs
  assert.equal(u.parts, '2 guides and 1 update');
  assert.equal(departmentUsage('cs', [{ departments: ['cs'] }], []).parts, '1 guide');
  assert.equal(departmentUsage('cs', [], [{ departments: ['cs'] }]).parts, '1 update');

  assert.deepEqual(withoutDepartment({ departments: ['cs', 'law'] }, 'cs'), ['law']);
  assert.deepEqual(withoutDepartment({ departments: ['cs'] }, 'cs'), []); // empty list = everyone
  assert.deepEqual(withoutDepartment({ departments: null }, 'cs'), []);
  assert.deepEqual(withoutDepartment({}, 'cs'), []);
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
