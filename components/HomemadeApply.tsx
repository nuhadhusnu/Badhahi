"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import { sb, me } from "@/lib/sb";
// Asking to sell in the Homemade section. An admin decides.
export default function HomemadeApply() {
  const T = useT();
  const [r, setR] = useState<any>();
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const load = () => me().then(async id => { if (id) setR((await sb.from("homemade_sellers").select().eq("user_id", id).maybeSingle()).data); });
  useEffect(() => { load(); }, []);
  if (r === undefined) return null;
  if (r?.status === "approved") return <Link className="cta second" href="/post?type=homemade">🧺 {T("Post a homemade item")}</Link>;
  if (r?.status === "pending") return <p className="notice">🧺 {T("Your Homemade request is waiting for an admin.")}</p>;
  if (!open) return <button type="button" className="cta second" onClick={() => setOpen(true)}>🧺 {T("Sell homemade items")}</button>;
  return <form className="box" onSubmit={async e => { e.preventDefault(); setMsg("");
    const { error } = await sb.rpc("apply_homemade", { about: new FormData(e.currentTarget).get("about") });
    if (error) setMsg(error.message); else load(); }}>
    {r && <p className="notice">{T("Your Homemade request was not approved.")} <bdi>{r.reason}</bdi></p>}
    <textarea name="about" dir="auto" required minLength={3} maxLength={500} defaultValue={r?.note || ""} placeholder={T("What do you make? e.g. short eats, crafts")} />
    <label className="agree"><input type="checkbox" required /><span>{T("I make these myself. I am responsible for their safety and quality.")}</span></label>
    <p><Link href="/rules">{T("Community rules")}</Link></p>
    <button>{T("Send request")}</button>
    <p>{T(msg)}</p>
  </form>;
}
