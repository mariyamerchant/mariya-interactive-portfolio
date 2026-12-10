import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mariya Merchant | AI, Data, Technology & Research",
  description: "Explore Mariya Merchant’s work across AI, data, technology and research.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
