import type { Metadata } from "next";
import { Page, Title } from "@game/components/site";
import { COUNTING } from "@game/lib/track";
import { env } from "@game/server/env";

export const metadata: Metadata = { title: "Privacy · The Great Indian Auto Chaos" };

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-2xl leading-tight font-bold">{title}</h2>
      <div className="mt-1.5 grid gap-2 text-lg leading-relaxed text-ink-soft">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  // Fixed when the site is built, like everything on this page.
  const contact = process.env.PRIVACY_CONTACT;
  return (
    <Page>
      <Title lead="You can play without an account. We never ask for your phone number, email or location.">What we keep, and what we don&apos;t</Title>
      <div className="grid max-w-2xl gap-8">
        <Part title="Your name and jelly">
          <p>The name and look you pick are saved in your own browser. While you are in a room, our game server shows them to your crew. They are not stored in our database, and they are not on share cards.</p>
          <p>If nobody renames the crew, its name starts with the host&apos;s name, like &quot;Asha&apos;s crew&quot;. The crew name is public once you make or play a challenge.</p>
        </Part>
        <Part title="Your runs">
          <p>We store each finished online run: the score, the time, what happened on the road and which seats had a player. We need this to compare challenges fairly. Our game server also keeps a technical copy with the players&apos; names for up to 30 days, to settle problems.</p>
          <p>Practice runs stay on your device.</p>
        </Part>
        {COUNTING && (
          <Part title="Counting visits">
            <p>We count steps such as opening the page, making a room or sharing a card. We note the type of device and the site you came from. We do not give you an ID, and we do not store your internet address with it. These counts are deleted after about {env.analyticsDays} days.</p>
            <p>If your browser sends &quot;Do Not Track&quot; or &quot;Global Privacy Control&quot;, we do not count your page visits, taps or shares.</p>
            {env.posthog.key && <p>We use PostHog to look at these counts. It receives the same anonymous steps.</p>}
          </Part>
        )}
        <Part title="Cookies and storage">
          <p>There are no advertising or tracking cookies. Your browser also saves your settings, best score and, while you play, your seat.</p>
        </Part>
        <Part title="Hosting and safety">
          <p>Our hosting providers see your internet address, as every website does. We use it for a moment to stop too many requests, and do not save it with your game.</p>
          {contact ? (
            <p>
              To ask about your data or report a crew name, write to <strong className="text-ink">{contact}</strong>.
            </p>
          ) : (
            <p>A contact address will be added here before the public launch.</p>
          )}
        </Part>
      </div>
    </Page>
  );
}
