"use client";

import { createContext, use, useState } from "react";

type Cart = { boxes: number; setBoxes: (boxes: number) => void };

const CartContext = createContext<Cart | null>(null);

/** One product, so the cart is a number of boxes. It lives on this page only: checkout belongs to the shop. */
export function CartProvider({ initial = 0, children }: { initial?: number; children: React.ReactNode }) {
  const [boxes, setBoxes] = useState(initial);
  return <CartContext value={{ boxes, setBoxes }}>{children}</CartContext>;
}

export function useCart() {
  const cart = use(CartContext);
  if (!cart) throw new Error("useCart needs a CartProvider above it");
  return cart;
}
