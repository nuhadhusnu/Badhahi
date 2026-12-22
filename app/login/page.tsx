"use client";
import Island from "@/components/Island";
import { useT } from "@/lib/i18n";
import { useState } from "react";
import { sb } from "@/lib/sb";
export default function Login() {
  const T = useT();
  const [step, setStep] = useState(0);
  const [phone, setPhone] = useState("+960");
  const [value, setValue] = useState("");
  const [err, setErr] = useState("");
  const [island, setIsland] = useState("");
  async function next(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (step === 0) {
      const { error } = await sb.auth.signInWithOtp({ phone });
      if (error) return setErr(error.message);
      setStep(1);
    } else if (step === 1) {
      const { data, error } = await sb.auth.verifyOtp({ phone, token: value, type: "sms" });
      if (error) return setErr(error.message);
      const p = await sb.from("profiles").select().eq("id", data.user!.id).maybeSingle();
      if (p.data) return location.assign("/");
      setStep(2);
    } else {
      const { data } = await sb.auth.getUser();
      const { error } = await sb.from("profiles").insert({ id: data.user!.id, name: value, island });
      if (error) return setErr(error.message);
      return location.assign("/");
    }
    setValue("");
  }
  return <form onSubmit={next}>
    <img src="/logo.png" alt="ބަދަހި" width="100%" />
    {step === 0 ? <label>{T("Phone number")}<input type="tel" required value={phone} onChange={e => setPhone(e.target.value)} /></label>
     : <label>{T(step === 1 ? "Code from SMS" : "Display name")}<input required value={value} onChange={e => setValue(e.target.value)} /></label>}
    {step === 2 && <Island value={island} onChange={setIsland} />}
    <button>{T(["Send code","Verify","Start sharing"][step])}</button>
    <p>{err}</p>
  </form>;
}
