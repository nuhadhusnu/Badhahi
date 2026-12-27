"use client";
import { sb } from "@/lib/sb";
// Homemade requests, shown in the Users tab.
export default function HomemadeAdmin({ rows, users, run }: { rows: any[]; users: any[]; run: (q: PromiseLike<{ error: any }>) => void }) {
  const waiting = rows.filter(x => x.status === "pending");
  if (!waiting.length) return null;
  return <><h2>Homemade requests ({waiting.length})</h2>{waiting.map(x => { const u = users.find(u => u.id === x.user_id); return <div className="box" key={x.user_id}>
    <b dir="auto">{u?.name || "User"}</b><small>{u?.contact} · {u?.island || "No island"}</small>
    <p dir="auto">{x.note}</p>
    <div className="acts"><button onClick={() => run(sb.from("homemade_sellers").update({ status: "approved", reason: null }).eq("user_id", x.user_id))}>Approve</button>
      <button className="danger" onClick={() => { const why = prompt("Why is this not approved? They will see this."); if (why !== null) run(sb.from("homemade_sellers").update({ status: "rejected", reason: why.slice(0, 300) }).eq("user_id", x.user_id)); }}>Reject</button></div>
  </div>; })}</>;
}
