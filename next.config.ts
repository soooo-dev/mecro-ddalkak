import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // zip 으로 내려주는 폴더를 배포 묶음에 넣습니다.
  outputFileTracingIncludes: {
    "/api/extension": ["./extension/**/*"],
    "/api/agent": ["./agent/**/*"],
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
