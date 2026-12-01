import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TerraCase",
  description: "AI-powered complaint management and investigation platform",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
