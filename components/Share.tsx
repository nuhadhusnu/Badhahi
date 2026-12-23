"use client";
import { useState } from "react";
import { useT } from "@/lib/i18n";
export default function Share({ id, title }: { id: string; title?: string }) {
  const T = useT();
  const [msg, setMsg] = useState("");
  const link = () => `${location.origin}/listing/${id}`;
  const open = (url: string) => window.open(url, "_blank", "noopener");
  const text = () => encodeURIComponent(`${title ? title + " - " : ""}Badhahi ${link()}`);
  async function copy() {
    try { await navigator.clipboard.writeText(link()); setMsg(T("Link copied")); return true; }
    catch { setMsg(link()); return false; }
  }
  return <div className="share">
    <b>{T("Share")}</b>
    <div>
      <button type="button" onClick={() => open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link())}`)}>Facebook</button>
      {/* Instagram has no web link for sharing, so copy the link and open the app for pasting. */}
      <button type="button" onClick={async () => { const done = copy(); open("https://www.instagram.com/"); if (await done) setMsg(T("Link copied. Paste it in Instagram.")); }}>Instagram</button>
      <button type="button" onClick={() => open(`https://wa.me/?text=${text()}`)}>WhatsApp</button>
      <button type="button" onClick={() => { location.href = `viber://forward?text=${text()}`; }}>Viber</button>
      <button type="button" onClick={copy}>{T("Copy link")}</button>
    </div>
    <p role="status">{msg}</p>
  </div>;
}
