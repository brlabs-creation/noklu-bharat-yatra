"use client";

import Image from "next/image";
import { useEffect, useImperativeHandle, useRef } from "react";
import type { Product } from "@/content/campaign";
import { createJelly } from "./pack-jelly";

export type PouchHandle = { poke: () => void };

type PackPouchProps = {
  product: Product;
  open: boolean;
  /** Id of the details it opens. */
  controls: string;
  onPress: () => void;
  ref: React.Ref<PouchHandle>;
};

/** The packshot, as a button that gives under your finger. */
export function PackPouch({ product, open, controls, onPress, ref }: PackPouchProps) {
  const { photo } = product;
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const jelly = useRef<ReturnType<typeof createJelly>>(null);

  // `offsetX` is measured inside the button, so it follows the pouch when that lies on its side.
  const across = (e: React.PointerEvent<HTMLElement>) => e.nativeEvent.offsetX / e.currentTarget.offsetWidth;

  useEffect(() => {
    jelly.current = createJelly(canvas.current!, image.current!);
    return () => jelly.current?.stop();
  }, []);

  useImperativeHandle(ref, () => ({ poke: () => jelly.current?.poke() }), []);

  return (
    <button
      type="button"
      aria-label={`What’s inside ${product.name}`}
      aria-expanded={open}
      aria-controls={controls}
      onPointerDown={(e) => e.button === 0 && jelly.current?.press(across(e), e.nativeEvent.offsetY / e.currentTarget.offsetHeight)}
      onPointerMove={(e) => jelly.current?.drag(across(e))}
      onPointerUp={() => jelly.current?.release()}
      onPointerCancel={() => jelly.current?.release()}
      onPointerLeave={() => jelly.current?.release()}
      onClick={(e) => {
        // No finger was down, so this came from a keyboard or a screen reader.
        if (e.detail === 0) jelly.current?.poke();
        onPress();
      }}
      className="pack-pouch block w-full cursor-pointer touch-pan-y select-none rounded-control *:pointer-events-none"
    >
      <canvas ref={canvas} hidden aria-hidden className="pack-canvas" />
      <Image
        ref={image}
        src={photo.src}
        alt=""
        width={photo.width}
        height={photo.height}
        sizes="(min-width: 1024px) 24rem, (min-width: 640px) 15rem, 42vw"
        className="h-auto w-full"
      />
    </button>
  );
}
