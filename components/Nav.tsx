"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { sb } from "@/lib/sb";
import { useT } from "@/lib/i18n";
import { canPush, turnOnPush } from "@/lib/push";
const items = [["/","Home","M4 11l8-7 8 7v9H4z"],["/requests","Requests","M5 6h14M5 12h14M5 18h9"],["/post","Post","M12 5v14M5 12h14"],["/messages","Messages","M4 5h16v11H9l-5 4z"],["/profile","Profile","M12 12a4 4 0 100-8 4 4 0 000 8zM5 20c1-6 13-6 14 0"]];
export default function Nav() {
  const T = useT(); const path = usePathname();
  const [waiting, setWaiting] = useState(0);
  // Requests waiting for your answer, shown on the Messages tab.
  useEffect(() => {
    const check = async () => {
      if (!(await sb.auth.getSession()).data.session) return setWaiting(0);
      const { count } = await sb.from("inbox").select("id", { count: "exact", head: true }).eq("i_own", true).eq("request", "pending");
      setWaiting(count || 0);
    };
    check(); const i = setInterval(check, 30000); return () => clearInterval(i);
  }, [path]);
  // Once notifications are allowed on this phone, register whichever account signs in.
  useEffect(() => {
    const { data } = sb.auth.onAuthStateChange((_, session) => {
      // Run after the sign-in handler has finished, or the database call would wait on it.
      if (session && canPush() && Notification.permission === "granted") setTimeout(() => turnOnPush().catch(() => {}), 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (path === "/welcome" || path === "/login") return null;
  return <nav>{items.map(([href, name, d]) => <Link key={href} href={href} className={href === "/post" ? "plus" : ""} aria-current={path === href ? "page" : undefined}>
    <i><svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>{href === "/messages" && waiting > 0 && <em className="badge">{waiting}</em>}</i><span>{T(name)}</span></Link>)}</nav>;
}
