import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Jurivo Legal Atlas",
  description:
    "A global network for lawyers: find a lawyer or expert in any country, map a matter, and level up your legal career. Prototype with sample profiles.",
  applicationName: "Jurivo",
  appleWebApp: { capable: true, title: "Jurivo", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/favicon-32.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#FFC800",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{var p=localStorage.getItem("jurivo_palette")||"forest";document.documentElement.dataset.palette=p}catch(e){document.documentElement.dataset.palette="forest"}',
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
