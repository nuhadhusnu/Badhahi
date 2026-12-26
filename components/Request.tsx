"use client";
import Act from "@/components/Act";
import { useState } from "react";
import { sb } from "@/lib/sb";
import { useT } from "@/lib/i18n";
// The state of a Reserve / Buy request, with the actions each side has.
export default function Request({ t, done, contact }: { t: any; done: () => void; contact?: boolean }) {
  const T = useT();
  const [err, setErr] = useState("");
  if (!t.request) return null;
  const act = async (a: string) => { const { error } = await sb.rpc("answer", { t: t.id, act: a }); if (error) setErr(error.message); else done(); };
  const step = async (rpc: string) => { const { error } = await sb.rpc(rpc, { t: t.id }); if (error) setErr(error.message); else if (contact && rpc === "complete_order") location.assign(`/messages/${t.id}`); else done(); };
  const sold = t.type === "sell" && t.request === "accepted";
  const text = t.request === "pending" ? (t.i_own ? (t.type === "sell" ? "Wants to buy this" : "Wants to reserve this") : "Waiting for the owner to answer")
    : { accepted: "Request accepted", declined: "Request declined", cancelled: "Request cancelled", completed: "Order completed" }[t.request as "accepted"];
  // On the post page the actions are small icons; in the chat they stay as full buttons.
  const btn = (icon: "yes" | "no" | "delivered", full: string, go: () => void, kind: "main" | "danger", short = full) => contact
    ? <Act icon={icon} label={T(short)} kind={kind} onClick={go} />
    : <button className={kind === "danger" ? "danger" : undefined} onClick={go}>{T(full)}</button>;
  return <div className={contact ? "box request slim" : "box request"}>
    <b>{t.i_own && <>{T(t.other)}: </>}{T(sold && t.delivered ? (t.i_own ? "Delivered. Waiting for the buyer to confirm." : "The seller has delivered this. Did you receive it?") : text)}{t.type === "sell" && ` (× ${t.qty ?? 1})`}</b>
    {t.request === "pending" && <small>{T("Cancelled automatically if not answered in 24 hours.")}</small>}
    <div className={contact ? "actionbar" : "acts"}>
      {t.i_own && t.request === "pending" && <>{btn("yes", "Accept", () => act("accept"), "main")}{btn("no", "Decline", () => act("decline"), "danger")}</>}
      {sold && t.i_own && !t.delivered && btn("delivered", "Delivered", () => step("mark_delivered"), "main")}
      {sold && !t.i_own && t.delivered && btn("yes", "Received", () => confirm(T("Have you received the item? This ends the order.")) && step("complete_order"), "main")}
      {!t.i_own && !(sold && (t.delivered || t.paid)) && (t.type === "sell" || t.status === "reserved") && ["pending","accepted"].includes(t.request) && btn("no", "Cancel request", () => act("cancel"), "danger", "Cancel")}
      {t.i_own && t.type === "sell" && t.request === "accepted" && !t.paid && btn("no", "Cancel order", () => confirm(T("Cancel this order? The pieces go back on sale.")) && act("cancel"), "danger", "Cancel")}
      {contact && <Act icon="message" label={T("Contact")} href={`/messages/${t.id}`} />}
    </div>
    {err && <p>{T(err)}</p>}
  </div>;
}
