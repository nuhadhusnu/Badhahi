"use client";
import { useEffect, useState } from "react";
import { canPush, pushOn, turnOnPush } from "@/lib/push";
import { useT } from "@/lib/i18n";
export default function Notify() {
  const T = useT();
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => { if (canPush()) pushOn().then(on => setShow(!on)); }, []);
  if (!show) return null;
  return <><button className="quiet" onClick={async () => {
    const ok = await turnOnPush().catch(() => false);
    if (ok) setShow(false); else setMsg("Notifications are blocked. Allow them in your phone settings.");
  }}>🔔 {T("Turn on notifications")}</button>{msg && <p>{T(msg)}</p>}</>;
}
