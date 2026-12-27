import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
  // A reload on `online` would cut the audio; the player reconnects itself.
  reloadOnOnline: false,
});

const nextConfig = {
  reactStrictMode: true,
};

export default withSerwist(nextConfig);
