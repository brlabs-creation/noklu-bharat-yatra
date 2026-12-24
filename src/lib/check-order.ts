/** The one order the preview accepts. */
export const sampleOrder = "NK-1024";

export type OrderCheck = "ok" | "not-found";

/**
 * shortcut: a stand-in that runs in the browser and sends nothing. Before launch, replace it with a server
 * action that looks the order up in the shop and rate-limits guesses. A browser check protects nothing.
 */
export async function checkOrder(order: string, phone: string): Promise<OrderCheck> {
  await new Promise((done) => setTimeout(done, 600));
  return order.trim().toUpperCase() === sampleOrder && /^[6-9]\d{9}$/.test(phone.replace(/\D/g, "").slice(-10)) ? "ok" : "not-found";
}
