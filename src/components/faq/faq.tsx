import { Minus, Plus } from "lucide-react";
import { Section } from "@/components/layout/section";
import type { Faq as Question } from "@/content/campaign";
import { showSamples } from "@/lib/preview";

const row = "flex min-h-16 items-center justify-between gap-6 py-4 text-heading font-bold";

/** Questions and answers. One without an answer never reaches the live site. */
export function Faq({ faqs }: { faqs: readonly Question[] }) {
  const shown = faqs.filter((faq) => faq.answer !== null || showSamples);
  if (!shown.length) return null;

  return (
    <Section id="faq" surface="white" aria-labelledby="faq-title">
      <div className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-x-12">
        <h2 id="faq-title" className="font-display text-poster text-cobalt lg:sticky lg:top-32 lg:self-start">Fair questions</h2>
        <ul className="mt-8 border-b-2 border-ink lg:mt-0">
          {shown.map(({ question, answer }) => (
            <li key={question} className="border-t-2 border-ink">
              {answer === null ? (
                <div className="py-4">
                  <h3 className="text-heading font-bold">{question}</h3>
                  <p className="mt-1 text-rani-deep">Waiting for NoKlu&rsquo;s answer</p>
                </div>
              ) : (
                <details className="faq group">
                  <summary className={`${row} cursor-pointer list-none rounded-control hover:text-cobalt-deep [&::-webkit-details-marker]:hidden`}>
                    <h3>{question}</h3>
                    <Plus aria-hidden className="size-8 shrink-0 group-open:hidden" strokeWidth={3} />
                    <Minus aria-hidden className="hidden size-8 shrink-0 group-open:block" strokeWidth={3} />
                  </summary>
                  <p className="max-w-[38rem] break-words pb-7 pt-2 text-lead">{answer}</p>
                </details>
              )}
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
