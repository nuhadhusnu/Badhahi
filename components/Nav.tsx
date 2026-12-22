"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n";
const items = [["/","Home","M4 11l8-7 8 7v9H4z"],["/requests","Requests","M5 6h14M5 12h14M5 18h9"],["/post","Post","M12 5v14M5 12h14"],["/messages","Messages","M4 5h16v11H9l-5 4z"],["/profile","Profile","M12 12a4 4 0 100-8 4 4 0 000 8zM5 20c1-6 13-6 14 0"]];
export default function Nav() {
  const T = useT(); const path = usePathname();
  if (path === "/welcome" || path === "/login") return null;
  return <nav dir="ltr">{items.map(([href, name, d]) => <Link key={href} href={href} className={href === "/post" ? "plus" : ""} aria-current={path === href ? "page" : undefined}>
    <i><svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg></i><span>{T(name)}</span></Link>)}</nav>;
}
