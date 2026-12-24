/** Challenges made on this device, kept only in this browser, so a player can find their own crew on the leaderboard. */
const KEY = "auto-chaos:crews";

export function myChallenges(): string[] {
  try {
    return (localStorage.getItem(KEY) ?? "").split(",").filter(Boolean);
  } catch {
    return [];
  }
}

export function rememberChallenge(id: string) {
  try {
    localStorage.setItem(KEY, [id, ...myChallenges().filter((x) => x !== id)].slice(0, 20).join(","));
  } catch {}
}
