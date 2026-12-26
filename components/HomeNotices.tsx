"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { sb } from "@/lib/sb";
import { useT } from "@/lib/i18n";
import { useIslands } from "@/lib/islands";
const KINDS = { lost: "Lost", found: "Found", blood: "Blood needed", event: "Event" } as const;
// One slim line on Home that shows the latest notices one after another. Follows the island filter; blood requests come first.
export default function HomeNotices({ island }: { island: string }) {
  const T = useT(), islands = useIslands();
  const [all, setAll] = useState<any[]>([]);
  const [at, setAt] = useState(0);
  useEffect(() => { sb.auth.getSession().then(async ({ data }) => {
    if (!data.session) return;   // phone numbers and names are for signed-in people
    const r = await sb.from("notice_feed").select().eq("approved", true).order("created_at", { ascending: false }).limit(100);
    setAll(r.data || []); }); }, []);
  const near = island.startsWith("atoll:") ? islands.filter(x => x.atoll === island.slice(6)).map(x => x.name) : island ? [island] : null;
  const list = all.filter(n => !near || !n.island || near.includes(n.island)).sort((a, b) => +(b.kind === "blood") - +(a.kind === "blood"));
  const n = list[at % (list.length || 1)];
  return <div className={n?.kind === "blood" ? "notebar blood" : "notebar"}>
    <Link href="/notices">
      {/* With several notices each one slides in, pauses, slides away, and the next follows. */}
      <div key={at} className={list.length > 1 ? "slide turn" : "slide"} onAnimationEnd={() => setAt(x => x + 1)}>
      {!n && <span aria-hidden>📢</span>}
      {n ? <><span className={`kind ${n.kind}`}>{T(KINDS[n.kind as "lost"])}</span><strong dir="auto">{n.title}</strong>{list.length > 1 && <small dir="ltr">{at % list.length + 1}/{list.length}</small>}</>
        : <strong>{T("Community notices")}</strong>}
      </div>
    </Link>
    {n?.phone && <a className="call" aria-label={`${T("Phone number")} ${n.phone}`} href={`tel:${n.phone.replace(/ /g, "")}`}>📞</a>}
  </div>;
}
