"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Bar from "@/components/Bar";
import Logo from "@/components/Logo";
import Thumb from "@/components/Thumb";
import { useT } from "@/lib/i18n";
import { sb, label } from "@/lib/sb";
export default function Store() {
  const T = useT();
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
    <div className="feed">{items.map(i => <Link href={`/listing/${i.id}`} key={i.id} className={`card ${i.status}`}>
      <div className="info"><b>{i.title}</b><strong>MVR {i.price}</strong><br /><span className="status">{T(label(i.type, i.status))}</span></div>
      {i.photos[0] ? <img className="thumb" src={i.photos[0]} alt="" /> : <Thumb category={i.category} />}
    </Link>)}</div>
  </>;
}
