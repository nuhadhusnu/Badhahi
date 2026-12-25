import { sb } from "@/lib/sb";
const KEY = "BPvJtz4TvYPHrCd6ARpgBtHlGTHT_BFXQ2hTdIpyevREomDKK-yH6DqkSntlH6og-e0aLhid9YDWyOPN3m4fdu8";
export const canPush = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export async function pushOn() {
  if (!canPush() || Notification.permission !== "granted") return false;
  const r = await navigator.serviceWorker.getRegistration();
  return !!(await r?.pushManager.getSubscription());
}
let saved = "";
export async function turnOnPush() {
  if (!canPush() || (await Notification.requestPermission()) !== "granted") return false;
  await navigator.serviceWorker.register("/sw.js");
  const r = await navigator.serviceWorker.ready;
  const s = (await r.pushManager.getSubscription()) || (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: KEY }));
  const j = s.toJSON();
  const who = (await sb.auth.getSession()).data.session?.user.id + s.endpoint;
  if (who === saved) return true;
  const { error } = await sb.rpc("save_push", { e: j.endpoint, k: j.keys!.p256dh, a: j.keys!.auth });
  if (!error) saved = who;
  return !error;
}
// On sign-out, so the next person on this phone does not get your notices.
export async function turnOffPush() {
  if (!canPush()) return;
  const r = await navigator.serviceWorker.getRegistration();
  const s = await r?.pushManager.getSubscription();
  saved = "";
  if (s) { await sb.from("push_subs").delete().eq("endpoint", s.endpoint); await s.unsubscribe(); }
}
