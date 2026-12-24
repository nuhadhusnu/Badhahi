"use client";
import Share from "@/components/Share";
import Owner from "@/components/Owner";
import Bar from "@/components/Bar";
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
  useEffect(() => { sb.from("feed").select().eq("id", id).maybeSingle().then(async ({ data }) => {
    // Old completed posts leave the feed; their owner can still open them.
    if (!data) { const own = await sb.from("listings").select().eq("id", id).eq("owner_id", (await sb.auth.getSession()).data.session?.user.id || "00000000-0000-0000-0000-000000000000").maybeSingle(); if (own.data) data = { ...own.data, mine: true }; }
    setL(data); if (data?.type === "sell") setText(T("Is this still available?")); }); }, [id]);
  if (l === undefined) return <p>{T("Loading…")}</p>;
  if (!l) return <p>{T("This post is closed or gone.")}</p>;
  const action = { give: "Request item", swap: "Propose a swap", sell: "Message seller", ask: "I have this / Offer help" }[l.type as "give"];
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
    <h1>{l.title}</h1>
    <p className={l.status}><span className="status">{T(label(l.type, l.status))}</span></p>
    <p>{l.note}</p>
    {[["From", l.anonymous ? T("Anonymous neighbor") : l.owner_name], ["Condition", T(l.condition || l.ask_tag)], ["Wants", l.wants], ["MVR", l.price], ["Handover", l.handover?.split(" | ").map((x: string) => T(x)).join(" · ")], ["Island", isle(l.island)], ["Pickup", l.landmark], ["Return by", l.return_by]]
      .map(([k, v]) => v != null && v !== "" && <div className="row" key={k}><span>{T(k)}</span><span>{v}</span></div>)}
    {l.approved === false ? <p className="notice">{T("Waiting for approval")}</p> : <Share id={id} title={l.title} />}
    {l.mine && <Owner id={id} status={l.status} />}
    {!l.mine && l.status === "open" && <>
      <textarea dir="auto" value={text} onChange={e => setText(e.target.value)} placeholder={l.type === "swap" ? "What are you offering?" : "e.g. I can pick up after 5 PM"} />
      {l.type === "ask" && <label><input type="checkbox" checked={anon} onChange={e => setAnon(e.target.checked)} />{T("Reply anonymously")}</label>}
      <button disabled={!text.trim()} onClick={send}>{T(action)}</button></>}
    {!l.mine && <button className="quiet" onClick={async () => {
      if (!(await me())) return;
      const reason = prompt(T("Why are you reporting this?"))?.trim(); if (!reason) return;
      const { error } = await sb.from("reports").insert({ listing_id: id, reason: reason.slice(0, 200) });
      setErr(error && error.code !== "23505" ? error.message : T("Report sent")); }}>{T("Report")}</button>}
    <p>{err}</p>
  </>;
}
