"use client";
import { useEffect, useState } from "react";
import { sb } from "@/lib/sb";

// The second step for admins: set up an authenticator app, or type its code.
export default function TwoStep({ setup, onDone }: { setup: boolean; onDone: () => void }) {
  const [factor, setFactor] = useState<{ id: string; qr?: string; secret?: string; uri?: string }>();
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let stale = false;
    (async () => {
      const list = await sb.auth.mfa.listFactors();
      if (stale) return;
      if (list.error) return setMsg(list.error.message);
      if (!setup) return setFactor({ id: list.data.totp[0]?.id });
    })();
    return () => { stale = true; };
  }, [setup]);
  async function start() {
    setBusy(true); setMsg("");
    // Clear half-finished attempts, so they do not pile up.
    const list = await sb.auth.mfa.listFactors();
    for (const f of list.data?.all || []) if (f.status === "unverified") await sb.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await sb.auth.mfa.enroll({ factorType: "totp", issuer: "Badhahi", friendlyName: `Badhahi ${Date.now()}` });
    if (error) setMsg(error.message); else setFactor({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret, uri: data.totp.uri });
    setBusy(false);
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!factor) return;
    setBusy(true); setMsg("");
    // With more than one authenticator, accept a code from any of them.
    const ids = setup ? [factor.id] : (await sb.auth.mfa.listFactors()).data?.totp.map(f => f.id) || [factor.id];
    let error;
    for (const factorId of ids) { ({ error } = await sb.auth.mfa.challengeAndVerify({ factorId, code: code.trim() })); if (!error) break; }
    setBusy(false);
    if (error) return setMsg(error.message);
    setCode(""); onDone();
  }
  return <div className="box twostep">
    <h2>{setup ? "Set up two-step verification" : "Enter your code"}</h2>
    {setup && !factor && <>
      <p>Admin needs a 6-digit code from an authenticator app, such as Google Authenticator. Install one first.</p>
      <button type="button" disabled={busy} onClick={start}>Start</button></>}
    {setup && factor?.secret && <>
      <p>1. Add Badhahi to your authenticator app.</p>
      <a className="cta" href={factor.uri}>Open in authenticator app</a>
      <p>Or copy this key and choose “Enter a setup key” in the app:</p>
      <code dir="ltr">{factor.secret}</code>
      <button type="button" onClick={() => navigator.clipboard.writeText(factor.secret!).then(() => setMsg("Key copied"), () => {})}>Copy key</button>
      <details><summary>On another screen? Scan the QR code</summary><img src={factor.qr} alt="QR code for your authenticator app" /></details>
      <p>2. Type the code the app shows.</p></>}
    {!setup && <p>Open your authenticator app and type the Badhahi code.</p>}
    {factor && <form onSubmit={verify}>
      <input inputMode="numeric" autoComplete="one-time-code" dir="ltr" required pattern="\s*\d{6}\s*" maxLength={8} placeholder="123456" aria-label="6-digit code" value={code} onChange={e => setCode(e.target.value)} />
      <button disabled={busy}>Verify</button></form>}
    <p role="status">{msg}</p>
  </div>;
}
