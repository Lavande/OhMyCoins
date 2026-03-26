type LogoMarkProps = {
  className?: string;
  /** Shapes tuned for terracotta / warm backgrounds */
  variant?: "onBrand" | "neutral";
};

/**
 * Flat wordless mark: stacked rounded layers = aggregated portfolio view.
 * No currency glyphs — abstract allocation / depth.
 */
export default function LogoMark({
  className = "h-5 w-5",
  variant = "onBrand",
}: LogoMarkProps) {
  const top = variant === "onBrand" ? "rgba(255,255,255,0.78)" : "#5E9A7D";
  const mid = variant === "onBrand" ? "rgba(255,255,255,0.9)" : "#81B29A";
  const bot = variant === "onBrand" ? "#FFFFFF" : "#E07A5F";

  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <rect x="4" y="5" width="10" height="4.5" rx="2.25" fill={top} />
      <rect x="4" y="10.75" width="14" height="4.5" rx="2.25" fill={mid} />
      <rect x="4" y="16.5" width="18" height="4.5" rx="2.25" fill={bot} />
    </svg>
  );
}
