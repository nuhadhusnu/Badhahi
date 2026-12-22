"use client";
import { useT, LangButton } from "@/lib/i18n";
export default function Bar({ title }: { title: string }) {
  const T = useT();
  return <div className="head"><button className="back" aria-label="Back" onClick={() => history.back()}>‹</button><div><b>{T(title)}</b></div><LangButton /></div>;
}
