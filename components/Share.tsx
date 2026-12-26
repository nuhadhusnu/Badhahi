"use client";
import { useState } from "react";
import { siFacebook, siInstagram, siViber, siWhatsapp } from "simple-icons";
import Act from "@/components/Act";
import { useT } from "@/lib/i18n";
export default function Share({ id, small }: { id: string; small?: boolean }) {
  const T = useT();
  const [msg, setMsg] = useState("");
  const [show, setShow] = useState(false);
  const link = () => `${location.origin}/listing/${id}`;
  const open = (url: string) => window.open(url, "_blank", "noopener");
  // Only the link: the preview card already shows the post title and photo.
  const text = () => encodeURIComponent(link());
  async function copy() {
    try { await navigator.clipboard.writeText(link()); setMsg(T("Link copied")); return true; }
    catch { setMsg(link()); return false; }
  }
  const svg = (d: string) => <svg aria-hidden width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d={d} /></svg>;
  const line = (d: string, size = 22) => <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
  const apps = [
    ["Facebook", siFacebook, () => open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link())}`)],
    // Instagram has no web link for sharing, so copy the link and open the app for pasting.
    ["Instagram", siInstagram, async () => { const done = copy(); open("https://www.instagram.com/"); if (await done) setMsg(T("Link copied. Paste it in Instagram.")); }],
    ["WhatsApp", siWhatsapp, () => open(`https://wa.me/?text=${text()}`)],
    ["Viber", siViber, () => { location.href = `viber://forward?text=${text()}`; }],
  ] as const;
  return <div className="share">
    {small ? <Act icon="share" label={T("Share")} aria-haspopup="dialog" onClick={() => { setMsg(""); setShow(true); }} />
      : <button type="button" className="share-open" aria-haspopup="dialog" onClick={() => { setMsg(""); setShow(true); }}>
        {line("M18 8a3 3 0 100-6 3 3 0 000 6zM6 15a3 3 0 100-6 3 3 0 000 6zM18 22a3 3 0 100-6 3 3 0 000 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4")}<span>{T("Share")}</span>
      </button>}
    {show && <div className="picker" role="dialog" aria-modal="true" aria-label={T("Share")} onClick={e => e.target === e.currentTarget && setShow(false)} onKeyDown={e => e.key === "Escape" && setShow(false)}>
      <div className="sharesheet">
        <header><b>{T("Share")}</b><button type="button" autoFocus aria-label={T("Cancel")} onClick={() => setShow(false)}>✕</button></header>
        <div className="apps">
          {apps.map(([name, icon, go]) => <button type="button" key={name} aria-label={name} title={name} style={{ background: name === "Instagram" ? "linear-gradient(45deg,#f9ce34,#ee2a7b,#6228d7)" : `#${icon.hex}` }} onClick={go}>{svg(icon.path)}</button>)}
          <button type="button" className="copy" aria-label={T("Copy link")} title={T("Copy link")} onClick={copy}>{line("M10 14a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1M14 10a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1", 28)}</button>
        </div>
        <p role="status">{msg}</p>
      </div>
    </div>}
  </div>;
}
