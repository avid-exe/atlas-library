import test from 'node:test';
import assert from 'node:assert/strict';
import { searchGuides } from '../lib/search.ts';
import { statusOf, fmt, daysLeft } from '../lib/status.ts';
import { hasContact, ipHash } from '../lib/guard.ts';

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

