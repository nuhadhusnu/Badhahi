"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { cartItems } from "@/lib/cart";
import { useT } from "@/lib/i18n";
export default function CartLink() {
  const T = useT();
  const [n, setN] = useState(0);
  useEffect(() => { cartItems().then(r => setN(r.length)); }, []);
  return <Link href="/cart" className="cartlink" aria-label={T("Cart")}>
    <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4h2l2.5 11h10L20 7H6M9 20h.01M17 20h.01" /></svg>
    {n > 0 && <em className="badge">{n}</em>}
  </Link>;
}
