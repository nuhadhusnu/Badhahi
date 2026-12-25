"use client";
import { useT } from "@/lib/i18n";
export const HeartIcon = () => <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20s-8-4.8-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 9c0 6.2-8 11-8 11z" /></svg>;
export default function Heart({ on, toggle }: { on: boolean; toggle: () => void }) {
  const T = useT();
  return <button type="button" className={on ? "heart on" : "heart"} aria-pressed={on} aria-label={T("Save")} onClick={toggle}><HeartIcon /></button>;
}
