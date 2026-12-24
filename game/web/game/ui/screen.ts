import { audio } from "../audio/engine";

/** Phones start in fullscreen landscape where the browser allows it. iPhones refuse, and get the rotate prompt. */
export async function goLandscape() {
  audio.unlock();
  if (!matchMedia("(pointer: coarse)").matches) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    await (screen.orientation as ScreenOrientation & { lock?(o: string): Promise<void> }).lock?.("landscape");
  } catch {}
}

/** Keeps the screen on until the returned function is called. Browsers without the feature, or a low battery, simply say no. */
export function stayAwake(): () => void {
  let lock: WakeLockSentinel | null = null;
  let over = false;
  const ask = async () => {
    if (document.hidden) return;
    try {
      const got = await navigator.wakeLock?.request("screen");
      if (over) void got?.release().catch(() => {});
      else lock = got ?? null;
    } catch {}
  };
  void ask();
  // The browser takes the lock back whenever the page is hidden.
  document.addEventListener("visibilitychange", ask);
  return () => {
    over = true;
    document.removeEventListener("visibilitychange", ask);
    void lock?.release().catch(() => {});
  };
}
