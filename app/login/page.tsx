"use client";
import { Logo } from "@/lib/settings";
import { useEffect, useState } from "react";
import { sb } from "@/lib/sb";
import { useT, useLang, LangButton } from "@/lib/i18n";
import Island from "@/components/Island";
import Link from "next/link";
// Email links stay off until a proper mail sender is set up in Supabase.
const EMAIL_LOGIN = false;
export default function Login() {
  const T = useT(), lang = useLang();
  const [uid, setUid] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [island, setIsland] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  useEffect(() => {
    const err = new URLSearchParams(location.hash.slice(1)).get("error_description");
    if (err) setMsg(err);
    const { data } = sb.auth.onAuthStateChange((_e, session) => {
      // Run outside the auth callback so the profile query cannot deadlock it.
      if (session) setTimeout(async () => {
        const p = await sb.from("profiles").select("id").eq("id", session.user.id).maybeSingle();
        if (p.error) setMsg(p.error.message);
        else if (p.data) location.assign("/");
        else setUid(session.user.id);
      });
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const back = () => `${location.origin}/login`;
  async function sendLink(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg("");
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: back() } });
    setMsg(error ? error.message : T("Check your email for the login link")); setBusy(false);
  }
  async function google() {
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: back() } });
    if (error) setMsg(error.message);
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await sb.from("profiles").insert({ id: uid, name: name.trim(), island });
    if (error) setMsg(error.message); else location.assign("/");
  }
  return <>
    <div className="head"><div /><LangButton /></div>
    <Logo style={{ width: "70%", display: "block", margin: "auto" }} />
    {uid ? <form onSubmit={save}>
      <label>{T("Display name")}<input dir="auto" required maxLength={50} value={name} onChange={e => setName(e.target.value)} /></label>
      <Island value={island} onChange={setIsland} />
      <label className="agree"><input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} />
        <span>{T("I agree to the")} <Link href="/rules">{T("Community rules")}</Link> {T("and")} <Link href="/privacy">{T("Privacy policy")}</Link>{lang === "dv" ? "އަށް އަހަރެން އެއްބަސްވަމެވެ." : ""}</span></label>
      <button disabled={!island || !agreed}>{T("Start sharing")}</button>
    </form> : <>
      <button onClick={google}>{T("Continue with Google")}</button>
      {EMAIL_LOGIN && <form onSubmit={sendLink}>
        <label>{T("Email address")}<input type="email" required dir="ltr" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <button disabled={busy}>{T("Send login link")}</button>
      </form>}
    </>}
    <p role="status">{msg}</p>
  </>;
}
