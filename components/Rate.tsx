"use client";
import { useEffect, useState } from "react";
import { sb } from "@/lib/sb";
import { useT } from "@/lib/i18n";
// Shown to the receiver once an order is complete.
export default function Rate({ t }: { t: { id: string; request: string | null; status: string; i_own: boolean } }) {
  const T = useT();
  const [state, setState] = useState<"ask" | "thanks">();
  const [err, setErr] = useState("");
  useEffect(() => { if (!t.i_own) sb.rpc("can_rate", { t: t.id }).then(r => { if (r.data === true) setState("ask"); }); }, [t.id, t.request, t.status, t.i_own]);
  if (!state) return null;
  if (state === "thanks") return <p className="notice">{T("Thank you for rating.")}</p>;
  return <div className="box"><b>{T("How was it? Rate this neighbour")}</b>
    <div className="stars" dir="ltr">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} aria-label={`${n} / 5`} onClick={async () => {
      const { error } = await sb.rpc("rate", { t: t.id, n }); if (error) setErr(error.message); else setState("thanks"); }}>★</button>)}</div>
    {err && <p>{T(err)}</p>}</div>;
}
