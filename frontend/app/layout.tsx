import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Newsreader } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "REAL OR NOT? — Digital Forensics & Content Authenticity Lab",
  description:
    "Can we trust what we see? Don't just look. Investigate. Digital authenticity investigation laboratory combining C2PA Content Credentials, EXIF/XMP metadata, SHA-256 integrity, and opt-in AI detection.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${newsreader.variable} ${jetbrains.variable}`}
    >
      <body className="font-sans min-h-screen bg-cream-soft text-navy antialiased selection:bg-turquoise/30 selection:text-navy">
        {children}
      </body>
    </html>
  );
}
