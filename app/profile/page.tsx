"use client";
import Mascot from "@/components/Mascot";
import Island from "@/components/Island";
import Notify from "@/components/Notify";
import BankAccount from "@/components/BankAccount";
import { turnOffPush } from "@/lib/push";
import Bar from "@/components/Bar";
import { useT } from "@/lib/i18n";
import Link from "next/link";
import { useEffect, useState } from "react";
import { sb, me, label } from "@/lib/sb";
export default function Profile() {
  const T = useT();
  const [p, setP] = useState<any>();
  const [admin, setAdmin] = useState(false);
  const [pro, setPro] = useState(false);
  const [mine, setMine] = useState<any[]>([]);
  useEffect(() => { me().then(async id => { if (!id) return;
    sb.rpc("is_admin").then(r => setAdmin(!!r.data));
    sb.rpc("is_pro").then(r => setPro(!!r.data));
    setP((await sb.from("profiles").select().eq("id", id).single()).data);
    setMine((await sb.from("listings").select().eq("owner_id", id).order("created_at", { ascending: false })).data || []); }); }, []);
  if (!p) return <p>{T("Loading…")}</p>;
  return <><Bar title="Profile" /><div className="me"><Mascot size={100} /><h1>{p.name}</h1>{pro && <span className="status">{T("Pro user")}</span>}</div>
    <p>{T("Completed")}: {mine.filter(m => m.status === "done").length}</p>
    <Island value={p.island} onChange={v => { setP({ ...p, island: v }); sb.from("profiles").update({ island: v }).eq("id", p.id).then(); }} />
    <Notify />
    <BankAccount />
    {admin && <Link href="/admin">Admin</Link>}
    <input dir="auto" maxLength={120} defaultValue={p.landmark || ""} placeholder={T("Default landmark")} onBlur={e => sb.from("profiles").update({ landmark: e.target.value }).eq("id", p.id).then()} />
    {mine.map(m => <Link className={`card ${m.status}`} key={m.id} href={`/listing/${m.id}`}><div><b>{m.title}</b><small>{T(m.approved === false ? "Waiting for approval" : label(m.type, m.status))}</small></div></Link>)}
    <button onClick={async () => { await turnOffPush().catch(() => {}); await sb.auth.signOut(); location.assign("/"); }}>{T("Sign out")}</button></>;
}
