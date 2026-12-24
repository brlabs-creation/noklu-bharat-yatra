import RootLayout from "./(site)/layout";
import NotFound, { metadata as page } from "./(site)/not-found";

export const metadata = { ...page, robots: { index: false } };

/** Website and game each have a root layout, so an address that belongs to neither needs its own whole page. */
export default function GlobalNotFound() {
  return <RootLayout><NotFound /></RootLayout>;
}
