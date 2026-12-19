import "./globals.css";

export const metadata = {
  title: "SUPROUT ミニハッカソン | はじめてのWeb公開",
  description: "Next.jsで作った、午前の実習ページです。",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
