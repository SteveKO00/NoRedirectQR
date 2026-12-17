/**
 * Loads the AdSense library once per page. Rendered only when NEXT_PUBLIC_ADSENSE_CLIENT is a
 * valid publisher ID. Consent for EEA/UK/Swiss visitors is handled by the Google-certified CMP
 * configured in AdSense (Privacy & messaging), which this same script loads.
 */
export function AdSenseScript({ client }: { client: string }) {
  return (
    <script
      async
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`}
      crossOrigin="anonymous"
    />
  );
}
