"use client";
import { useEffect, useState } from "react";
import Bar from "@/components/Bar";
import PostCard from "@/components/PostCard";
import { useFavourites } from "@/lib/fav";
import { useT } from "@/lib/i18n";
import { sb, me } from "@/lib/sb";
export default function Saved() {
  const T = useT();
  const { ids, toggle } = useFavourites();
  const [items, setItems] = useState<any[] | null>(null);
  useEffect(() => { me(); }, []);
  // Sold, hidden or removed posts are no longer in the feed, so they drop off this list.
  useEffect(() => { if (ids && !items) sb.from("feed").select().in("id", ids).then(r => setItems(r.data || [])); }, [ids, items]);
  if (!items || !ids) return <p>{T("Loading…")}</p>;
  const shown = items.filter(i => ids.includes(i.id));
  return <><Bar title="Saved" />
    {!shown.length && <p>{T("No saved posts yet. Tap the heart on a post.")}</p>}
    <div className="feed">{shown.map(i => <PostCard key={i.id} i={i} saved toggle={() => toggle(i.id)} />)}</div></>;
}
