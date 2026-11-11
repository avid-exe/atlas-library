// SEED CONTENT. Replace every REPLACE-ME url with the real official link,
// then set lastVerified to the date you checked it. Entries with
// lastVerified = null show as "Needs review" in the UI.
export type Guide = {
  slug: string; title: string; category: string; summary: string;
  steps: string[]; mistakes: string[];
  // Optional. Put files in /public/guides and use '/guides/name.png', or any https image URL. alt is required.
  images?: { src: string; alt: string; caption?: string }[];
  keyFacts?: { label: string; value: string }[];
  troubleshooting?: { q: string; a: string }[];
  related?: string[]; // slugs of related guides
  validUntil?: string | null; // after this date the guide shows as Closed
  statusOverride?: 'verified' | 'review' | 'expired' | 'closed' | null; // set by an editor; empty means the status is automatic
  // Who the guide is for. Both lists empty or missing means all students.
  audience_faculties?: string[];
  audience_departments?: string[];
  source: { title: string; owner: string; url: string; lastVerified: string | null };
};

const OWNER = 'UNILESA';
export const guides: Guide[] = [
  {
    slug: 'student-portal', title: 'Find the student portal', category: 'University systems',
    summary: 'Open the official UNILESA student portal for registration, results and records.',
    steps: ['Open the official portal link below.', 'Sign in with your matric number and password.', 'If sign-in fails, use the portal recovery guide before contacting anyone.'],
    mistakes: ['Entering your password on any site that is not the official portal.', 'Mixing up the portal with the learning platform.'],
    source: { title: 'UNILESA student portal', owner: OWNER, url: 'https://REPLACE-ME', lastVerified: null },
  },
  {
    slug: 'course-registration', title: 'Register your courses', category: 'Registration',
    summary: 'Where and when to register courses each session, and who to ask when a course will not load.',
    steps: ['Check the official calendar for the registration window.', 'Sign in to the portal and open course registration.', 'Confirm with your department if a course is missing.'],
    mistakes: ['Waiting until the last day of registration.', 'Following dates shared in chat groups instead of the official calendar.'],
    source: { title: 'Academic calendar', owner: OWNER, url: 'https://REPLACE-ME', lastVerified: null },
  },
  {
    slug: 'student-affairs', title: 'Contact Student Affairs', category: 'Student support',
    summary: 'Reach Student Affairs for accommodation, welfare, discipline and general student support.',
    steps: ['Open the official contact page below.', 'Use the listed email or office for your issue.', 'Bring your matric number and any reference you were given.'],
    mistakes: ['Using phone numbers from unofficial pages.'],
    source: { title: 'Student Affairs contacts', owner: OWNER, url: 'https://REPLACE-ME', lastVerified: null },
  },
  {
    slug: 'verify-a-notice', title: 'Check that a notice is genuine', category: 'Notices',
    summary: 'Confirm a school notice is real before you act on it or pay anything.',
    steps: ['Find the same notice on the official UNILESA news page.', 'Check the date and who signed it.', 'Never pay through a link you received only in a chat group.'],
    mistakes: ['Forwarding a notice before confirming it.', 'Trusting screenshots with no official link.'],
    source: { title: 'Official news page', owner: OWNER, url: 'https://REPLACE-ME', lastVerified: null },
  },
  {
    slug: 'hostel-accommodation-application', title: 'Apply for UNILESA hostel accommodation', category: 'Accommodation',
    summary: 'How to apply for 2026/2027 hostel accommodation through the UNILESA Services Portal. Applications open Friday, 6 November 2026 at 10:00 a.m.',
    keyFacts: [
      { label: 'Opens', value: 'Friday, 6 November 2026, 10:00 a.m.' }, { label: 'Who', value: 'Fresh and returning students' },
      { label: 'Where', value: 'UNILESA Services Portal (unilesaservices.com.ng)' }, { label: 'Have ready', value: 'Phone number, email address, date of birth' },
    ],
    steps: [
      'Visit the UNILESA Services Portal at unilesaservices.com.ng.', 'Click Login at the upper-right corner of the portal.', 'Enter the phone number of the applicant.',
      'Dial the service line 08071777770 using the same phone number you entered in the previous step.',
      'New users: enter your full name, email address and date of birth to generate your four-digit login PIN. Returning users: enter your four-digit login PIN.',
      'Once logged in, click Student.', 'Go to Accommodation.', 'Select your preferred accommodation category.', 'Proceed to make payment.', 'Print your evidence of payment to present during room allocation.',
    ],
    mistakes: [
      'Waiting until opening day to create your login PIN. New users should do the first four steps before Friday, 6 November 2026, 10:00 a.m.',
      'Dialing the service line with a different phone number from the one entered on the portal.', 'Forgetting to print your evidence of payment, which you need at room allocation.',
    ],
    related: ['student-affairs', 'verify-a-notice'],
    source: { title: 'Public notice: 2026/2027 UNILESA hostel accommodation application', owner: 'Office of the Dean, Student Affairs', url: 'https://unilesaservices.com.ng', lastVerified: null },
  },
];

export const categories = Array.from(new Set(guides.map((g) => g.category)));

