"use client";

import { useRouter } from "next/navigation";

type Option = { value: string; label: string; href: string };

/** Select que navega (server-driven): o estado vive na URL. */
export default function SelectNav({
  label,
  value,
  options,
}: {
  label: string;
  value: string;
  options: Option[];
}) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-sm text-neutral-400">
      <span className="hidden sm:inline">{label}</span>
      <select
        className="input !w-auto !py-1.5 cursor-pointer"
        value={value}
        aria-label={label}
        onChange={(e) => {
          const o = options.find((x) => x.value === e.target.value);
          if (o) router.push(o.href);
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
