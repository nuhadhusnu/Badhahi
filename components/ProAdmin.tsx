"use client";
import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/sb";
// Pro applications and the ID copies kept on file, shown at the top of the Users tab.
export default function ProAdmin({ users, onDone }: { users: any[]; onDone: () => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const load = useCallback(() => sb.from("pro_requests").select().order("created_at").then(r => {
    if (r.error) setMsg(r.error.message); setRows(r.data || []); }), []);
  useEffect(() => { load(); }, [load]);
  async function review(x: any, name: string, ok: boolean) {
    let why: string | null = null;
    if (ok) { if (!confirm(`Make ${name} a Pro user? Their posts will skip approval.`)) return; }
    else { why = prompt(`Why is ${name} not approved? They will see this.`); if (why === null) return; }
    const { error } = await sb.rpc("review_pro", { who: x.user_id, ok, why: why?.slice(0, 300) });
    setMsg(error ? error.message : "Done"); load(); onDone();
  }
  async function open(path: string) {
    // Open the tab first, so the phone does not block it.
    const tab = window.open("", "_blank");
    const { data, error } = await sb.storage.from("docs").createSignedUrl(path, 300);
    if (error) { tab?.close(); return setMsg(error.message); }
    if (tab) tab.location.href = data.signedUrl; else location.href = data.signedUrl;
  }
  async function forget(x: any) {
    if (!confirm("Delete this ID card copy? This cannot be undone.")) return;
    const gone = await sb.storage.from("docs").remove([x.id_doc]);
    const { error } = gone.error ? gone : await sb.rpc("forget_pro_id", { who: x.user_id });
    setMsg(error ? error.message : "ID copy deleted"); load();
  }
  const nameOf = (x: any) => users.find(u => u.id === x.user_id)?.name || "this user";
  const waiting = rows.filter(x => x.status === "pending");
  const kept = rows.filter(x => x.status !== "pending" && x.id_doc);
  return <><p role="status">{msg}</p>{waiting.length > 0 && <h2>Pro applications ({waiting.length})</h2>}
    {waiting.map(x => { const u = users.find(u => u.id === x.user_id); const name = nameOf(x); return <div className="box" key={x.user_id}>
      <b dir="auto">{name}</b><small>{u?.contact} · {u?.island || "No island"} · Applied {new Date(x.created_at).toLocaleDateString()} · {u?.posts ?? 0} posts</small>
      <p dir="auto">{x.note}</p>
      <div className="acts">{x.id_doc && <button className="second" onClick={() => open(x.id_doc)}>View ID copy</button>}<button onClick={() => review(x, name, true)}>Approve</button><button className="danger" onClick={() => review(x, name, false)}>Reject</button></div>
    </div>; })}
    {kept.length > 0 && <details><summary>Pro ID copies on file ({kept.length})</summary>{kept.map(x => <div className="box" key={x.user_id}><b dir="auto">{nameOf(x)}</b>
      <div className="acts"><button className="second" onClick={() => open(x.id_doc)}>View ID copy</button><button className="danger" onClick={() => forget(x)}>Delete ID copy</button></div></div>)}</details>}</>;
}
