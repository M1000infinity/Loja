import { Package } from "lucide-react";

/** Imagem do produto ou placeholder elegante quando não houver URL. */
export default function ProductImage({
  src,
  alt,
  className = "",
  iconSize = 40,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  iconSize?: number;
}) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={`h-full w-full object-cover ${className}`} loading="lazy" />;
  }
  return (
    <div
      className={`flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_50%_40%,rgba(216,162,74,0.12),transparent_60%)] text-neutral-700 ${className}`}
      role="img"
      aria-label={alt}
    >
      <Package size={iconSize} strokeWidth={1.25} />
    </div>
  );
}
