import { graphemes } from "@/components/dares/dare-rules";
import { dareLimit } from "@/content/campaign";

/** Postgres holds the same limit and the same characters, in private.dare_ok. tests/database.test.mjs compares them. */
export const MAX_CODE_POINTS = 400;

/** Control characters, and invisible or blank ones that hide text or flip its direction. Hindi and emoji need U+200C and U+200D, so those stay. */
export const hidden =
  /[\u0000-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B\u200E\u200F\u2028-\u202E\u2060-\u206F\u2800\u3164\uFEFF\uFFA0\uFFF9-\uFFFB\u{E0000}-\u{E0FFF}\p{Surrogate}]/gu;

const email = /[\p{L}\p{N}._%+-]@[\p{L}\p{N}-]+\.\p{L}{2,}/u;
/** An ending has to be common to count, so "Stop.Then honk" is not a web address. A short ending needs something after the slash. */
const link = /https?:|\bwww\.|[\p{L}\p{N}]\.(?:com|in|co|net|org|io|ly|app|shop|store|xyz|link|info|gg|site|online|bio)(?![\p{L}\p{N}])|[\p{L}\p{N}]\.\p{L}{2,}\/[^\s]/iu;
/** Ten digits or more, however they are spaced out or drawn: ❾ is a number, but not a digit. */
const phone = /(?:\p{N}[^\p{L}\p{N}]{0,3}){10}/u;

/** What someone typed as one clean line, or what they need to change. */
export function cleanDare(typed: unknown): { text: string } | { message: string } {
  if (typeof typed !== "string") return { message: "Write a dare first." };
  const tooLong = `Keep it to ${dareLimit} letters.`;
  // Far more than 80 letters can need. Stops a huge paste before any real work is done on it.
  if (typed.length > 2000) return { message: tooLong };

  const text = typed.replace(/\s+/g, " ").replace(hidden, "").normalize("NFC").replace(/ +/g, " ").trim();
  if (!/[^\s\p{M}\u200C\u200D]/u.test(text)) return { message: "Write a dare first." };

  const letters = graphemes(text).length;
  if (letters > dareLimit) return { message: `${tooLong} This one has ${letters}.` };
  if ([...text].length > MAX_CODE_POINTS) return { message: "That has too many accents or joined emoji. Take a few out." };

  // Full-width letters and digits become plain ones first, and whatever is still invisible between them is dropped.
  const plain = text.normalize("NFKC").replace(/\p{Default_Ignorable_Code_Point}/gu, "");
  if (email.test(plain)) return { message: "Leave out email addresses. The dare goes up in public." };
  if (link.test(plain)) return { message: "Leave out web links. Just the dare." };
  if (phone.test(plain)) return { message: "Leave out phone numbers. The dare goes up in public." };
  return { text };
}
