import type { NextConfig } from "next";
import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots";
import { wgslTurbopackRule } from "@vgpu/wgsl/next";

const supabase = process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL) : null;

const dev = process.env.NODE_ENV !== "production";

/** The game server's address, for the browser's allow list. Without the setting it sits next to the website on port 2567. */
function gameServer(): string {
  const url = process.env.NEXT_PUBLIC_GAME_SERVER_URL;
  if (!url) return "http://*:2567 ws://*:2567 https://*:2567 wss://*:2567";
  const { origin } = new URL(url);
  return `${origin} ${origin.replace(/^http/, "ws")}`;
}

/** The game's pages may load only what the game uses. */
const gamePolicy = [
  "default-src 'self'",
  // Next.js puts small scripts into the page. 'wasm-unsafe-eval' is for the 3D model decoder.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  `connect-src 'self' data: blob: ${gameServer()}${dev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // The home page plays the game inside itself. Nobody else can.
  "frame-ancestors 'self'",
].join("; ");

/** Chat apps and search engines read only the first part of a page, so for them titles and preview pictures come first. Next's own list, plus the chat apps it does not know. */
const readsTheTopOnly = new RegExp(`${HTML_LIMITED_BOT_UA_RE.source}|Telegram|Viber|Signal|Iframely|Embedly`, "i");

const nextConfig: NextConfig = {
  htmlLimitedBots: readsTheTopOnly,
  // The game's shared rules are TypeScript, used by its server as well.
  transpilePackages: ["@auto-chaos/game-core", "@auto-chaos/shared"],
  serverExternalPackages: ["@electric-sql/pglite", "postgres", "sharp"],
  poweredByHeader: false,
  // The website and the game each have their own root layout.
  experimental: { globalNotFound: true },
  // The dev terminal would otherwise print the order numbers and phone numbers people type.
  logging: { serverFunctions: false },
  images: {
    remotePatterns: supabase ? [{ protocol: "https", hostname: supabase.hostname, pathname: "/storage/v1/object/public/postcards/**" }] : [],
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        // Other sites cannot frame the order form. The state viewer frames its own pages.
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    }, {
      source: "/game/:path*",
      headers: [
        { key: "Content-Security-Policy", value: gamePolicy },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        // Browsers ignore this on plain http, so local play is not affected.
        { key: "Strict-Transport-Security", value: "max-age=63072000" },
      ],
    }, {
      source: "/game/assets/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
    }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      "*.wgsl": wgslTurbopackRule({ minify: true }),
    },
  },
};

export default nextConfig;
