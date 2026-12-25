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
  const text = t.request === "pending" ? (t.i_own ? (t.type === "sell" ? "Wants to buy this" : "Wants to reserve this") : "Waiting for the owner to answer")
    : { accepted: "Request accepted", declined: "Request declined", cancelled: "Request cancelled", completed: "Order completed" }[t.request as "accepted"];
  return <div className="box request">
    <b>{t.i_own && <>{T(t.other)}: </>}{T(text)}{t.type === "sell" && ` (× ${t.qty ?? 1})`}</b>
    <div className="acts">
      {t.i_own && t.request === "pending" && <><button onClick={() => act("accept")}>{T("Accept")}</button><button className="danger" onClick={() => act("decline")}>{T("Decline")}</button></>}
      {!t.i_own && (t.type === "sell" || t.status === "reserved") && ["pending","accepted"].includes(t.request) && <button className="danger" onClick={() => act("cancel")}>{T("Cancel request")}</button>}
      {t.i_own && t.type === "sell" && t.request === "accepted" && <button className="danger" onClick={() => confirm(T("Cancel this order? The pieces go back on sale.")) && act("cancel")}>{T("Cancel order")}</button>}
      {contact && <Link className="cta" href={`/messages/${t.id}`}>{T("Contact")}</Link>}
    </div>
    {err && <p>{T(err)}</p>}
  </div>;
}
