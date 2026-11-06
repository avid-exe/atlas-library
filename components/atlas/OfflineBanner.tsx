'use client';
import { WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';

export function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  // The live region stays in the page so screen readers announce the message when it appears.
  return (
    <div role="status" className="not-print fixed inset-x-0 bottom-0 z-50">
      {offline && (
        <p className="flex items-center gap-2 border-t border-review-border bg-review-bg px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-sm text-review-text">
          <WifiOff className="size-4 shrink-0" aria-hidden="true" />
          You are offline. Showing saved information, it may be out of date.
        </p>
      )}
    </div>
  );
}
