"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Bar from "@/components/Bar";
import Thumb from "@/components/Thumb";
import { useT, usePick } from "@/lib/i18n";
import { sb, me, label } from "@/lib/sb";
import { cartItems, hold } from "@/lib/cart";
export default function Cart() {
  const T = useT();
  const pick = usePick();
  const [items, setItems] = useState<any[] | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { me().then(id => { if (id) cartItems().then(setItems); }); }, []);
  if (!items) return <p>{T("Loading…")}</p>;
  return <><Bar title="Cart" />
    {!items.length && <p>{T("Your cart is empty.")}</p>}
    {items.map(i => <div className="box" key={i.id}>
      <Link className={`card ${i.status}`} href={`/listing/${i.id}`}>
        <div className="info"><b>{pick(i.title, i.title_alt)}</b><strong>MVR {i.price}</strong><span className="status">{T(label(i.type, i.status))}</span></div>
        {i.photos[0] ? <img className="thumb" src={i.photos[0]} alt="" /> : <Thumb category={i.category} />}
      </Link>
      <div className="acts">
        {i.status === "open" && !i.mine && i.qty > 1 && <Link className="cta" href={`/listing/${i.id}`}>{T("Buy")}</Link>}
        {i.status === "open" && !i.mine && !(i.qty > 1) && <button onClick={async () => setErr(await hold(i.id, T("Send a request to buy this? You pay the seller in person.")))}>{T("Buy")}</button>}
        <button className="danger" onClick={async () => { await sb.from("cart").delete().eq("listing_id", i.id); setItems(items.filter(x => x.id !== i.id)); }}>{T("Remove")}</button>
      </div>
    </div>)}
    <p>{T(err)}</p>
  </>;
}
