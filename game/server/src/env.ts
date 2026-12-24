const number = (name: string, fallback: number, min: number, max: number): number => {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) throw new Error(`${name} must be a number from ${min} to ${max}, got "${raw}"`);
  return value;
};

/** Every setting the server reads. See .env.example for what each one does. */
export const env = {
  port: number("PORT", 2567, 1, 65535),
  /** Empty means any origin, which is only allowed outside production. */
  allowedOrigins: (process.env.ALLOWED_ORIGINS ?? "").split(",").map((o) => o.trim().replace(/\/$/, "")).filter(Boolean),
  production: process.env.NODE_ENV === "production",
  dataDir: process.env.DATA_DIR || "data",
  reconnectSeconds: number("RECONNECT_SECONDS", 15, 1, 120),
  maxRooms: number("MAX_ROOMS", 100, 1, 10000),
  createsPerMinute: number("CREATES_PER_MINUTE", 10, 1, 10000),
  joinsPerMinute: number("JOINS_PER_MINUTE", 60, 1, 10000),
  /** Where the website answers. Results, challenges and analytics go there. */
  webUrl: (process.env.WEB_URL || "http://localhost:3000").replace(/\/$/, ""),
  /** The same value as the website's. Without it, online play works but challenges do not. */
  internalSecret: process.env.INTERNAL_SECRET ?? "",
  blockedWords: (process.env.BLOCKED_WORDS ?? "").split(",").map((w) => w.trim()).filter(Boolean),
  keepResultsDays: number("KEEP_RESULTS_DAYS", 30, 1, 3650),
  metricsToken: process.env.METRICS_TOKEN ?? "",
  /** How many proxies of ours stand in front of the server. 0 ignores forwarded addresses, which anyone can fake. */
  trustedProxies: number("TRUSTED_PROXIES", 0, 0, 5),
  logLevel: process.env.LOG_LEVEL ?? "info",
};
