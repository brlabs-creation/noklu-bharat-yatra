"use server";

import { phoneError } from "@/components/dares/dare-rules";
import { checkOrder } from "@/lib/check-order";
import { showSamples } from "@/lib/preview";
import { cleanDare } from "@/lib/server/dare-text";
import { callFunction } from "@/lib/server/supabase";
import { visitorCode } from "@/lib/server/visitor";
import type { BadInput, CheckBuyerResult, Ok, Refused, SendDareResult } from "./dare-results";

// Anyone can call these two with anything, so the types below are a promise to the page and not a check.

/** Is this someone who has ordered? The answer only unlocks the next step: sendDare checks everything again. */
export async function checkBuyer(input: { order: string; phone: string }): Promise<CheckBuyerResult> {
  const buyer = readBuyer(input);
  return "status" in buyer ? buyer : ask("verify_order", buyer);
}

export async function sendDare(input: { order: string; phone: string; text: string; website?: string }): Promise<SendDareResult> {
  // A hidden box that only bots fill in. Some browsers fill it for real people too, so this says no instead of
  // pretending the dare was sent.
  if (input?.website) return { status: "bad-input", field: "website", message: "Leave the website box empty." };

  const buyer = readBuyer(input);
  if ("status" in buyer) return buyer;
  const dare = cleanDare(input.text);
  if ("message" in dare) return { status: "bad-input", field: "text", message: dare.message };

  return ask("submit_dare", buyer, dare.text);
}

type Buyer = { order: string; phone: string };

function readBuyer(input: Partial<Record<keyof Buyer, unknown>> | null | undefined): Buyer | BadInput<"order" | "phone"> {
  const order = typeof input?.order === "string" ? input.order.slice(0, 200).normalize("NFKC").trim() : "";
  if (!/[a-z0-9]/i.test(order)) return { status: "bad-input", field: "order", message: "Type your order number." };
  if (order.length > 40) return { status: "bad-input", field: "order", message: "That is too long for an order number." };

  const phone = typeof input?.phone === "string" ? input.phone.slice(0, 40) : "";
  const message = phoneError(phone);
  return message ? { status: "bad-input", field: "phone", message } : { order, phone };
}

const refusals: readonly unknown[] = ["not-found", "too-many", "closed", "already-sent"] satisfies Refused["status"][];

async function ask(name: "verify_order" | "submit_dare", { order, phone }: Buyer, text?: string): Promise<Ok | Refused> {
  if (!process.env.SUPABASE_URL && showSamples) {
    return (await checkOrder(order, phone)) === "ok" ? { status: "ok", preview: true } : { status: "not-found" };
  }

  const missing = ["SUPABASE_URL", "SUPABASE_SECRET_KEY", "RATE_LIMIT_SECRET"].filter((key) => !process.env[key]);
  if (missing.length) {
    console.error(`[dares] ${name} is off, because these are not set: ${missing.join(", ")}`);
    return { status: "unavailable" };
  }

  const answer = await callFunction(name, {
    // Only what the database compares. Anything else, such as a null byte, could make the call fail and go uncounted.
    p_order: order.replace(/[^a-z0-9]/gi, ""),
    p_phone: phone.replace(/\D/g, ""),
    p_visitor: await visitorCode(),
    ...(text !== undefined && { p_body: text }),
  });
  if (answer === "ok") return { status: "ok" };
  if (refusals.includes(answer)) return { status: answer as Refused["status"] };
  // "bad-text" would land here. cleanDare is stricter than the database, so only a mistake of ours can cause one.
  if (answer !== null) console.error(`[dares] ${name} gave an answer this site does not know`);
  return { status: "unavailable" };
}
