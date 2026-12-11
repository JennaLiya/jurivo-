"use client";

import Script from "next/script";
import { useEffect, useState } from "react";
import CloudSync from "./CloudSync";

/*
  The Jurivo screens are drawn by the original vanilla module in /public/legacy/app.js.
  React renders the static shell once and never touches its children again,
  so the module owns everything inside #app. Port screens to React one at a time.
*/
const SHELL =
  '<div id="top"></div><main id="scr"></main><nav id="tabs" aria-label="Sections"></nav><div id="ov"></div>' +
  '<div class="splash" id="sp"><div><b>jurivo</b><p>Every lawyer. Every expert. Every border.</p></div></div>';

export default function LegacyApp() {
  const [coreReady, setCoreReady] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  return (
    <>
      <div id="app" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SHELL }} />
      <Script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js" strategy="afterInteractive" />
      <Script src="/legacy/app.js" strategy="afterInteractive" onLoad={() => setCoreReady(true)} />
      {coreReady && <Script src="/legacy/game.js" strategy="afterInteractive" />}
      <CloudSync />
    </>
  );
}
