import Nav from "@/components/Nav";
import { LangProvider } from "@/lib/i18n";
import "./globals.css";
export const metadata = { title: "Badhahi", description: "Give, swap, sell and ask in Nolhivaran" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><LangProvider><main>{children}</main><Nav /></LangProvider></body></html>;
}
