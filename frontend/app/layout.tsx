import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EchoLens",
  description: "A 2D and 3D observatory for Earth's health signals.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
