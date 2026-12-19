import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NearLink | 近くの人と、共通点からつながる",
  description: "好きなことや共通点から、近くにいる人とつながるマッチングサービスです。",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ja"><body>{children}</body></html>;
}
