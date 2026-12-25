"use client";
import Logo from "@/components/Logo";
import Heart from "@/components/Heart";
import { useFavourites } from "@/lib/fav";
import { off } from "@/components/PostCard";
import Share from "@/components/Share";
import Owner from "@/components/Owner";
import Bar from "@/components/Bar";
import Request from "@/components/Request";
import { hold as holdItem } from "@/lib/cart";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import { useIslandName } from "@/lib/islands";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { sb, me, label } from "@/lib/sb";
export default function Listing() {
  const T = useT();
  const isle = useIslandName();
  const { id } = useParams<{ id: string }>();
  const [l, setL] = useState<any>();
  const [text, setText] = useState("");
  const [anon, setAnon] = useState(false);
  const [err, setErr] = useState("");
  const [reqs, setReqs] = useState<any[]>([]);
  const [inCart, setInCart] = useState(false);
  const [n, setN] = useState(1);
  const fav = useFavourites();
  useEffect(() => { sb.from("cart").select("listing_id").eq("listing_id", id).then(r => setInCart(!!r.data?.length)); }, [id]);
  // Requests on this post that you may see: all of them if it is yours, else only your own.
  useEffect(() => { sb.from("inbox").select().eq("listing_id", id).not("request", "is", null).then(r => setReqs(r.data || [])); }, [id]);
  useEffect(() => { sb.from("feed").select().eq("id", id).maybeSingle().then(async ({ data }) => {
    // Old completed posts leave the feed; their owner can still open them.
    if (!data) { const own = await sb.from("listings").select().eq("id", id).eq("owner_id", (await sb.auth.getSession()).data.session?.user.id || "00000000-0000-0000-0000-000000000000").maybeSingle(); if (own.data) data = { ...own.data, mine: true }; }
    setL(data); if (data?.type === "sell") setText(T("Is this still available?")); }); }, [id]);
  if (l === undefined) return <p>{T("Loading…")}</p>;
  if (!l) return <p>{T("This post is closed or gone.")}</p>;
  const hold = { give: "Reserve", sell: "Buy" }[l.type as "give"];
  const action = { give: "Message giver", swap: "Propose a swap", sell: "Message seller", ask: "I have this / Offer help" }[l.type as "give"];
  const sell = l.type === "sell", count = Math.min(n, l.qty ?? 1);
  // One open order per buyer on a post.
  const ordered = !l.mine && reqs.some(r => r.request === "pending" || r.request === "accepted");
  const reserve = async () => setErr(await holdItem(id, sell ? `${T("Send a request to buy this?")} ${count} × MVR ${l.price} = MVR ${Math.round(count * l.price * 100) / 100}` : T("Reserve this item?"), sell ? count : 1));
  async function addToCart() {
    if (!(await me())) return;
    const { error } = await sb.from("cart").insert({ listing_id: id });
    if (error && error.code !== "23505") return setErr(error.message);
    setInCart(true);
  }
  async function send() {
    const uid = await me(); if (!uid) return;
    const old = await sb.from("threads").select("id").eq("listing_id", id).eq("requester_id", uid).maybeSingle();
    const t = old.data ? old : await sb.from("threads").insert({ listing_id: id, anonymous: l.type === "ask" && anon }).select("id").single();
    if (t.error) return setErr(t.error.message);
    const { error } = await sb.from("messages").insert({ thread_id: t.data!.id, body: text });
    if (error) return setErr(error.message);
    location.assign(`/messages/${t.data!.id}`);
  }
  return <>
    <Bar title="Listing" />
    <div className="photos">{l.photos.map((p: string) => <img key={p} src={p} alt={l.title} />)}</div>
    <div className="titlerow"><h1>{l.title}</h1><Heart on={!!fav.ids?.includes(id)} toggle={() => fav.toggle(id)} /></div>
    <p className={l.status}><span className="status">{T(label(l.type, l.status))}</span></p>
    {reqs.filter(r => l.mine ? r.request === "pending" || r.request === "accepted" && (l.type === "sell" || l.status === "reserved") : true).map(r => <Request key={r.id} t={r} contact done={() => location.reload()} />)}
    <p>{l.note}</p>
    {[["From", l.store_id ? <Link key="s" href={`/store/${l.store_id}`}><Logo src={l.store_logo} name={l.owner_name} size={24} />{l.owner_name} ✓</Link> : l.anonymous ? T("Anonymous neighbor") : l.owner_name], ["Condition", T(l.condition || l.ask_tag)], ["Wants", l.wants], ["MVR", off(l) ? <span key="p" className="prices"><strong>{l.price}</strong><s>{l.old_price}</s><span className="kind off" dir="ltr">{off(l)}% OFF</span></span> : l.price], ["Pieces left", sell && (l.qty > 1 || l.mine) ? l.qty : null], ["Handover", l.handover?.split(" | ").map((x: string) => T(x)).join(" · ")], ["Island", isle(l.island)], ["Pickup", l.landmark], ["Return by", l.return_by]]
      .map(([k, v]) => v != null && v !== "" && <div className="row" key={k}><span>{T(k)}</span><span>{v}</span></div>)}
    {l.approved === false ? <p className="notice">{T("Waiting for approval")}</p> : <Share id={id} />}
    {l.mine && <Owner id={id} status={l.status} soldOut={l.type === "sell" && l.qty === 0} />}
    {!l.mine && l.status === "open" && hold && !ordered && !reqs.some(r => r.request === "declined") && <>
      {sell && l.qty > 1 && <div className="stepper"><span>{T("How many?")}</span>
        <button type="button" aria-label="Less" disabled={count <= 1} onClick={() => setN(count - 1)}>−</button>
        <b>{count}</b>
        <button type="button" aria-label="More" disabled={count >= l.qty} onClick={() => setN(count + 1)}>+</button></div>}
      <button className="hold" onClick={reserve}>{T(hold)}{sell && count > 1 ? ` · MVR ${Math.round(count * l.price * 100) / 100}` : ""}</button></>}
    {!l.mine && l.type === "sell" && l.status === "open" && (inCart ? <Link className="cta second" href="/cart">{T("In your cart. View cart")}</Link>
      : <button className="second" onClick={addToCart}>{T("Add to cart")}</button>)}
    {!l.mine && l.status === "open" && <>
      <textarea dir="auto" value={text} onChange={e => setText(e.target.value)} placeholder={l.type === "swap" ? "What are you offering?" : "e.g. I can pick up after 5 PM"} />
      {l.type === "ask" && <label><input type="checkbox" checked={anon} onChange={e => setAnon(e.target.checked)} />{T("Reply anonymously")}</label>}
      <button className={hold ? "quiet" : undefined} disabled={!text.trim()} onClick={send}>{T(action)}</button></>}
    {!l.mine && <button className="quiet" onClick={async () => {
      if (!(await me())) return;
      const reason = prompt(T("Why are you reporting this?"))?.trim(); if (!reason) return;
      const { error } = await sb.from("reports").insert({ listing_id: id, reason: reason.slice(0, 200) });
      setErr(error && error.code !== "23505" ? error.message : T("Report sent")); }}>{T("Report")}</button>}
    <p>{T(err)}</p>
  </>;
}
