"use client";
import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/sb";

export default function DonorAdmin() {
  const [queue, setQueue] = useState<any[]>([]);
  const [donors, setDonors] = useState<any[]>([]);
  const [board, setBoard] = useState<any[]>([]);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const [q, d, b] = await Promise.all([sb.from("donation_queue").select(), sb.from("donors").select().order("name").limit(1000),
      sb.from("donor_board").select().order("place").limit(10)]);
    setQueue(q.data || []); setDonors(d.data || []); setBoard(b.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  const run = async (change: PromiseLike<{ error: any }>) => { const { error } = await change; setErr(error?.message || ""); load(); };
  return <>
    <h2>Donations to confirm ({queue.length})</h2>
    {!queue.length && <p>None waiting.</p>}
    {queue.map(x => <div className="box" key={x.id}><b>{x.name} · {x.blood}</b><small>{[x.island, x.phone, `donated ${x.donated_on}`].filter(Boolean).join(" · ")}</small>
      <div className="acts"><button onClick={() => run(sb.rpc("confirm_donation", { donation: x.id, ok: true }))}>Confirm (+10)</button>
        <button className="danger" onClick={() => run(sb.rpc("confirm_donation", { donation: x.id, ok: false }))}>Reject</button></div></div>)}
    <h2>Top this year</h2>
    {board.map((b, i) => <div className="box" key={i}><b>{i + 1}. {b.name}</b><small>{b.points} points · {b.island}</small></div>)}
    <h2>Donors ({donors.length})</h2>
    {donors.map(d => <div className="box" key={d.user_id}><b>{d.name} · {d.blood}</b><small>{[d.island, d.phone].filter(Boolean).join(" · ")}</small>
      <div className="acts"><button className="danger" onClick={() => { if (confirm(`Remove ${d.name} from the donor list?`)) run(sb.from("donors").delete().eq("user_id", d.user_id)); }}>Remove</button></div></div>)}
    <p>{err}</p>
  </>;
}
