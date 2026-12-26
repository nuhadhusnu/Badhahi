import type { Metadata, Viewport } from "next";
import Nav from "@/components/Nav";
import BloodDrop from "@/components/BloodDrop";
import { LangProvider } from "@/lib/i18n";
import "./globals.css";
const description = "Give, swap, sell and ask on your island, across the Maldives.";
export const metadata: Metadata = {
  metadataBase: new URL("https://badhahi.vercel.app"), title: "Badhahi", description,
  openGraph: { type: "website", siteName: "Badhahi", title: "Badhahi", description, images: [{ url: "/og.png", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "Badhahi", statusBarStyle: "default" },
};
export const viewport: Viewport = { themeColor: "#0c6b70" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><LangProvider><main>{children}</main><BloodDrop /><Nav /></LangProvider></body></html>;
}
