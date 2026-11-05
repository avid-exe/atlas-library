import React from 'react';

// Matches Nigerian phone numbers, URLs, and official Nigerian domain names.
// Supports 080..., 090..., +234..., and numbers separated by spaces or hyphens.
const TOKEN_REGEX = /((\+?234|0)[789][01][\d\s-]{7,11}\d|https?:\/\/[^\s]+|\b[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.(?:com\.ng|edu\.ng|gov\.ng|org\.ng)(?:\/[^\s]*)?)/gi;
const LINK_CLS = 'text-link underline underline-offset-4 hover:no-underline';

function sanitizeUrl(raw: string): { clean: string; trailing: string } {
  // Strip trailing punctuation so "https://example.com." doesn't produce a broken link
  const match = raw.match(/[.,;:!?)'"]+$/);
  if (!match) return { clean: raw, trailing: '' };
  const trailing = match[0];
  return { clean: raw.slice(0, -trailing.length), trailing };
}

function isPhone(val: string): boolean {
  const digits = val.replace(/[\s.-]/g, '');
  return /^(\+?234|0)[789][01]\d{8}$/.test(digits);
}

export function Rich({ text }: { text: string }) {
  if (!text) return null;

  const parts = text.split(TOKEN_REGEX);

  return (
    <>
      {parts.map((p, i) => {
        if (!p) return null;
        // Even indices are plain text
        if (i % 3 === 0) {
          return <React.Fragment key={i}>{p}</React.Fragment>;
        }

        // Check if phone number
        if (isPhone(p)) {
          const rawDigits = p.replace(/[\s.-]/g, '');
          const tel = rawDigits.startsWith('0') ? `+234${rawDigits.slice(1)}` : rawDigits.startsWith('+') ? rawDigits : `+${rawDigits}`;
          return (
            <a key={i} href={`tel:${tel}`} className={LINK_CLS}>
              {p}
            </a>
          );
        }

        // Check if URL or Domain
        if (p.startsWith('http://') || p.startsWith('https://') || /\.(com|edu|gov|org)\.ng/i.test(p)) {
          const { clean, trailing } = sanitizeUrl(p);
          const href = clean.startsWith('http://') || clean.startsWith('https://') ? clean : `https://${clean}`;
          return (
            <React.Fragment key={i}>
              <a href={href} target="_blank" rel="noopener noreferrer" className={LINK_CLS}>
                {clean}
              </a>
              {trailing}
            </React.Fragment>
          );
        }

        return <React.Fragment key={i}>{p}</React.Fragment>;
      })}
    </>
  );
}
