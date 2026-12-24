import { timingSafeEqual } from "node:crypto";
import { Server, type IncomingMessage } from "node:http";
import { defineRoom, defineServer, matchMaker } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { NET, ROOM_CODE, ROOM_NAME, type RoomInfo } from "@auto-chaos/shared";
import type { Request, Response } from "express";
import { CrewRoom } from "./crewRoom";
import { env } from "./env";
import { KeyedLimiter, clientAddress } from "./limits";
import { log } from "./log";
import { metrics } from "./metrics";

if (env.production && env.internalSecret.length < 32) throw new Error("Set INTERNAL_SECRET in production: at least 32 random characters, the same as the website's");
if (env.production && env.allowedOrigins.length === 0) throw new Error("Set ALLOWED_ORIGINS in production, for example https://play.example.com");

const originAllowed = (origin: string | null | undefined) => env.allowedOrigins.length === 0 || (!!origin && env.allowedOrigins.includes(origin));
matchMaker.controller.getCorsHeaders = (headers) => {
  const origin = headers.get("origin");
  return { "Access-Control-Allow-Origin": originAllowed(origin) ? (origin ?? "*") : env.allowedOrigins[0]!, Vary: "Origin" };
};

// The game never lets the server pick a room, so the ways to ask for that are closed.
matchMaker.controller.exposedMethods = ["create", "joinById", "reconnect"];

const lookups = new KeyedLimiter(30);

/**
 * Colyseus believes any X-Real-IP header, and has no address at all without one. This puts the real address there
 * before any listener runs, whatever order the libraries add theirs in.
 */
class AddressedServer extends Server {
  override emit(event: string, ...args: unknown[]): boolean {
    if (event === "request") {
      const req = args[0] as IncomingMessage;
      req.headers["x-real-ip"] = clientAddress(req, env.trustedProxies);
    }
    return super.emit(event, ...args);
  }
}

export const createServer = () =>
  defineServer({
    greet: false,
    transport: new WebSocketTransport({
      server: new AddressedServer(),
      pingInterval: 4000,
      pingMaxRetries: 2,
      maxPayload: 4096,
      // Browsers always send Origin, so another website cannot open sockets on a visitor's behalf.
      verifyClient: ({ origin }: { origin?: string }) => originAllowed(origin),
    }),
    rooms: { [ROOM_NAME]: defineRoom(CrewRoom) },
    express: (app) => {
      app.get("/healthz", (_req: Request, res: Response) => {
        res.json({ ok: true, rooms: metrics.rooms, players: metrics.players });
      });

      app.get("/metrics", (req: Request, res: Response) => {
        if (env.metricsToken || env.production) {
          const given = Buffer.from(req.headers.authorization ?? "");
          const wanted = Buffer.from(`Bearer ${env.metricsToken}`);
          if (!env.metricsToken || given.length !== wanted.length || !timingSafeEqual(given, wanted)) return void res.status(401).end();
        }
        res.type("text/plain").send(metrics.render());
      });

      /** Tells someone who could not get in whether the code is wrong, the crew is full or the run has started. */
      app.get("/rooms/:code", async (req: Request, res: Response) => {
        const code = String(req.params.code).toUpperCase();
        if (!lookups.take(String(req.headers["x-real-ip"]))) return void res.status(429).json({ error: "too_many_requests" });
        const room = ROOM_CODE.test(code) ? matchMaker.getLocalRoomById(code) : undefined;
        if (!room) return void res.status(404).json({ error: "not_found" });
        res.json({ phase: (room as CrewRoom).state.phase, players: room.clients.length, capacity: NET.crewSize } satisfies RoomInfo);
      });
    },
  });

export function logStartup() {
  log.info("server_started", { port: env.port, maxRooms: env.maxRooms, reconnectSeconds: env.reconnectSeconds, origins: env.allowedOrigins.length || "any" });
}
