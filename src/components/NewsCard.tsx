import Link from "next/link";
import { fmtDayShort } from "@/lib/dates";
import { Icon } from "./Icon";

export function NewsCard({
  n,
}: {
  n: { id: string; title: string; body: string; category: string | null; important: boolean; published_at: string };
}) {
  return (
    <Link href={`/actus/${n.id}`} className="card block space-y-3 sm:p-5">
      <div className="flex items-center gap-2 text-xs text-muted">
        {n.important && <span className="chip bg-red-100 text-red-700">Important</span>}
        {n.category && <span className="chip bg-line text-ink">{n.category}</span>}
        <span>{fmtDayShort(n.published_at)}</span>
      </div>
      <h2 className="font-sport text-[28px] leading-tight font-semibold">{n.title}</h2>
      <p className="line-clamp-2 text-sm leading-relaxed text-muted">{n.body}</p>
      <span className="text-link">Lire l&apos;actualité <Icon name="arrow" className="h-4 w-4" /></span>
    </Link>
  );
}
