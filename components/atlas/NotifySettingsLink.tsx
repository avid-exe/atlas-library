'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BlockedHelp } from './NotifyPanel';

// "Go to notification settings". When the browser has already blocked notifications there is nothing useful to
// open, so no link is shown. The student gets the steps for their browser instead.
export function NotifySettingsLink() {
  const [blocked, setBlocked] = useState(false);
  useEffect(() => { setBlocked('Notification' in window && Notification.permission === 'denied'); }, []);
  if (blocked) return <BlockedHelp />;
  return <Link href="/notifications" className="text-link underline underline-offset-4 hover:no-underline">Go to notification settings</Link>;
}
