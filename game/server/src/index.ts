import { outbox } from "./crewRoom";
import { env } from "./env";
import { log } from "./log";
import { flushEvents, removeOldResults } from "./website";
import { createServer, logStartup } from "./server";

await createServer().listen(env.port);
logStartup();

if (env.internalSecret) outbox.start();
else log.warn("challenges_off", { why: "INTERNAL_SECRET is not set" });
setInterval(() => void flushEvents(), 3000).unref();
const tidy = () => void removeOldResults(env.dataDir, env.keepResultsDays);
tidy();
setInterval(tidy, 6 * 3_600_000).unref();
