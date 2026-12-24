import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** The game's own tests: `npm run test:game`. They run from the folder above, like everything else. */
export default defineConfig({
  resolve: { alias: { "server-only": at("tools/server-only-stub.ts"), "@game": at("web"), "@": at("../src") } },
  root: at("."),
  test: {
    include: ["packages/*/test/**/*.test.ts", "web/**/*.test.ts", "server/test/**/*.test.ts"],
    env: { LOG_LEVEL: "silent", NEXT_PUBLIC_GAME_COUNTS: "1", RECONNECT_SECONDS: "3", CREATES_PER_MINUTE: "1000", JOINS_PER_MINUTE: "5000", LOCAL_DATABASE_DIR: "memory://", DATA_DIR: join(tmpdir(), "auto-chaos-tests") },
    testTimeout: 20000,
  },
});
