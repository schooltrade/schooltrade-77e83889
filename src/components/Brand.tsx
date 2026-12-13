import { useId } from "react";
import { cn } from "@/lib/utils";

interface BrandProps {
  className?: string;
  iconClassName?: string;
  wordmarkClassName?: string;
  showWordmark?: boolean;
}

export function BrandMark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const blue = `brand-blue-${id}`;
  const cyan = `brand-cyan-${id}`;

  return (
    <svg viewBox="0 0 64 64" className={cn("h-10 w-10", className)} role="img" aria-label="SchoolTrade">
      <defs>
        <linearGradient id={blue} x1="8" y1="8" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="hsl(var(--brand-sky))" />
          <stop offset="0.52" stopColor="hsl(var(--primary))" />
          <stop offset="1" stopColor="hsl(var(--brand-deep))" />
        </linearGradient>
        <linearGradient id={cyan} x1="32" y1="24" x2="32" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="hsl(var(--brand-sky))" />
          <stop offset="1" stopColor="hsl(var(--primary))" />
        </linearGradient>
      </defs>
      <path d="M32 5 58 15 32 26 6 15 32 5Z" fill={`url(#${blue})`} />
      <path d="m6 15 26 11 26-11-26-4L6 15Z" fill="hsl(var(--foreground) / .16)" />
      <path d="M51 19v12c0 3-2 5-5 5" fill="none" stroke={`url(#${blue})`} strokeWidth="3" strokeLinecap="round" />
      <path d="M13 25v10c7-1 13 1 19 5V28c-6-3-12-4-19-3Zm38 0v10c-7-1-13 1-19 5V28c6-3 12-4 19-3Z" fill={`url(#${blue})`} />
      <path d="M7 34c9-2 18 1 25 7v17c-7-6-16-9-25-7V34Zm50 0c-9-2-18 1-25 7v17c7-6 16-9 25-7V34Z" fill={`url(#${cyan})`} />
      <path d="M32 41v17" stroke="hsl(var(--foreground) / .72)" strokeWidth="2" strokeLinecap="round" />
      <path d="M13 40c5 0 9 1 13 3M13 46c5 0 9 1 13 3m25-9c-5 0-9 1-13 3m13 3c-5 0-9 1-13 3" fill="none" stroke="hsl(var(--foreground) / .7)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function Brand({ className, iconClassName, wordmarkClassName, showWordmark = true }: BrandProps) {
  return (
    <span className={cn("inline-flex items-center gap-3", className)} dir="ltr">
      <BrandMark className={iconClassName} />
      {showWordmark && (
        <span className={cn("brand-wordmark text-xl font-bold tracking-[-0.035em] text-foreground", wordmarkClassName)}>
          School<span className="text-primary">Trade</span>
        </span>
      )}
    </span>
  );
}
