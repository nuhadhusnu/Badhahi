"use client";
import { useEffect, useState } from "react";
import { sb } from "@/lib/sb";
export function useSettings() {
  const [s, setS] = useState<any>(null);
  useEffect(() => { sb.from("app_settings").select().maybeSingle().then(r => setS(r.data || {})); }, []);
  return s || {};
}
// Several banner photos are stored one per line in home_banner_image_url.
export const lines = (v?: string | null) => [...new Set((v || "").split("\n").map(x => x.trim()).filter(Boolean))];
export const safeLink = (u?: string) => (u && /^(\/(?!\/)|https:\/\/)/.test(u) ? u : "");
export function Logo(props: React.ImgHTMLAttributes<HTMLImageElement>) {
  const { logo_url } = useSettings();
  return <img alt="ބަދަހި" {...props} src={logo_url || "/logo.png"} onError={e => { if (!e.currentTarget.src.endsWith("/logo.png")) e.currentTarget.src = "/logo.png"; }} />;
}
