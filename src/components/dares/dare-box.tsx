"use client";

import { animate, useMotionValue, useReducedMotion } from "framer-motion";
import { useEffect, useId, useRef, useState } from "react";
import { checkBuyer, sendDare } from "@/app/actions/dares";
import type { CheckBuyerResult, Refused } from "@/app/actions/dare-results";
import { Auto } from "@/components/auto/auto";
import { Badge } from "@/components/primitives/badge";
import { CampaignButton } from "@/components/primitives/campaign-button";
import { SampleTag } from "@/components/primitives/sample-tag";
import { TextField } from "@/components/primitives/text-field";
import { dareLimit, preorderHref } from "@/content/campaign";
import { sampleOrder } from "@/lib/check-order";
import { cn } from "@/lib/cn";
import { graphemes, phoneError, toLine } from "./dare-rules";
import { Plate } from "./plate";
import { Share } from "./share";

export type DareStep = "locked" | "verify" | "write" | "sent" | "picked";

type DareBoxProps = {
  /** False hides the way in: nobody can check an order yet. */
  open: boolean;
  /** Nothing is checked against a real order, or sent. The page says so. */
  preview?: boolean;
  /** Where the box starts. Buyers move through it from there. */ initial?: DareStep;
  /** Starting text, for the state previews. */
  text?: string;
};

const headings: Record<DareStep, string> = {
  locked: "Peeche likho",
  verify: "Show us your order",
  write: "Now dare the crew",
  sent: "Now it waits for review",
  picked: "The crew picked yours",
};

const titleSize: Partial<Record<DareStep, string>> = { locked: "text-poster", picked: "text-poster lg:text-title" };

/** Before there is a line on it, the plate says "write on the back" in Hindi, then in English. */
const blank: Partial<Record<DareStep, string>> = { locked: "पीछे लिखो", verify: "पीछे लिखो", write: "Your line here" };

/** The plate on its chains: a second of swinging, then still. */
const spring = { type: "spring", stiffness: 130, damping: 7.5, restDelta: 0.2, restSpeed: 2 } as const;

/** One scene, five steps. The auto and its plate stay put and only the controls change. */
export function DareBox({ open, preview = false, initial = "locked", text = "" }: DareBoxProps) {
  const [step, setStep] = useState(initial);
  const [dare, setDare] = useState(initial === "locked" || initial === "verify" ? "" : text);
  const [order, setOrder] = useState({ order: "", phone: "" });
  const section = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const swing = useMotionValue(0);
  const still = useReducedMotion();

  /** A push in degrees a second. Pushes add up while someone types, up to a point, and die out within a second. */
  function push(speed: number) {
    if (still) return;
    animate(swing, 0, { ...spring, velocity: Math.min(swing.getVelocity() + speed, 130) });
  }

  function go(next: DareStep) {
    moved.current = true;
    setStep(next);
    push(120);
  }

  useEffect(() => {
    if (!moved.current) return;
    // Back to the top of the scene, so the plate and the new heading are both on screen.
    heading.current?.focus({ preventScroll: true });
    section.current?.scrollIntoView();
  }, [step]);

  useEffect(() => {
    if (step !== "picked" || still) return;
    const swinging = animate(swing, 0, { ...spring, velocity: 170 });
    return () => swinging.stop();
  }, [step, still, swing]);

  const line = step === "locked" || step === "verify" ? "" : dare.trim();

  return (
    <section ref={section} id="dares" aria-labelledby="dares-title" className="bg-mint lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="overflow-x-clip bg-cobalt">
        <div className="dare-scene">
          <div className="dare-crop">
            <Auto sizes="(min-width: 1024px) 42rem, (min-width: 640px) 34rem, 100vw" honking={step === "picked"} className="absolute inset-x-0 bottom-0" />
          </div>
          <Plate text={line || (blank[step] ?? "")} swing={swing} painting={step === "write" && line !== ""} picked={step === "picked"} decorative={step !== "sent" && step !== "picked"} />
        </div>
      </div>

      <div className="mx-auto w-full max-w-[34rem] px-gutter pb-band pt-7 lg:mx-0 lg:self-center lg:py-16">
        <h2 ref={heading} id="dares-title" tabIndex={-1} className={cn("font-display text-cobalt shadow-none outline-none", titleSize[step] ?? "text-title")}>
          {headings[step]}
        </h2>
        {step === "locked" && <Locked onOrdered={open ? () => go("verify") : undefined} />}
        {step === "verify" && (
          <Verify
            typed={order}
            preview={preview}
            onBack={() => go("locked")}
            onPass={(passed) => {
              setOrder(passed);
              go("write");
            }}
          />
        )}
        {step === "write" && (
          <Write
            dare={dare}
            onType={(next) => {
              if (next.length > dare.length) push(75);
              setDare(next);
            }}
            onBack={() => go("verify")}
            onSend={async (website) => {
              const result = await sendDare({ ...order, text: line, website }).catch(() => ({ status: "unavailable" }) as const);
              if (result.status === "bad-input") return result.message;
              if (result.status !== "ok") return refusals[result.status].send;
              setDare(line);
              go("sent");
            }}
          />
        )}
        {step === "sent" && <Sent text={line} onBack={preview ? () => go("write") : undefined} />}
        {step === "picked" && <Picked text={line} />}
      </div>
    </section>
  );
}

/** What to say when the server says no. "send" is for a dare that was already typed. */
const refusals: Record<Refused["status"], { check: string; send: string }> = {
  "not-found": {
    check: "No order matches that number and phone. Check both, and use the phone number you ordered with.",
    send: "We could not match your order again. Go back and check it.",
  },
  "too-many": { check: "Too many tries. Wait an hour, then try again.", send: "Too many tries. Keep your line, and send it in an hour." },
  closed: { check: "The crew is not taking dares right now.", send: "The crew has just stopped taking dares." },
  "already-sent": { check: "This order has already sent its dare. Each order gets one.", send: "A dare from this order is already in. Each order gets one." },
  // The dare may have arrived all the same. A second try can never send it twice.
  unavailable: { check: "We could not check just now. Try again in a minute.", send: "We could not tell if it arrived. Send it again: it can only go in once." },
};

function Locked({ onOrdered }: { onOrdered?: () => void }) {
  return (
    <>
      <p className="mt-4 text-lead">
        Write on the back, the way trucks do. <span className="whitespace-nowrap">Pre-order</span> a box and this plate is yours for one line: a dare for the crew.
      </p>
      <p className="mt-3">A dare they pick can become a milestone or an event on the trip.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <CampaignButton href={preorderHref}>Pre-order</CampaignButton>
        {onOrdered && <CampaignButton variant="secondary" onClick={onOrdered}>I have ordered</CampaignButton>}
      </div>
      {!onOrdered && <p className="mt-5 font-bold">The dare box is not open yet.</p>}
    </>
  );
}

type Order = { order: string; phone: string };

function Verify({ typed, preview, onBack, onPass }: { typed: Order; preview: boolean; onBack: () => void; onPass: (order: Order) => void }) {
  const [errors, setErrors] = useState<Partial<Order>>({});
  const [busy, setBusy] = useState(false);

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const entered = { order: String(fields.get("order")).trim(), phone: String(fields.get("phone")).trim() };
    const show = (found: Partial<Order>) => {
      setErrors(found);
      (form.elements.namedItem(found.order ? "order" : "phone") as HTMLInputElement).focus();
    };

    const found = { order: entered.order ? undefined : "Type your order number.", phone: phoneError(entered.phone) };
    if (found.order || found.phone) return show(found);

    setErrors({});
    setBusy(true);
    const result: CheckBuyerResult = await checkBuyer(entered).catch(() => ({ status: "unavailable" }));
    if (result.status === "ok") return onPass(entered);
    setBusy(false);
    show(result.status === "bad-input" ? { [result.field]: result.message } : { order: refusals[result.status].check });
  }

  return (
    <form noValidate onSubmit={submit} className="mt-5">
      <TextField
        label="Order number"
        name="order"
        defaultValue={typed.order}
        error={errors.order}
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="next"
      />
      <TextField label="Phone number you ordered with" name="phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={typed.phone} error={errors.phone} enterKeyHint="go" className="mt-5" />
      {!preview && <p className="mt-5">We only use these two to find your order. They are never shown.</p>}
      {preview && (
        <p className="mt-5">
          <SampleTag>Sample order</SampleTag>
          <span className="mt-2 block">
            This is a preview. Use <strong>{sampleOrder}</strong> with any 10-digit Indian mobile number. Nothing you type is saved.
          </span>
        </p>
      )}
      <p role="alert" className="sr-only">{errors.order ?? errors.phone}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <CampaignButton type="submit" busy={busy}>{busy ? "Checking" : "Check my order"}</CampaignButton>
        <CampaignButton variant="secondary" onClick={onBack} disabled={busy}>Back</CampaignButton>
      </div>
    </form>
  );
}

const blankError = "The plate is still blank. Write a dare first.";
const starters = ["Learn one dance step in every city", "Finish one jelly without smiling", "हर ढाबे पर एक गाना"];

function Write({ dare, onType, onBack, onSend }: { dare: string; onType: (next: string) => void; onBack: () => void; /** Answers with what went wrong, if anything did. */ onSend: (website: string) => Promise<string | undefined> }) {
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const left = dareLimit - graphemes(dare).length;

  // When a phone keyboard comes up, the browser shows the field and nothing else. Bring the plate with it.
  useEffect(() => {
    const view = window.visualViewport;
    const follow = () => {
      if (document.activeElement !== field.current || window.innerWidth >= 1024) return;
      field.current?.closest("section")?.querySelector(".dare-plate")?.scrollIntoView();
    };
    view?.addEventListener("resize", follow);
    return () => view?.removeEventListener("resize", follow);
  }, []);

  function type(event: React.ChangeEvent<HTMLTextAreaElement>) {
    const typed = event.target.value;
    const next = toLine(typed, dareLimit);
    setError(undefined);
    // The plate is full: refuse the new letter instead of pushing the last one off the end.
    if (left === 0 && next.length >= dare.length && graphemes(typed).length > dareLimit) {
      const caret = event.target.selectionStart - (typed.length - dare.length);
      requestAnimationFrame(() => field.current?.setSelectionRange(caret, caret));
      return;
    }
    onType(next);
  }

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    let problem: string | undefined = blankError;
    if (dare.trim()) {
      setBusy(true);
      problem = await onSend(String(new FormData(event.currentTarget).get("website")));
      if (!problem) return;
      setBusy(false);
    }
    setError(problem);
    field.current?.focus();
  }

  return (
    <form noValidate onSubmit={submit} className="mt-4">
      {/* The heading right above says it to everyone else, and the field stays close to the plate. */}
      <label htmlFor={id} className="sr-only">Your dare, in one line</label>
      <textarea
        ref={field}
        id={id}
        rows={2}
        value={dare}
        readOnly={busy}
        onChange={type}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          event.currentTarget.form?.requestSubmit();
        }}
        // Only stops a flood of stacked accents. The real limit counts letters.
        maxLength={dareLimit * 6}
        enterKeyHint="send"
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-count ${id}-note`}
        className={cn("dare-field field-sizing-content block min-h-20 w-full resize-none rounded-control border-2 border-cobalt-deep bg-white px-4 py-3 text-lead", error && "border-rani-deep")}
      />
      <div className="mt-2 flex items-baseline justify-between gap-4">
        <p id={`${id}-note`} className={cn("text-small", error && "font-bold text-rani-deep")}>
          {error ?? "One line. The auto is parked for every dare."}
        </p>
        <span id={`${id}-count`} className="whitespace-nowrap font-semibold tabular-nums">{left} left</span>
      </div>
      <p role="alert" className="sr-only">{error}</p>
      {/* Only bots fill this in. */}
      <input name="website" autoComplete="off" tabIndex={-1} aria-hidden className="hidden" />
      <p role="status" className="sr-only">{[20, 10, 0].includes(left) && `${left} letters left`}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <CampaignButton type="submit" busy={busy}>{busy ? "Sending" : "Send my dare"}</CampaignButton>
        <CampaignButton variant="secondary" onClick={onBack} disabled={busy}>Back</CampaignButton>
      </div>
      {!dare && (
        <div className="mt-7">
          <p className="font-bold">Stuck? Start with one of these</p>
          <ul className="mt-2 flex flex-col items-start gap-2">
            {starters.map((starter) => (
              <li key={starter}>
                <button
                  type="button"
                  lang={/[a-z]/.test(starter) ? undefined : "hi"}
                  onClick={() => {
                    onType(starter);
                    field.current?.focus();
                  }}
                  className="min-h-11 rounded-control bg-sky px-4 py-2 text-left font-semibold transition-[background-color,scale] duration-150 ease-road hover:bg-white active:scale-[0.97]"
                >
                  {starter}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}

/** `onBack` is only for previews: a dare that was really sent cannot be changed. */
function Sent({ text, onBack }: { text: string; onBack?: () => void }) {
  return (
    <>
      <p className="mt-4 text-lead">Every dare is read before it goes on the wall.</p>
      <p className="mt-3">
        {onBack ? "This is a preview, so yours has not been sent anywhere." : "Yours is with the crew now."} The picture is yours to keep: it shows how your line would look on the auto.
      </p>
      <Share text={text} />
      {onBack && <CampaignButton variant="secondary" size="compact" onClick={onBack} className="mt-3">Change my line</CampaignButton>}
    </>
  );
}

function Picked({ text }: { text: string }) {
  return (
    <>
      <p className="mt-4 text-lead">It goes up on the dare wall. From there it can become one of two things.</p>
      <dl className="mt-5 grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-3">
        <dt><Badge tone="brand">Milestone</Badge></dt>
        <dd>The crew does it when orders reach a number.</dd>
        <dt><Badge tone="brand">Event</Badge></dt>
        <dd>The crew does it at a stop on the way to Kanyakumari.</dd>
      </dl>
      <Share text={text} picked />
    </>
  );
}
