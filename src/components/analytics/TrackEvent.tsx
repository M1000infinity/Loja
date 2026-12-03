"use client";

import { useEffect, useRef } from "react";
import { track } from "./track";

type EventName = "view_item" | "add_to_cart" | "begin_checkout" | "whatsapp_click";

export default function TrackEvent({
  type,
  productId,
}: {
  type: EventName;
  productId?: string;
}) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    track(type, productId);
  }, [type, productId]);
  return null;
}
