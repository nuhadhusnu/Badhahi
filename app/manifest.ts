import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "Badhahi", short_name: "Badhahi", description: "Give, swap, sell and ask on your island, across the Maldives.",
    start_url: "/", display: "standalone", background_color: "#fdf7ec", theme_color: "#0c6b70",
    // "maskable" lets Android round the icon; the logo sits well inside the safe area.
    icons: [192, 512].flatMap(s => (["any", "maskable"] as const).map(purpose => ({ src: `/app-${s}${purpose === "maskable" ? "-maskable" : ""}.png`, sizes: `${s}x${s}`, type: "image/png", purpose }))) };
}
