import type { Metadata } from "next";
import { Geist, Noto_Sans_Tamil } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const notoTamil = Noto_Sans_Tamil({
  variable: "--font-noto-tamil",
  subsets: ["tamil"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "CampusAssist — AI Academic Helpdesk",
  description:
    "CampusAssist: a Retrieval-Augmented Generation based academic helpdesk for Al-Ameen Engineering College.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${notoTamil.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
