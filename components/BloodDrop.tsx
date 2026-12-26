"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { sb } from "@/lib/sb";
import { useT } from "@/lib/i18n";
// A floating drop on every page while someone needs blood. Tapping it opens the blood requests.
export default function BloodDrop() {
  const T = useT(), path = usePathname();
  const [count, setCount] = useState(0);
  useEffect(() => {
    const check = async () => {
      if (!(await sb.auth.getSession()).data.session) return setCount(0);
      const r = await sb.from("notice_feed").select("id").eq("kind", "blood").eq("approved", true);
      setCount(r.data?.length || 0);
    };
    check(); const i = setInterval(check, 60000); return () => clearInterval(i);
  }, [path]);
  if (!count || ["/login", "/welcome", "/notices"].includes(path)) return null;
  return <Link href="/notices?kind=blood" className="blooddrop" aria-label={T("Blood needed")}>
    <svg aria-hidden width="44" height="54" viewBox="0 0 44 54"><path d="M22 2C22 2 4 23 4 34a18 18 0 0036 0C40 23 22 2 22 2z" fill="#d32f2f" stroke="#fff" strokeWidth="2.5" /><path d="M11 34a11 11 0 007 10" fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth="3" strokeLinecap="round" /></svg>
    {count > 1 && <em>{count}</em>}
  </Link>;
}
