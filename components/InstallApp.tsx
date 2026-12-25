"use client";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
// Android hands over its install prompt once, often before any screen is ready, so keep it here.
let prompt: any = null;
if (typeof window !== "undefined") window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault(); prompt = e; window.dispatchEvent(new Event("can-install"));
});
// `banner` is the Home screen version, which can be closed for good.
export default function InstallApp({ banner }: { banner?: boolean }) {
  const T = useT();
  const [kind, setKind] = useState<"" | "android" | "ios">("");
  const [steps, setSteps] = useState(false);
  useEffect(() => {
    const check = () => {
      if (matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone) return setKind("");
      try { if (banner && localStorage.getItem("noinstall")) return; } catch {}
      // iPads call themselves Macs, but have a touch screen.
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
      setKind(ios ? "ios" : prompt || /Android/.test(navigator.userAgent) ? "android" : "");
    };
    const done = () => setKind("");
    check();
    addEventListener("can-install", check); addEventListener("appinstalled", done);
    return () => { removeEventListener("can-install", check); removeEventListener("appinstalled", done); };
  }, [banner]);
  if (!kind) return null;
  async function install() {
    if (!prompt) return setSteps(v => !v);
    const p = prompt; prompt = null;
    p.prompt();
    if ((await p.userChoice).outcome === "accepted") setKind("");
  }
  return <div className="box install">
    <div className="installrow"><img src="/app-192.png" alt="" /><span><b>{T("Install Badhahi")}</b><small>{T("Open it from your home screen")}</small></span>
      <button type="button" onClick={install}>{T("Install")}</button>
      {banner && <button type="button" className="close" aria-label={T("Close")} onClick={() => { try { localStorage.setItem("noinstall", "1"); } catch {} setKind(""); }}>×</button>}</div>
    {steps && <ol>{(kind === "ios"
      ? ["Open this page in Safari.", "Tap the Share button (a square with an arrow).", "Choose Add to Home Screen, then Add."]
      : ["Open this page in Chrome.", "Tap the ⋮ menu.", "Choose Install app or Add to Home screen."]).map(x => <li key={x}>{T(x)}</li>)}</ol>}
    {steps && kind === "ios" && <small>{T("On iPhone, notifications work only from the installed app.")}</small>}
  </div>;
}
