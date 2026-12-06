import type { Metadata } from "next";
import { Titillium_Web } from "next/font/google";
import "./globals.css";

const titilliumWeb = Titillium_Web({
  subsets: ["latin"],
  weight: ["300", "400", "600", "700"],
  variable: "--font-titillium",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://entropyy.vercel.app"),
  title: "Entropy",
  description: "Next-generation video streaming platform",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/entropy-icon.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: "/entropy-icon.png",
    apple: "/entropy-icon.png",
  },
};

import { AuthProvider } from "@/context/AuthContext";
import { NotificationProvider } from "@/context/NotificationContext";
import { MiniPlayerProvider } from "@/context/MiniPlayerContext";
import KaxMenuBar from "@/components/kax/KaxMenuBar";
import KaxStatusBar from "@/components/kax/KaxStatusBar";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`h-full antialiased ${titilliumWeb.variable}`}>
      <head>
        <meta name="theme-color" content="#d3cbbd" />
        <link rel="icon" href="/entropy-icon.png" type="image/png" sizes="any" />
        <link rel="shortcut icon" href="/entropy-icon.png" />
        <link rel="apple-touch-icon" href="/entropy-icon.png" />
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5926012054334512"
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#655561] text-[#000000] selection:bg-[#7c909f] selection:text-white">
        <KaxMenuBar />
        <AuthProvider>
          <NotificationProvider>
            <MiniPlayerProvider>
              <div className="flex-1 flex flex-col">{children}</div>
            </MiniPlayerProvider>
          </NotificationProvider>
        </AuthProvider>
        <KaxStatusBar />
      </body>
    </html>
  );
}
