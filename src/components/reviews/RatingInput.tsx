"use client";

import { useState } from "react";
import { Star } from "lucide-react";

export default function RatingInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <div className="flex flex-wrap items-center gap-1" role="radiogroup" aria-label="Sua nota">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} ${n === 1 ? "estrela" : "estrelas"}`}
          onClick={() => onChange(n)}
          onMouseEnter={() => setHover(n)}
          onMouseLeave={() => setHover(0)}
          className="cursor-pointer p-0.5"
        >
          <Star
            size={26}
            strokeWidth={1.5}
            className={n <= shown ? "text-neon" : "text-neutral-600"}
            fill={n <= shown ? "currentColor" : "none"}
          />
        </button>
      ))}
      <span className="ml-2 text-sm text-neutral-400">
        {value > 0 ? `${value}/5` : "Escolha uma nota"}
      </span>
    </div>
  );
}
