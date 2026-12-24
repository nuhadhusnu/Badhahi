"use client";
import { useEffect, useRef, useState } from "react";
export default function Slides({ images }: { images: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  // The box takes the height of the photo on screen, so every shape shows in full.
  const fit = () => { const box = ref.current, img = box?.children[i] as HTMLElement | undefined;
    if (box && img?.offsetHeight) box.style.height = `${img.offsetHeight}px`; };
  useEffect(() => { fit(); addEventListener("resize", fit); return () => removeEventListener("resize", fit); });
  const go = (n: number) => ref.current?.scrollTo({ left: n * ref.current.clientWidth, behavior: "smooth" });
  useEffect(() => {
    if (images.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => go((i + 1) % images.length), 4500);
    return () => clearTimeout(t);
  }, [i, images.length]);
  if (!images.length) return null;
  return <div className="slides">
    <div ref={ref} dir="ltr" onScroll={e => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
      {images.map(src => <div className="slide" key={src} style={{ backgroundImage: `url("${src.replace(/"/g, "%22")}")` }}><img src={src} alt="" onLoad={fit} onError={e => { e.currentTarget.style.visibility = "hidden"; }} /></div>)}
    </div>
    {images.length > 1 && <span dir="ltr">{images.map((src, n) => <button key={src} aria-label={`Photo ${n + 1}`} aria-current={n === i} onClick={() => go(n)} />)}</span>}
  </div>;
}
