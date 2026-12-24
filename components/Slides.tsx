"use client";
import { useEffect, useRef, useState } from "react";
export default function Slides({ images }: { images: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const go = (n: number) => ref.current?.scrollTo({ left: n * ref.current.clientWidth, behavior: "smooth" });
  useEffect(() => {
    if (images.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => go((i + 1) % images.length), 4500);
    return () => clearTimeout(t);
  }, [i, images.length]);
  if (!images.length) return null;
  return <div className="slides">
    <div ref={ref} dir="ltr" onScroll={e => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
      {images.map((src, n) => <img key={src} src={src} alt="" className={n === i ? "on" : ""} onError={e => { e.currentTarget.style.visibility = "hidden"; }} />)}
    </div>
    {images.length > 1 && <span dir="ltr">{images.map((src, n) => <button key={src} aria-label={`Photo ${n + 1}`} aria-current={n === i} onClick={() => go(n)} />)}</span>}
  </div>;
}
