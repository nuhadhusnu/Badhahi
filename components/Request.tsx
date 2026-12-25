"use client";
import Link from "next/link";
import { useState } from "react";
import { sb } from "@/lib/sb";
import { useT } from "@/lib/i18n";
// The state of a Reserve / Buy request, with the actions each side has.
export default function Request({ t, done, contact }: { t: any; done: () => void; contact?: boolean }) {
  const T = useT();
  const [err, setErr] = useState("");
  if (!t.request) return null;
  const act = async (a: string) => { const { error } = await sb.rpc("answer", { t: t.id, act: a }); if (error) setErr(error.message); else done(); };
  const step = async (rpc: string) => { const { error } = await sb.rpc(rpc, { t: t.id }); if (error) setErr(error.message); else done(); };
  const sold = t.type === "sell" && t.request === "accepted";
  const text = t.request === "pending" ? (t.i_own ? (t.type === "sell" ? "Wants to buy this" : "Wants to reserve this") : "Waiting for the owner to answer")
    : { accepted: "Request accepted", declined: "Request declined", cancelled: "Request cancelled", completed: "Order completed" }[t.request as "accepted"];
  return <div className="box request">
    <b>{t.i_own && <>{T(t.other)}: </>}{T(sold && t.delivered ? (t.i_own ? "Delivered. Waiting for the buyer to confirm." : "The seller has delivered this. Did you receive it?") : text)}{t.type === "sell" && ` (× ${t.qty ?? 1})`}</b>
    <div className="acts">
      {t.i_own && t.request === "pending" && <><button onClick={() => act("accept")}>{T("Accept")}</button><button className="danger" onClick={() => act("decline")}>{T("Decline")}</button></>}
      {sold && t.i_own && !t.delivered && <button onClick={() => step("mark_delivered")}>{T("Delivered")}</button>}
      {sold && !t.i_own && t.delivered && <button onClick={() => confirm(T("Have you received the item? This ends the order.")) && step("complete_order")}>{T("Received")}</button>}
      {!t.i_own && !(sold && (t.delivered || t.paid)) && (t.type === "sell" || t.status === "reserved") && ["pending","accepted"].includes(t.request) && <button className="danger" onClick={() => act("cancel")}>{T("Cancel request")}</button>}
      {t.i_own && t.type === "sell" && t.request === "accepted" && !t.paid && <button className="danger" onClick={() => confirm(T("Cancel this order? The pieces go back on sale.")) && act("cancel")}>{T("Cancel order")}</button>}
      {contact && <Link className="cta" href={`/messages/${t.id}`}>{T("Contact")}</Link>}
    </div>
    {err && <p>{T(err)}</p>}
  </div>;
}
