const letters = new Intl.Segmenter("hi", { granularity: "grapheme" });

/** Letters as a person counts them: an emoji or a Hindi letter with its signs is one. */
export const graphemes = (text: string) => Array.from(letters.segment(text), (part) => part.segment);

/** What someone typed or pasted, as one line of at most `limit` letters. */
export const toLine = (typed: string, limit: number) => graphemes(typed.replace(/\s*[\r\n]+\s*/g, " ").trimStart()).slice(0, limit).join("");

export const langOf = (text: string) => (/\p{Script=Devanagari}/u.test(text) ? "hi" : undefined);

/** What is wrong with a phone number and how to fix it, or nothing. */
export function phoneError(typed: string) {
  const digits = typed.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  if (!digits) return "Type the phone number you ordered with.";
  if (digits.length !== 10) return `An Indian mobile number has 10 digits. This one has ${digits.length}.`;
  if (!/^[6-9]/.test(digits)) return "Indian mobile numbers start with 6, 7, 8 or 9. Check the first digit.";
}
