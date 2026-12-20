import { execSync } from "node:child_process";
import type { NextConfig } from "next";

const gitCommit = () => {
  if (process.env.GIT_COMMIT) return process.env.GIT_COMMIT;
  try {
    return execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "";
  }
};

const nextConfig: NextConfig = {
  // Next writes its own rules into AGENTS.md otherwise; ours is maintained by hand.
  agentRules: false,
  // Shown in the superadmin dashboard "Informasi sistem".
  env: {
    NEXT_PUBLIC_APP_VERSION: process.env.npm_package_version ?? "",
    NEXT_PUBLIC_GIT_COMMIT: gitCommit(),
    NEXT_PUBLIC_BUILD_TIME: new Date().toISOString(),
  },
  /* config options here */
  // module.exports = {
  //   allowedDevOrigins: ['192.168.1.158']
  // }
  allowedDevOrigins: ["192.168.*.*"],
  // With NEXT_PUBLIC_API_BASE_URL empty, the browser calls /api on this origin and Next forwards it to the BE.
  // Lets a phone on `dev:https` reach the http BE without mixed-content blocks.
  async rewrites() {
    const backend = process.env.BACKEND_URL ?? "http://localhost:3001";
    return [
      { source: "/api/:path*", destination: `${backend}/api/:path*` },
      { source: "/uploads/:path*", destination: `${backend}/uploads/:path*` },
    ];
  },

};

export default nextConfig;
