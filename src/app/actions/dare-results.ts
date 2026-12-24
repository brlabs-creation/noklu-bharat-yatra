/** `preview: true` means nothing was checked against a real order, or sent. The page has to say so. */
export type Ok = { status: "ok"; preview?: true };

/** `message` is ready to show beside the field. */
export type BadInput<Field extends string> = { status: "bad-input"; field: Field; message: string };

export type Refused = {
  status:
    /** No order with that number and that phone. Which one was wrong is never said. */
    | "not-found"
    /** Too many failed tries from this address, or for this order. It opens again within the hour. */
    | "too-many"
    /** NoKlu is not taking dares now. */
    | "closed"
    /** This order has already sent its one dare. */
    | "already-sent"
    /** No answer. After sendDare the dare may or may not have arrived, so do not say it was lost. Trying again cannot send it twice. */
    | "unavailable";
};

export type CheckBuyerResult = Ok | Refused | BadInput<"order" | "phone">;
export type SendDareResult = Ok | Refused | BadInput<"order" | "phone" | "text" | "website">;
