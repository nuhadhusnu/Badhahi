"use client";
import { useT } from "@/lib/i18n";
import Request from "@/components/Request";
import Notify from "@/components/Notify";
import Payment from "@/components/Payment";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { sb, me, label } from "@/lib/sb";
export default function Chat() {
  const T = useT();
  const { id } = useParams<{ id: string }>();
  const [t, setT] = useState<any>();
  const [msgs, setMsgs] = useState<any[]>([]);
  const [text, setText] = useState("");
  const load = useCallback(async () => {
    setT((await sb.from("inbox").select().eq("id", id).maybeSingle()).data);
    setMsgs((await sb.from("chat").select().eq("thread_id", id).order("id")).data || []);
  }, [id]);
  useEffect(() => { me(); load(); const i = setInterval(load, 4000); return () => clearInterval(i); }, [load]);
  if (!t) return <p>{T("Loading…")}</p>;
  async function send(e: React.FormEvent) {
    e.preventDefault(); if (!text.trim()) return;
    const { error } = await sb.from("messages").insert({ thread_id: id, body: text });
    if (error) return alert(error.message);
    setText(""); load();
  }
  const status = async (s: string) => { await sb.from("listings").update({ status: s, chosen: s === "open" ? null : id }).eq("id", t.listing_id); load(); };
  return <><h1>{t.title}</h1><p>{T(t.other)}, {T(label(t.type, t.status))}</p>
    <Request t={t} done={load} /><Notify />
    {t.type === "sell" && <Payment thread={id} />}
    {t.type === "sell" ? t.request === "accepted" && <button onClick={async () => { const { error } = await sb.rpc("complete_order", { t: id }); if (error) alert(error.message); load(); }}>{T("Mark completed")}</button> : <>
      {t.i_own && t.status === "open" && <button onClick={() => status("reserved")}>{T("Reserve for this neighbor")}</button>}
      {t.i_own && t.status === "reserved" && t.request !== "pending" && <button onClick={() => status("open")}>{T("Cancel reservation")}</button>}
      {t.status === "reserved" && t.request !== "pending" && <button onClick={async () => { await sb.rpc("mark_done", { l: t.listing_id }); load(); }}>
        {T(t.type === "ask" ? "Mark fulfilled" : t.type === "give" ? "Mark received" : "Mark completed")}</button>}
    </>}
    {msgs.map(m => <div key={m.id} className={m.mine ? "msg mine" : "msg"}>{m.body}</div>)}
    <form onSubmit={send}><input dir="auto" value={text} onChange={e => setText(e.target.value)} placeholder={T("Message")} /><button>{T("Send")}</button></form></>;
}
