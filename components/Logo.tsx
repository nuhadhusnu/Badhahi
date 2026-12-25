// A store's profile picture. Shows the first letter until a logo is added.
export default function Logo({ src, name, size = 88 }: { src?: string | null; name: string; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.45 };
  return src ? <img className="logo" style={style} src={src} alt="" /> : <span className="logo" style={style} aria-hidden>{name.trim().charAt(0).toUpperCase()}</span>;
}
