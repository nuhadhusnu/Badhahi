import { createClient } from "@supabase/supabase-js";
// Singapore project. Both values are public (they ship to every browser); row security protects the data.
export const sb = createClient("https://lmnlenuxmlesrqeclbgw.supabase.co", "sb_publishable_pvlMyGAxc_MezBCqnk42Bg_znarQNwZ");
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
export async function shrink(file: File, max = 1400, quality = 0.8) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = img.width * k; c.height = img.height * k;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob>(r => c.toBlob(b => r(b!), "image/jpeg", quality));
  return blob;
}
// The database refuses an upload over the daily limit; say so in plain words.
export const uploadError = (e: { message: string }) => /row-level security/i.test(e.message) ? new Error("Upload limit reached for today. Try again tomorrow.") : e;
// Banners are seen full width on every visit: sharp on any phone, but far lighter. The original is kept if it is already smaller.
export async function shrinkBanner(file: File): Promise<Blob> {
  const small = await shrink(file, 1600, 0.88);
  return small.size < file.size ? small : file;
}
export async function upload(file: File) {
  const blob = await shrink(file);
  const path = `${crypto.randomUUID()}.jpg`;
  const { error } = await sb.storage.from("photos").upload(path, blob);
  if (error) throw uploadError(error);
  return sb.storage.from("photos").getPublicUrl(path).data.publicUrl;
}
// Private documents. Photos are resized (which also removes location data); PDFs are sent as they are.
export async function sendDoc(uid: string, file: File) {
  const pdf = file.type === "application/pdf";
  const path = `${uid}/${crypto.randomUUID()}.${pdf ? "pdf" : "jpg"}`;
  const { error } = await sb.storage.from("docs").upload(path, pdf ? file : await shrink(file));
  if (error) throw uploadError(error);
  return path;
}
export const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
export const HOME_CATS = ["Food","Art & crafts","Other"];
