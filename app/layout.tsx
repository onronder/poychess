import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PoyChess — One move ahead",
  description: "Your place for chess. Play with friends, challenge the computer, and improve with tactics.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
