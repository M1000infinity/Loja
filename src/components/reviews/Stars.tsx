import { Star } from "lucide-react";

function Row({ size, className }: { size: number; className: string }) {
  return (
    <span className={`flex ${className}`} aria-hidden="true">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} size={size} fill="currentColor" strokeWidth={1.5} />
      ))}
    </span>
  );
}

/** Estrelas com preenchimento proporcional à média (0 a 5). */
export default function Stars({ value, size = 15 }: { value: number; size?: number }) {
  const pct = Math.max(0, Math.min(100, (value / 5) * 100));
  return (
    <span
      className="relative inline-flex shrink-0"
      style={{ width: size * 5 }}
      role="img"
      aria-label={`${value.toFixed(1)} de 5 estrelas`}
    >
      <Row size={size} className="text-neutral-700" />
      <span className="absolute inset-0 overflow-hidden" style={{ width: `${pct}%` }}>
        <Row size={size} className="text-neon" />
      </span>
    </span>
  );
}
