import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Zorith Commerce — AI-Powered Storefront & Theme Platform",
  description: "Shopify-style commerce admin with Gemini AI SEO, custom theme deployment to Vercel, external URL linking, and live checkout.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
