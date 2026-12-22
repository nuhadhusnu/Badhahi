"use client";
import { useEffect, useState } from "react";
import { sb, me } from "@/lib/sb";
export default function Admin() {
  const [stats, setStats] = useState<any>();
  const [rows, setRows] = useState<any[]>([]);
  const [island, setIsland] = useState("");
  const [msg, setMsg] = useState("");
  async function load() {
    setStats((await sb.rpc("admin_stats")).data);
    setRows((await sb.rpc("admin_reports")).data || []);
  }
  useEffect(() => { me().then(load); }, []);
  async function act(l: string, a: string) {
    if (a !== "keep" && !confirm(a === "block" ? "Block this user and remove the post?" : "Remove this post?")) return;
    const { error } = await sb.rpc("admin_act", { l, act: a });
    setMsg(error?.message || "Done"); load();
  }
  if (!stats) return <p>Admins only.</p>;
  return <><h1>Admin</h1><p>{Object.entries(stats).map(([k, v]) => `${k}: ${v}`).join(", ")}</p>
    <h1>Reported posts</h1>{!rows.length && <p>No reports.</p>}
    {rows.map(r => <div key={r.id} className="card">{r.photo && <img className="thumb" src={r.photo} alt="" />}<div><b>{r.title}</b><small>{r.note}</small><small>{r.total} reports: {r.reasons}</small>
      <button onClick={() => act(r.id, "keep")}>Keep</button><button onClick={() => act(r.id, "remove")}>Remove</button><button onClick={() => act(r.id, "block")}>Block user</button></div></div>)}
    <input value={island} onChange={e => setIsland(e.target.value)} placeholder="New island name" />
    <button disabled={!island.trim()} onClick={async () => { const { error } = await sb.from("islands").insert({ name: island.trim() }); setMsg(error?.message || "Island added"); setIsland(""); }}>Add island</button>
    <p>{msg}</p></>;
}
