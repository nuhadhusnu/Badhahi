import { createClient } from "@supabase/supabase-js";
export const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || "http://localhost:54321", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "missing");
export const CATS = ["Home","Baby & Kids","Electronics","Clothes","Plants/Produce","Other"];
export const label = (type: string, s: string) =>
  type === "ask" ? { open: "Needed", reserved: "Arranged", done: "Fulfilled" }[s]
  : { open: "Available", reserved: "Unavailable", done: { give: "Given", swap: "Swapped", sell: "Sold" }[type] }[s];
export async function me() {
  const { data } = await sb.auth.getUser();
  if (!data.user) { location.href = "/login"; return; }
  const p = await sb.from("profiles").select("id").eq("id", data.user.id).maybeSingle();
  if (!p.data && !p.error) { location.href = "/login"; return; }
  return data.user.id;
}
// Redrawing on a canvas strips GPS and camera metadata, which protects anonymous givers.
export async function upload(file: File) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1400 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = img.width * k; c.height = img.height * k;
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob>(r => c.toBlob(b => r(b!), "image/jpeg", 0.8));
  const path = `${crypto.randomUUID()}.jpg`;
  const { error } = await sb.storage.from("photos").upload(path, blob);
  if (error) throw error;
  return sb.storage.from("photos").getPublicUrl(path).data.publicUrl;
}
