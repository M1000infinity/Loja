import { useId } from "react";

const FINISH = {
  bronze: { top: "#f5bf74", mid: "#b56a2f", dark: "#603317", shadow: "#351b0e" },
  silver: { top: "#f6f7fa", mid: "#9da8b8", dark: "#526173", shadow: "#273343" },
  gold: { top: "#fff0a3", mid: "#d99b21", dark: "#875310", shadow: "#412509" },
  jewel: { top: "#b0fff3", mid: "#24b7a5", dark: "#126e72", shadow: "#073b45" },
} as const;

/** Baú ilustrado próprio: o gradiente dá profundidade sem baixar imagens externas. */
export default function TreasureChest({ tone = "gold", opened = false, className = "" }: { tone?: keyof typeof FINISH; opened?: boolean; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const colors = FINISH[tone];
  return (
    <svg viewBox="0 0 160 144" role="img" aria-label={`${tone === "bronze" ? "Baú de bronze" : tone === "silver" ? "Baú de prata" : tone === "gold" ? "Baú de ouro" : "Baú surpresa"}${opened ? " aberto" : " fechado"}`} className={`treasure-chest ${opened ? "treasure-chest-open" : ""} ${className}`} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="1" y2="1"><stop stopColor={colors.top}/><stop offset=".42" stopColor={colors.mid}/><stop offset="1" stopColor={colors.dark}/></linearGradient>
        <linearGradient id={`${uid}-lid`} x1="0" y1="0" x2="0" y2="1"><stop stopColor={colors.top}/><stop offset="1" stopColor={colors.mid}/></linearGradient>
        <linearGradient id={`${uid}-metal`} x1="0" y1="0" x2="1" y2="0"><stop stopColor="#fff6cf"/><stop offset=".45" stopColor={colors.top}/><stop offset="1" stopColor={colors.dark}/></linearGradient>
        <filter id={`${uid}-glow`} x="-70%" y="-70%" width="240%" height="240%"><feGaussianBlur stdDeviation="5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <ellipse cx="80" cy="127" rx="54" ry="9" fill={colors.shadow} opacity=".6"/>
      {opened && <g className="chest-sparkles" fill="#fff3b0" filter={`url(#${uid}-glow)`}><path d="M37 26v12m-6-6h12M118 15v10m-5-5h10M132 43v8m-4-4h8" stroke="#fff3b0" strokeWidth="2.5" strokeLinecap="round" fill="none"/><circle cx="27" cy="53" r="2"/><circle cx="137" cy="26" r="2"/></g>}
      {opened && <path className="chest-light" d="M54 63 80 38l26 25-12 18H66z" fill="#fff1a4" opacity=".35" filter={`url(#${uid}-glow)`}/>}
      <g className="chest-lid">
        {opened ? <path d="M41 53 53 25q27-16 54 0l12 28-15 10H56z" fill={`url(#${uid}-lid)`} stroke={colors.shadow} strokeWidth="3" strokeLinejoin="round"/> : <path d="M36 62 43 36q37-23 74 0l7 26-13 9H49z" fill={`url(#${uid}-lid)`} stroke={colors.shadow} strokeWidth="3" strokeLinejoin="round"/>}
        <path d={opened ? "M54 29q26-15 52 0" : "M45 39q35-21 70 0"} fill="none" stroke="#fff3d0" strokeWidth="3" opacity=".75" strokeLinecap="round"/>
        <path d={opened ? "M60 32v25m40-25v25" : "M49 43v22m62-22v22"} stroke={`url(#${uid}-metal)`} strokeWidth="8"/>
      </g>
      <path d="M34 61q0-5 6-5h80q6 0 6 5v49q0 8-8 8H42q-8 0-8-8z" fill={`url(#${uid}-body)`} stroke={colors.shadow} strokeWidth="3"/>
      <path d="M46 64v51m68-51v51" stroke={`url(#${uid}-metal)`} strokeWidth="9"/>
      <path d="M39 74h82m-82 27h82" stroke={colors.shadow} strokeWidth="4" opacity=".75"/>
      <path d="M39 75h82" stroke="#fff3d0" strokeWidth="2" opacity=".7"/>
      <path d="M67 66h26v35H67z" rx="6" fill={`url(#${uid}-metal)`} stroke={colors.shadow} strokeWidth="3"/>
      <path d="M80 77c-5-7-12 1 0 9 12-8 5-16 0-9z" fill={colors.shadow}/>
      <path d="M48 116h64" stroke="#fff4d6" strokeWidth="2" opacity=".55"/>
    </svg>
  );
}
