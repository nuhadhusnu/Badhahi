"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { sb } from "@/lib/sb";
import { useT } from "@/lib/i18n";
// A floating drop while someone needs blood. Tapping it pops it and opens the requests; it returns only for a new one.
const seen = (): string[] => { try { return JSON.parse(localStorage.getItem("bloodseen") || "[]"); } catch { return []; } };
export default function BloodDrop() {
  const T = useT(), path = usePathname();
  const router = useRouter();
  const [ids, setIds] = useState<string[]>([]);   // requests not yet opened from the drop
  const [popping, setPopping] = useState(false);
  useEffect(() => {
    const check = async () => {
      if (!(await sb.auth.getSession()).data.session) return setIds([]);
      const r = await sb.from("notice_feed").select("id").eq("kind", "blood").eq("approved", true);
      const old = seen();
      setIds((r.data || []).map(n => n.id).filter(id => !old.includes(id)));
    };
    check(); const i = setInterval(check, 60000); return () => clearInterval(i);
  }, [path]);
  function pop(e: React.MouseEvent) {
    e.preventDefault(); if (popping) return;
    setPopping(true);
    setTimeout(() => {
      try { localStorage.setItem("bloodseen", JSON.stringify([...seen(), ...ids].slice(-100))); } catch {}
      setIds([]); setPopping(false); router.push("/notices?kind=blood");
    }, 450);
  }
  if (!ids.length || ["/login", "/welcome", "/notices"].includes(path)) return null;
  return <Link href="/notices?kind=blood" className={popping ? "blooddrop pop" : "blooddrop"} onClick={pop} aria-label={T("Blood needed")}>
    <svg aria-hidden width="44" height="54" viewBox="0 0 44 54"><path d="M22 2C22 2 4 23 4 34a18 18 0 0036 0C40 23 22 2 22 2z" fill="#d32f2f" stroke="#fff" strokeWidth="2.5" /><path d="M11 34a11 11 0 007 10" fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth="3" strokeLinecap="round" /></svg>
    {ids.length > 1 && <em>{ids.length}</em>}
    {popping && [0, 1, 2, 3, 4, 5, 6, 7].map(n => <i key={n} style={{ "--a": `${n * 45}deg` } as React.CSSProperties} />)}
  </Link>;
}
