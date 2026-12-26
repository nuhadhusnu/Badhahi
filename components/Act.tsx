"use client";
import Link from "next/link";
// A small round icon button with its name underneath, used in the post's action row.
const paths = {
  buy: "M6 8h12l1 12H5zM9 8V6a3 3 0 016 0v2",
  reserve: "M7 4h10v16l-5-4-5 4z",
  cart: "M3 4h2l2.4 11h10.2L20 7H6M9 20h.01M17 20h.01",
  message: "M4 5h16v11H9l-5 4z",
  heart: "M12 20s-8-4.8-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 9c0 6.2-8 11-8 11z",
  share: "M18 8a3 3 0 100-6 3 3 0 000 6zM6 15a3 3 0 100-6 3 3 0 000 6zM18 22a3 3 0 100-6 3 3 0 000 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4",
  report: "M5 21V4h13l-3 4.5 3 4.5H5",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  hide: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM4 4l16 16",
  show: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z",
  delete: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  yes: "M5 12.5l4.5 4.5L19 7",
  no: "M6 6l12 12M18 6L6 18",
  delivered: "M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM17 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3z",
};
export default function Act({ icon, label, onClick, href, kind, ...rest }: { icon: keyof typeof paths; label: string; onClick?: () => void; href?: string; kind?: "main" | "danger" | "on"; disabled?: boolean; "aria-pressed"?: boolean; "aria-expanded"?: boolean; "aria-haspopup"?: "dialog" }) {
  const inner = <><i><svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[icon]} /></svg></i><span>{label}</span></>;
  const cls = kind ? `act ${kind}` : "act";
  return href ? <Link className={cls} href={href}>{inner}</Link> : <button type="button" className={cls} onClick={onClick} {...rest}>{inner}</button>;
}
