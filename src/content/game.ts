/** The game made for the campaign. It lives in `game/` and opens at these addresses. */
export const game = {
  name: "The Great Indian Auto Chaos",
  href: "/game",
  play: "/game/play",
  explore: "/game/explore",
} as const;

/** Cities on the yatra that the game has a road for, by the game's own names. The rest get the classic highway. */
const roads: Record<string, string> = { Delhi: "new-delhi", Goa: "panaji", Bangalore: "bengaluru", Pondicherry: "puducherry" };
const sameName = ["Jammu", "Dharamshala", "Amritsar", "Jaipur", "Ahmedabad", "Vadodara", "Mumbai", "Pune", "Kochi", "Thiruvananthapuram", "Kanyakumari"];

export const roadId = (city: string) => roads[city] ?? (sameName.includes(city) ? city.toLowerCase() : null);

export function gameRoad(city: string) {
  const id = roadId(city);
  return { href: id ? `${game.play}?place=${id}` : game.play, picture: id && `/game/assets/images/places/${id}.webp` };
}
