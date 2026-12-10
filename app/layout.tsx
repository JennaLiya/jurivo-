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
  themeColor: "#FFFFFF",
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
              'try{if(localStorage.getItem("jurivo_ui")!=="studio"){localStorage.setItem("jurivo_palette","studio");localStorage.setItem("jurivo_ui","studio")}var p=localStorage.getItem("jurivo_palette")||"studio";document.documentElement.dataset.palette=p}catch(e){document.documentElement.dataset.palette="studio"}',
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
