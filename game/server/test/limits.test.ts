import type { IncomingMessage } from "node:http";
import type { ColyseusTestServer } from "@colyseus/testing";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { KeyedLimiter, clientAddress } from "../src/limits";
import { startServer } from "./crew";

// Settings are read once, when the server module loads.
vi.hoisted(() => void (process.env.CREATES_PER_MINUTE = "3"));

const request = (remoteAddress: string, forwarded?: string) => ({ socket: { remoteAddress }, headers: forwarded ? { "x-forwarded-for": forwarded } : {} }) as unknown as IncomingMessage;

describe("limits", () => {
  it("ignores forwarded addresses unless a proxy is trusted", () => {
    expect(clientAddress(request("10.0.0.1", "1.2.3.4"), 0)).toBe("10.0.0.1");
    expect(clientAddress(request("10.0.0.1"), 1)).toBe("10.0.0.1");
  });

  it("takes the address the trusted proxy saw, not the one the visitor wrote", () => {
    expect(clientAddress(request("10.0.0.1", "fake, 1.2.3.4"), 1)).toBe("1.2.3.4");
    expect(clientAddress(request("10.0.0.1", "fake, 1.2.3.4, 10.0.0.9"), 2)).toBe("1.2.3.4");
  });

  it("counts each address on its own and refills over time", () => {
    const limiter = new KeyedLimiter(2);
    expect([limiter.take("a", 0), limiter.take("a", 0), limiter.take("a", 0), limiter.take("b", 0)]).toEqual([true, true, false, true]);
    expect(limiter.take("a", 30_000)).toBe(true);
  });

  describe("on a running server", () => {
    let server: ColyseusTestServer;
    beforeAll(async () => void ({ server } = await startServer(2606)));
    afterAll(() => server.shutdown());

    it("cannot be dodged by sending a new address each time", async () => {
      const create = (i: number) =>
        fetch("http://localhost:2606/matchmake/create/crew", { method: "POST", headers: { "content-type": "application/json", "x-real-ip": `9.9.9.${i}`, "x-forwarded-for": `9.9.8.${i}` }, body: "{}" }).then((r) => r.status);
      const replies = [];
      for (let i = 0; i < 5; i++) replies.push(await create(i));
      expect(replies).toEqual([200, 200, 200, 429, 429]);
    });
  });
});
