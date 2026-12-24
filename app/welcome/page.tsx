"use client";
import { Logo } from "@/lib/settings";
import Link from "next/link";
import Mascot from "@/components/Mascot";
import { useT, LangButton } from "@/lib/i18n";
export default function Welcome() {
  const T = useT();
  const seen = () => { try { localStorage.setItem("seen", "1"); } catch {} };
  return <div className="welcome"><LangButton /><Logo />
    <p>{T("A kinder community in Maldives")}</p><Mascot size={170} />
    <Link className="cta" href="/login" onClick={seen}>{T("Get started")} →</Link>
    <Link href="/" onClick={seen}>{T("Browse first")}</Link></div>;
}
