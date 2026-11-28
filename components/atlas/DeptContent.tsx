'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ExternalLink, Landmark, GraduationCap, ClipboardCheck, HeartHandshake, BadgeCheck, House, Megaphone, Wallet, BookOpen, Compass, type LucideIcon } from 'lucide-react';
import type { Update } from '@/lib/db';
import { audienceFirst, matchLabel, matchOf, visibleFor, type Audience } from '@/lib/audience';
import type { WithRecommended } from '@/lib/recommend';
import { fmt } from '@/lib/status';
import { cn } from '@/lib/utils';
import { useChoice } from '@/lib/use-audience';
import { RecommendedGuides } from './RecommendedGuides';
import { NeutralBadge } from './StatusBadge';

type UpdateItem = WithRecommended<Update>;

// Lucide icons render inline SVGs. Every category, including new names, gets an icon.
const CATEGORY_STYLES: { match: RegExp; icon: LucideIcon; description: string }[] = [
  { match: /admission|onboarding|orientation/i, icon: BadgeCheck, description: 'Find your next steps as a new student.' },
  { match: /registration|record|transcript|clearance|result/i, icon: ClipboardCheck, description: 'Guidance for registration and academic records.' },
  { match: /learning|class|course|academic|study|education/i, icon: GraduationCap, description: 'Find your way around classes and learning resources.' },
  { match: /support|welfare|affairs|health|counsell/i, icon: HeartHandshake, description: 'Find student support and where to ask for help.' },
  { match: /accommodation|hostel|housing|residence/i, icon: House, description: 'Explore guidance on student accommodation.' },
  { match: /notice|announcement|news|update/i, icon: Megaphone, description: 'Check notices and find the official information.' },
  { match: /fee|payment|finance|scholarship|bursary/i, icon: Wallet, description: 'Find guidance on fees, payments and funding.' },
  { match: /system|portal|university|technology|digital/i, icon: Landmark, description: 'Access university systems and official services.' },
  { match: /library|research|resource/i, icon: BookOpen, description: 'Explore resources for learning and research.' },
];

function categoryStyle(name: string) {
  return CATEGORY_STYLES.find(({ match }) => match.test(name)) ?? {
    icon: BookOpen,
    description: `Explore guides and official sources for ${name.toLowerCase()}.`,
  };
}

// One published recommended guide opens that guide. Anything else opens the full update.
const updateHref = (u: UpdateItem) => (u.recommended.length === 1 ? `/guides/${u.recommended[0].slug}` : `/updates/${u.id}`);

type AnnouncementCardProps = {
  update: UpdateItem;
  label: string | null;
  heading: 'h2' | 'h3';
  compact?: boolean;
  className?: string;
  href?: string;
};

// The overlay link keeps the whole card clickable without nesting anchors around the guide links.
function AnnouncementCard({ update, label, heading: Heading, compact = false, className, href: hrefProp }: AnnouncementCardProps) {
  const router = useRouter();
  const href = hrefProp ?? updateHref(update);
  return (
    <article
      onClick={(e) => { if (!(e.target as HTMLElement).closest('a')) router.push(href); }}
      className={cn('hover-lift relative flex min-w-0 cursor-pointer flex-col rounded-xl border border-border bg-card p-5', className)}
    >
      <Link href={href} aria-label={`Open ${update.title}`} className="absolute inset-0 rounded-xl" />
      <div className="relative z-10 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs text-muted-foreground">{fmt(update.created_at.slice(0, 10))}</p>
          {label && <NeutralBadge>{label}</NeutralBadge>}
        </div>
        <Heading className={cn('mt-1 break-words', compact ? 'line-clamp-2 min-h-10 text-sm font-semibold leading-5' : 'font-semibold')}>{update.title}</Heading>
        <p className={cn('break-words text-sm leading-relaxed text-muted-foreground', compact ? 'mt-2 line-clamp-3' : 'mt-1.5 whitespace-pre-wrap')}>{compact ? update.body.replace(/\s+/g, ' ').trim() : update.body}</p>
      </div>
      {!compact && update.source_url && (
        <a href={update.source_url} target="_blank" rel="noreferrer" className="relative z-10 mt-3 inline-flex items-center gap-1 text-sm text-link underline underline-offset-4 hover:no-underline">
          Open official source <ExternalLink className="size-3.5" />
        </a>
      )}
      {!!update.recommended.length && (
        <div className={cn("relative z-10", compact && "mt-auto pt-4")}><RecommendedGuides guides={update.recommended} className={compact ? "mt-0" : undefined} /></div>
      )}
    </article>
  );
}

// Home page category shortcuts follow the published guides.
export function CategoryGrid({ items }: { items: (Audience & { category: string })[] }) {
  const choice = useChoice();
  const visible = items.filter((i) => visibleFor(i, choice));
  const categories = Array.from(new Set(visible.map((i) => i.category)));
  if (!categories.length) return <p className="mt-4 text-sm text-muted-foreground">No guides yet.</p>;
  return (
    <div className={cn("mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2", categories.length + 1 !== 4 && "lg:grid-cols-3")}>
      {categories.map((c) => {
        const n = visible.filter((i) => i.category === c).length;
        const { icon: Icon, description } = categoryStyle(c);
        return (
          <Link key={c} href={`/guides?category=${encodeURIComponent(c)}`} className="hover-lift group grid min-w-0 grid-cols-[2rem_minmax(0,1fr)] grid-rows-[auto_1fr_auto] items-start gap-x-3 rounded-xl border border-border bg-card p-4 shadow-sm">
            <span className="row-span-3 flex size-8 items-center justify-center rounded-lg bg-muted text-foreground"><Icon className="size-4" strokeWidth={1.8} aria-hidden="true" /></span>
            <h3 className="min-w-0 self-center break-words text-sm font-medium leading-5">{c}</h3>
            <p className="col-start-2 mt-1.5 mb-3 break-words text-sm leading-5 text-muted-foreground">{description}</p>
            <span className="col-start-2 inline-flex items-center gap-2 text-xs text-muted-foreground">{n} {n === 1 ? 'guide' : 'guides'}<ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" /></span>
          </Link>
        );
      })}
      <Link href="/guides" className="hover-lift group grid min-w-0 grid-cols-[2rem_minmax(0,1fr)] grid-rows-[auto_1fr_auto] items-start gap-x-3 rounded-xl border border-border bg-muted p-4 text-foreground shadow-sm">
        <span className="row-span-3 flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Compass className="size-4" strokeWidth={1.8} aria-hidden="true" /></span>
        <h3 className="min-w-0 self-center break-words text-sm font-medium leading-5">Explore all student guides</h3>
        <p className="col-start-2 mt-1.5 mb-3 break-words text-sm leading-5 text-muted-foreground">Browse every category and find the guidance you need.</p>
        <span className="col-start-2 inline-flex items-center gap-2 text-xs font-medium">Explore guides<ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" /></span>
      </Link>
    </div>
  );
}

export function RecentUpdates({ updates }: { updates: UpdateItem[] }) {
  const choice = useChoice();
  const list = audienceFirst(updates.filter((u) => visibleFor(u, choice)), choice).slice(0, 3);
  if (!list.length) return null;
  return (
    <section className="mt-14" aria-labelledby="recent">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <h2 id="recent" className="text-xl font-semibold">Recent updates</h2>
        <Link href="/updates" className="inline-flex items-center gap-1 text-sm text-link underline underline-offset-4 hover:no-underline">View all updates <ArrowRight className="size-4" /></Link>
      </div>
      <div className="mt-4 grid items-stretch gap-3 md:grid-cols-3">
        {list.map((u) => (
          <AnnouncementCard
            key={u.id}
            update={u}
            label={matchLabel(matchOf(u, choice))}
            heading="h3"
            compact
            href={`/updates/${u.id}`}
            className="h-full overflow-hidden"
          />
        ))}
      </div>
    </section>
  );
}

export function UpdatesList({ updates }: { updates: UpdateItem[] }) {
  const choice = useChoice();
  const list = audienceFirst(updates.filter((u) => visibleFor(u, choice)), choice);
  if (!list.length) return <p className="text-muted-foreground">{updates.length && (choice.faculty || choice.department) ? 'No updates for your faculty or department yet.' : 'No updates yet.'}</p>;
  return (
    <ul className="space-y-3">
      {list.map((u) => (
        <li key={u.id}>
          <AnnouncementCard update={u} label={matchLabel(matchOf(u, choice))} heading="h2" />
        </li>
      ))}
    </ul>
  );
}
