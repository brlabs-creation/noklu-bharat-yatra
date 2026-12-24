import "server-only";

type Call = { /** Goes in the log, so never a value someone typed. */ what: string; path: string; key: string; body?: object };

const TIMEOUT = 4000;

export const canRead = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY);

/** The rows of a published table or view, or null if they could not be read. `path` is a PostgREST query. */
export async function readRows<Row>(path: string): Promise<Row[] | null> {
  const rows = await call({ what: `read ${path.split("?")[0]}`, path, key: process.env.SUPABASE_PUBLISHABLE_KEY! });
  return Array.isArray(rows) ? rows : null;
}

/** What a database function answered, or null if it did not answer. Arguments go in the body, because addresses end up in logs. */
export const callFunction = (name: string, body: object) =>
  call({ what: `call ${name}`, path: `rpc/${name}`, key: process.env.SUPABASE_SECRET_KEY!, body });

async function call({ what, path, key, body }: Call): Promise<unknown> {
  try {
    const response = await fetch(`${process.env.SUPABASE_URL!.replace(/\/+$/, "")}/rest/v1/${path}`, {
      method: body ? "POST" : "GET",
      // sb_ keys are not JWTs: Supabase takes them in `apikey` and refuses them as a bearer token.
      headers: { apikey: key, ...(body && { "content-type": "application/json" }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT),
      redirect: "error",
    });
    if (response.ok) return await response.json();
    // Only the code. The message beside it can repeat what someone typed.
    const code = await response.json().then((error) => String(error?.code ?? ""), () => "");
    console.error(`[supabase] ${what} failed: ${response.status} ${/^\w{1,12}$/.test(code) ? code : "no code"}`);
  } catch (error) {
    console.error(`[supabase] ${what} failed: ${error instanceof Error ? error.name : "unknown error"}`);
  }
  return null;
}
