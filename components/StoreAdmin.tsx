"use client";
import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/sb";
import Logo from "@/components/Logo";
// Store applications and open stores, for admins.
export default function StoreAdmin({ onCount }: { onCount: (n: number) => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const load = useCallback(() => sb.from("stores").select().order("created_at").then(r => {
    if (r.error) return setMsg(r.error.message);
    setRows(r.data || []); onCount((r.data || []).filter(x => x.status === "pending").length); }), [onCount]);
  useEffect(() => { load(); }, [load]);
  async function open(path: string) {
    // Open the tab first, so the phone does not block it.
    const tab = window.open("", "_blank");
    const { data, error } = await sb.storage.from("docs").createSignedUrl(path, 300);
    if (error) { tab?.close(); return setMsg(error.message); }
    if (tab) tab.location.href = data.signedUrl; else location.href = data.signedUrl;
  }
  async function review(s: any, ok: boolean) {
    let why: string | null = null;
    if (ok) { if (!confirm(`Approve the store "${s.name}"?${s.homemade ? " This also lets them sell Homemade." : ""}`)) return; }
    else { why = prompt(`Why is "${s.name}" ${s.status === "approved" ? "being closed" : "not approved"}? The seller will see this.`); if (why === null) return; }
    const { error } = await sb.rpc("review_store", { store: s.id, ok, why: why?.slice(0, 300) });
    setMsg(error ? error.message : "Done"); load();
  }
  async function forget(s: any) {
    if (!confirm("Delete the ID card copy? This cannot be undone.")) return;
    const gone = await sb.storage.from("docs").remove([s.id_doc]);
    const { error } = gone.error ? gone : await sb.rpc("forget_id", { store: s.id });
    setMsg(error ? error.message : "ID copy deleted"); load();
  }
  return <><p role="status">{msg}</p>{!rows.length && <p>No store applications.</p>}
    {[...rows].sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending")).map(s => <div className="box" key={s.id}>
      <Logo src={s.logo} name={s.name} size={48} /><b dir="auto">{s.name}</b><small>{s.status === "pending" ? "Waiting" : s.status === "approved" ? "Open" : "Not approved"} · Applied {new Date(s.created_at).toLocaleDateString()}</small>
      {s.homemade && <small>🧺 Also wants to sell Homemade</small>}{s.about && <p dir="auto">{s.about}</p>}{s.reason && <small>Reason: {s.reason}</small>}
      <div className="acts">
        {s.id_doc && <button className="second" onClick={() => open(s.id_doc)}>View ID copy</button>}
        {s.reg_doc && <button className="second" onClick={() => open(s.reg_doc)}>View registration</button>}
        {s.status === "pending" && <><button onClick={() => review(s, true)}>Approve</button><button className="danger" onClick={() => review(s, false)}>Reject</button></>}
        {s.status === "approved" && <button className="danger" onClick={() => review(s, false)}>Close store</button>}
        {s.status !== "pending" && s.id_doc && <button className="second" onClick={() => forget(s)}>Delete ID copy</button>}
      </div>
    </div>)}</>;
}
