"use client";
import Mascot from "@/components/Mascot";
import Island from "@/components/Island";
import Logo from "@/components/Logo";
import InstallApp from "@/components/InstallApp";
import Notify from "@/components/Notify";
import BankAccount from "@/components/BankAccount";
import { turnOffPush } from "@/lib/push";
import Bar from "@/components/Bar";
import { useT, usePick } from "@/lib/i18n";
import Link from "next/link";
import { useEffect, useState } from "react";
import { sb, me, label } from "@/lib/sb";
import HomemadeApply from "@/components/HomemadeApply";
export default function Profile() {
  const T = useT();
  const pick = usePick();
  const [p, setP] = useState<any>();
  const [admin, setAdmin] = useState(false);
  const [pro, setPro] = useState(false);
  const [mine, setMine] = useState<any[]>([]);
  const [store, setStore] = useState<any>();
  const [request, setRequest] = useState("");
  const [score, setScore] = useState<any>();
  const [maker, setMaker] = useState(false);
  useEffect(() => { me().then(async id => { if (!id) return;
    sb.rpc("is_admin_member").then(r => setAdmin(!!r.data));
    sb.rpc("rating_of", { u: id }).then(r => setScore(r.data?.[0]));
    sb.from("homemade_sellers").select("status").eq("user_id", id).maybeSingle().then(r => setMaker(r.data?.status === "approved"));
    sb.rpc("is_pro").then(r => setPro(!!r.data));
    sb.from("pro_requests").select("status").eq("user_id", id).maybeSingle().then(r => setRequest(r.data?.status || ""));
    sb.from("stores").select("name, status, logo").eq("owner_id", id).maybeSingle().then(r => setStore(r.data));
    setP((await sb.from("profiles").select().eq("id", id).single()).data);
    setMine((await sb.from("listings").select().eq("owner_id", id).order("created_at", { ascending: false })).data || []); }); }, []);
  if (!p) return <p>{T("Loading…")}</p>;
  return <><Bar title="Profile" /><div className="me"><Mascot size={100} /><h1>{p.name}</h1>{pro && <span className="status">{T("Pro user")}</span>}{maker && <span className="status">🧺 {T("Homemade")}</span>}{score?.rated > 0 && <p><bdi dir="ltr">★ {score.stars} ({score.rated})</bdi>{score.trusted && <> · {T("Trusted neighbour")}</>}</p>}</div>
    <Link className="box storelink" href="/store">{store ? <Logo src={store.logo} name={store.name} size={48} /> : <i aria-hidden>🏬</i>}<span><b>{store ? <bdi>{store.name}</bdi> : T(pro || admin ? "Open a store" : "Upgrade to Pro")}</b>
      <small>{T(!store ? (pro || admin ? "Apply for a Pro store" : request === "pending" ? "Waiting for approval" : request === "rejected" ? "Your Pro application was not approved." : "Needed to open a store") : store.status === "approved" ? "My store" : store.status === "pending" ? "Waiting for approval" : "Your application was not approved.")}</small></span></Link>
    <HomemadeApply />
    <p>{T("Completed")}: {mine.filter(m => m.status === "done").length}</p>
    <Island value={p.island} onChange={v => { setP({ ...p, island: v }); sb.from("profiles").update({ island: v }).eq("id", p.id).then(); }} />
    <Notify />
    <div className="twobtns"><Link className="cta second" href="/alerts">🔔 {T("My alerts")}</Link><Link className="cta second" href="/notices">📢 {T("Community notices")}</Link></div>
    <Link className="cta second bloodbtn" href="/donors">🩸 {T("Blood donors")}</Link>
    <BankAccount />
    {admin && <Link href="/admin">Admin</Link>}
    <input dir="auto" maxLength={120} defaultValue={p.landmark || ""} placeholder={T("Default landmark")} onBlur={e => sb.from("profiles").update({ landmark: e.target.value }).eq("id", p.id).then()} />
    <h2>{T("My posts")}</h2>
    {mine.filter(m => !m.in_store).map(m => <Link className={`card ${m.status}`} key={m.id} href={`/listing/${m.id}`}><div><b>{pick(m.title, m.title_alt)}</b><small>{T(m.approved === false ? "Waiting for approval" : label(m.type, m.status))}</small></div></Link>)}
    <div className="twobtns"><Link className="cta second" href="/rules">{T("Community rules")}</Link><Link className="cta second" href="/privacy">{T("Privacy policy")}</Link></div>
    <InstallApp />
    <button onClick={async () => { await turnOffPush().catch(() => {}); await sb.auth.signOut(); location.assign("/"); }}>{T("Sign out")}</button></>;
}
