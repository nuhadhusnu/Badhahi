"use client";
import { useEffect, useState } from "react";
import { sb, me } from "@/lib/sb";
// The signed-in person's saved posts.
export function useFavourites() {
  const [ids, setIds] = useState<string[] | null>(null);
  useEffect(() => { sb.auth.getSession().then(async ({ data }) => {
    setIds(data.session ? (await sb.from("favourites").select("listing_id").order("created_at", { ascending: false })).data?.map(x => x.listing_id) || [] : []); }); }, []);
  async function toggle(id: string) {
    const uid = await me(); if (!uid) return;
    const had = !!ids?.includes(id);
    const { error } = had ? await sb.from("favourites").delete().eq("listing_id", id) : await sb.from("favourites").insert({ listing_id: id });
    if (!error || error.code === "23505") setIds(v => had ? (v || []).filter(x => x !== id) : [id, ...(v || [])]);
  }
  return { ids, toggle };
}
