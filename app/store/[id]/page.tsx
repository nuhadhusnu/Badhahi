"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Bar from "@/components/Bar";
import Logo from "@/components/Logo";
import PostCard from "@/components/PostCard";
import { useFavourites } from "@/lib/fav";
import { useT } from "@/lib/i18n";
import { sb } from "@/lib/sb";
export default function Store() {
  const T = useT();
  const fav = useFavourites();
  const { id } = useParams<{ id: string }>();
  const [s, setS] = useState<any>();
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    sb.from("store_pages").select().eq("id", id).maybeSingle().then(r => setS(r.data));
    sb.from("feed").select().eq("store_id", id).order("created_at", { ascending: false }).then(r => setItems(r.data || []));
  }, [id]);
  if (s === undefined) return <p>{T("Loading…")}</p>;
  if (!s) return <p>{T("This store is not available.")}</p>;
  return <><Bar title="Store" />
    <div className="shop"><Logo src={s.logo} name={s.name} /><h1><bdi>{s.name}</bdi></h1><span className="verified">✓ {T("Verified store")}</span></div>
    <p dir="auto">{s.about}</p>
    {!items.length && <p>{T("No items in this store yet.")}</p>}
    <div className="feed">{items.map(i => <PostCard key={i.id} i={i} saved={!!fav.ids?.includes(i.id)} toggle={() => fav.toggle(i.id)} />)}</div>
  </>;
}
