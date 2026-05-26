import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "YamlLens — YAML linter & schema critic",
  description: "YAML linter & schema critic. Powered by MiMo v2.5 Pro.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen overflow-x-hidden">{children}</body>
    </html>
  );
}
