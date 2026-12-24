/**
 * A first filter for names that other crews can see. It catches common abuse in English, Hinglish and Hindi, not everything.
 * Admins can cancel a challenge, which removes its name from public pages. Extend the list with BLOCKED_WORDS.
 */
const ANYWHERE = "fuck bitch cunt nigger nigga faggot whore slut hitler penis vagina asshole pussy chutiya chutya madarchod maderchod behenchod bhenchod bhosdi bhosadi gandu randwa चूतिया मादरचोद बहनचोद भोसड़ी गांडू".split(" ");
/** Only as a word of their own, because Harshita, Nazia, Pornima and therapist contain some of them. */
const WHOLE = "shit bullshit dick cock cum ass sex rape rapist kkk nazi nazis porn lund loda lavda lauda randi chod jhant gaand हरामी रंडी लौड़ा".split(" ");

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i" };
const plain = (text: string) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[013457@$!]/g, (c) => LEET[c]!)
    .normalize("NFC");
const letters = (text: string) => text.replace(/[^\p{L}\p{M}]/gu, "");
/** Undoes stretched spelling: "fuuuck". Words that have a double letter themselves keep two. */
const once = (text: string) => text.replace(/(.)\1+/gu, "$1");
const twice = (text: string) => text.replace(/(.)\1{2,}/gu, "$1$1");

export function isRude(name: string, extra: readonly string[] = []): boolean {
  const text = plain(name);
  const joined = letters(text);
  const found = (word: string) => joined.includes(word) || (once(word) === word ? once(joined) : twice(joined)).includes(word);
  if ([...ANYWHERE, ...extra.map(plain)].some((w) => w && found(w))) return true;
  const words = text.split(/[^\p{L}\p{M}]+/u).map(once);
  return WHOLE.some((w) => words.includes(once(w)) || joined === w);
}
