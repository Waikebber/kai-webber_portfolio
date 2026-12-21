import type { NextConfig } from "next";
import { validateEnvironment } from "./scripts/environment.mjs";

const target = validateEnvironment(process.env, process.env.NODE_ENV === "development");

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_APP_ENV: target },
  logging: { incomingRequests: { ignore: [/^\/auth\/callback/] } },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname,
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};

export default nextConfig;
