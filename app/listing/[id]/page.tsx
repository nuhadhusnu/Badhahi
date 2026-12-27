"use client";
import Logo from "@/components/Logo";
import Act from "@/components/Act";
import { useFavourites } from "@/lib/fav";
import { off } from "@/components/PostCard";
import Share from "@/components/Share";
import Owner from "@/components/Owner";
import Bar from "@/components/Bar";
import Request from "@/components/Request";
import { hold as holdItem } from "@/lib/cart";
import Link from "next/link";
import { useT, usePick } from "@/lib/i18n";
import { useIslandName } from "@/lib/islands";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { sb, me, label } from "@/lib/sb";
export default function Listing() {
  const T = useT();
  const isle = useIslandName();
  const pick = usePick();
  const { id } = useParams<{ id: string }>();
  const [l, setL] = useState<any>();
  const [text, setText] = useState("");
  const [anon, setAnon] = useState(false);
  const [err, setErr] = useState("");
  const [reqs, setReqs] = useState<any[]>([]);
  const [inCart, setInCart] = useState(false);
  const [n, setN] = useState(1);
  const [sold, setSold] = useState(0);
  useEffect(() => { sb.rpc("sold_count", { l: id }).then(r => setSold(Number(r.data) || 0)); }, [id]);
  const fav = useFavourites();
  const [writing, setWriting] = useState(false);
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
  const sell = l.type === "sell", count = Math.min(n, l.qty ?? 1);
  // One open order per buyer on a post.
  const ordered = !l.mine && reqs.some(r => r.request === "pending" || r.request === "accepted");
  const canHold = !l.mine && l.status === "open" && !!hold && !ordered && !reqs.some(r => r.request === "declined");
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
    <div className="photos">{l.photos.map((p: string) => <img key={p} src={p} alt={pick(l.title, l.title_alt)} />)}</div>
    <h1 dir="auto">{pick(l.title, l.title_alt)}</h1>
    <p className={l.status}><span className="status">{T(label(l.type, l.status))}</span></p>
    <p dir="auto">{pick(l.note, l.note_alt)}</p>
    {[["From", l.store_id ? <Link key="s" href={`/store/${l.store_id}`}><Logo src={l.store_logo} name={l.owner_name} size={24} />{l.owner_name} ✓</Link> : l.anonymous ? T("Anonymous neighbor") : l.owner_name], ["Rating", l.rated ? <span key="r"><bdi dir="ltr">★ {l.stars} ({l.rated})</bdi>{l.trusted && <span className="status">{T("Trusted neighbour")}</span>}</span> : null], ["Category", ["Homemade","Food"].includes(l.category) ? T(l.category) : null], ["Pre-order", l.preorder ? (l.prep_days ? `${T("Ready in (days)")}: ${l.prep_days}` : T("Yes")) : null], ["Condition", T(l.condition || l.ask_tag || "")], ["Wants", pick(l.wants, l.wants_alt)], ["MVR", off(l) ? <span key="p" className="prices"><strong>{l.price}</strong><s>{l.old_price}</s><span className="kind off" dir="ltr">{off(l)}% OFF</span></span> : l.price], ["Pieces left", sell && (l.qty > 1 || l.mine) ? l.qty : null], ["Handover", l.handover?.split(" | ").map((x: string) => T(x)).join(" · ")], ["Sold", sold || null], ["Island", isle(l.island)], ["Pickup", l.landmark], ["Return by", l.return_by]]
      .map(([k, v]) => v != null && v !== "" && <div className="row" key={k}><span>{T(k)}</span><span>{v}</span></div>)}
    {reqs.filter(r => l.mine ? r.request === "pending" || r.request === "accepted" && (l.type === "sell" || l.status === "reserved") : r.request !== "completed" && r.request !== "cancelled").map(r => <Request key={r.id} t={r} contact done={() => location.reload()} />)}
    {l.approved === false && <p className="notice">{T("Waiting for approval")}</p>}
    {canHold && sell && l.qty > 1 && <div className="stepper"><span>{T("How many?")}</span>
        <button type="button" aria-label="Less" disabled={count <= 1} onClick={() => setN(count - 1)}>−</button>
        <b>{count}</b>
        <button type="button" aria-label="More" disabled={count >= l.qty} onClick={() => setN(count + 1)}>+</button></div>}
    {canHold && sell && count > 1 && <p className="total">MVR {Math.round(count * l.price * 100) / 100}</p>}
    {writing && !l.mine && l.status === "open" && <div className="compose">
      <textarea autoFocus dir="auto" value={text} onChange={e => setText(e.target.value)} placeholder={T(l.type === "swap" ? "What are you offering?" : "e.g. I can pick up after 5 PM")} />
      {l.type === "ask" && <label><input type="checkbox" checked={anon} onChange={e => setAnon(e.target.checked)} />{T("Reply anonymously")}</label>}
      <button disabled={!text.trim()} onClick={send}>{T("Send")}</button></div>}
    <div className="actionbar postbar">
      {canHold && <Act icon={sell ? "buy" : "reserve"} label={T(hold!)} kind="main" onClick={reserve} />}
      {!l.mine && sell && l.status === "open" && (inCart ? <Act icon="cart" label={T("In cart")} kind="on" href="/cart" /> : <Act icon="cart" label={T("Cart")} onClick={addToCart} />)}
      {!l.mine && l.status === "open" && <Act icon="message" label={T({ give: "Message", swap: "Swap", sell: "Message", ask: "Help" }[l.type as "give"])} kind={writing ? "on" : hold ? undefined : "main"} aria-expanded={writing} onClick={() => setWriting(!writing)} />}
      {l.mine && <Owner id={id} status={l.status} soldOut={l.type === "sell" && l.qty === 0} />}
      <Act icon="heart" label={T("Save")} kind={fav.ids?.includes(id) ? "on" : undefined} aria-pressed={!!fav.ids?.includes(id)} onClick={() => fav.toggle(id)} />
      {l.approved !== false && <Share id={id} small />}
      {!l.mine && <Act icon="report" label={T("Report")} onClick={async () => {
      if (!(await me())) return;
      const reason = prompt(T("Why are you reporting this?"))?.trim(); if (!reason) return;
      const { error } = await sb.from("reports").insert({ listing_id: id, reason: reason.slice(0, 200) });
      setErr(error && error.code !== "23505" ? error.message : T("Report sent")); }} />}
    </div>
    <p>{T(err)}</p>
  </>;
}
