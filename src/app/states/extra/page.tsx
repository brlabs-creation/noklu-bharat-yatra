import type { Metadata } from "next";
import { Faq } from "@/components/faq/faq";
import { Postcards } from "@/components/journal/postcards";
import { SiteFooter } from "@/components/layout/site-footer";
import { dares, faqs, postcards, type Postcard } from "@/content/campaign";

export const metadata: Metadata = { title: "Postcards, questions and footer", robots: { index: false } };

const [delhi, amritsar, jammu] = postcards.cards;
/** As long as anything may get: a 60 letter city and a 400 letter note. */
const long: Postcard = {
  id: "long", city: "Sri Venkatanarasimharajuvaripeta by the old railway crossing", date: "2027-01-26",
  note: "A long note, to see how it holds. We asked four people for the way to the beach and got five answers, two of them from the same person. The fifth one was right, and he came along to make sure. He then introduced us to his cousin, his cousin's tea stall and most of the street. Everybody had an opinion about the paint. Nobody agreed about the roses. We left two hours late with nine new friends and no change.",
};
const longPhoto: Postcard = { ...delhi, id: "long-photo", city: long.city, note: long.note };
/** A full set of twelve, the last one with long wording. */
const twelve = [
  ...faqs,
  { question: "What happens if the auto breaks down somewhere between two cities and nobody on board can fix it?", answer: long.note },
  { question: "ThisQuestionHasOneVeryLongWordWithNoSpacesInItAtAllForSomeReason", answer: null },
  { question: "Why jelly?", answer: "Why not." },
];
const tall: Postcard = { ...delhi, id: "tall", city: "Goa", date: "2027-01-19", photo: { ...delhi.photo!, width: 900, height: 1600 } };
const many = Array.from({ length: 30 }, (_, i): Postcard => {
  const card = [delhi, amritsar, tall, jammu, long][i % 5];
  return { ...card, id: `many-${i}`, date: `2027-01-${String(30 - i).padStart(2, "0")}` };
});

/** Postcards, questions and the footer with full, thin and empty content. */
export default function ExtraStates() {
  return (
    <main id="main">
      <Postcards cards={postcards.cards} sample />
      <Faq faqs={faqs} />
      <SiteFooter />
      <Postcards cards={[jammu]} sample />
      <Faq faqs={faqs.slice(0, 3)} />
      <SiteFooter line={dares.wall[3].text} />
      <Postcards cards={[]} sample />
      <SiteFooter line="पीछे लिखो, आगे चलो, रास्ता लंबा है भाई" />
      <Postcards cards={many} sample />
      <Faq faqs={twelve} />
      <SiteFooter line="Honk if you know the road to Kanyakumari because we really do not know it at all" />
      <Postcards cards={[longPhoto, long]} sample />
      <SiteFooter line="Thiruvananthapuramthiruvananthapuramthiruvananthapuramthiruvananthapuramthiruvan" />
      <SiteFooter line="Chalo" />
    </main>
  );
}
