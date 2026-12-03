"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const subscribe = () => () => {};

export default function AgeGate() {
  const [dismissed, setDismissed] = useState(false);

  // Lê o localStorage sem setState em efeito (evita render em cascata).
  const accepted = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem("ageOk") === "1",
    () => true,
  );
  const show = !accepted && !dismissed;

  useEffect(() => {
    document.body.style.overflow = show ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [show]);

  if (!show) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="age-title"
      className="animate-fade-in fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4 backdrop-blur"
    >
      <div className="animate-pop-in w-full max-w-sm rounded-2xl border border-line bg-surface p-8 text-center">
        <h2 id="age-title" className="text-xl font-bold">
          Você tem 18 anos ou mais?
        </h2>
        <div className="mt-6 flex gap-3">
          <button
            className="btn flex-1"
            onClick={() => {
              localStorage.setItem("ageOk", "1");
              setDismissed(true);
            }}
          >
            Sim
          </button>
          <button
            className="btn btn-ghost flex-1"
            onClick={() => {
              window.location.href = "https://www.google.com";
            }}
          >
            Não
          </button>
        </div>
      </div>
    </div>
  );
}