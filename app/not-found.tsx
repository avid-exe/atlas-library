import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { PageShell } from '@/components/atlas/Layout';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <PageShell narrow>
      <div className="py-16 text-center">
        <h1 className="text-4xl font-bold tracking-tight">404 — Page Not Found</h1>
        <p className="mt-4 text-muted-foreground">
          The guide or page you are looking for does not exist or has been moved.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Button asChild>
            <Link href="/guides">
              <ArrowLeft className="mr-1.5 size-4" /> Browse all guides
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/">Back to home</Link>
          </Button>
        </div>
      </div>
    </PageShell>
  );
}

