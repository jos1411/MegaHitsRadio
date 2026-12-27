import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
  // A reload on `online` would cut the audio; the player reconnects itself.
  reloadOnOnline: false,
});

// Conservative on purpose: nothing here limits what the page may load or play.
// The reasons behind each value are in docs/security-headers.md.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  {
    key: "Content-Security-Policy",
    value: "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
  },
  // 30 days, this host only: other subdomains are served by other machines.
  { key: "Strict-Transport-Security", value: "max-age=2592000" },
];

const nextConfig = {
  reactStrictMode: true,
  // Reaches what the Worker serves; static files get theirs from public/_headers.
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default withSerwist(nextConfig);
