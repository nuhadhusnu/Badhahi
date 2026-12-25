import { sb, me } from "@/lib/sb";
import { turnOnPush } from "@/lib/push";
// The posts in your cart that can still be seen, newest first.
export async function cartItems() {
  if (!(await sb.auth.getSession()).data.session) return [];
  const ids = ((await sb.from("cart").select("listing_id").order("created_at", { ascending: false })).data || []).map(c => c.listing_id);
  if (!ids.length) return [];
  const rows = (await sb.from("feed").select().in("id", ids)).data || [];
  return ids.map(i => rows.find(r => r.id === i)).filter(Boolean) as any[];
}
// Reserve or Buy. Returns an error message, or opens the chat.
export async function hold(id: string, question: string, n = 1) {
  if (!(await me())) return "";
  if (!confirm(question)) return "";
  // Ask for notification permission while the tap is fresh, so the answer can reach you.
  await turnOnPush().catch(() => false);
  const { data, error } = await sb.rpc("reserve", { l: id, n });
  if (error) return error.message;
  await sb.from("cart").delete().eq("listing_id", id);
  location.assign(`/messages/${data}`);
  return "";
}
