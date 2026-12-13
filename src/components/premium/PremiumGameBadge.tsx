import { Crown, Sparkles } from "lucide-react";
import { isPremiumUser } from "@/lib/premium";

interface PremiumGameBadgeProps { userCode: string }

export const PremiumGameBadge = ({ userCode }: PremiumGameBadgeProps) => {
  if (!isPremiumUser(userCode)) return null;
  return (
    <div className="relative mb-4 overflow-hidden rounded-2xl border border-primary/25 bg-primary/5 p-3">
      <div className="premium-sparkle-bg pointer-events-none absolute inset-0" />
      <div className="relative z-10 flex items-center justify-center gap-2 text-primary">
        <Crown className="h-5 w-5" strokeWidth={1.6} />
        <span className="premium-text-glow text-sm font-bold">חבר מועדון — תגמול כפול</span>
        <Sparkles className="h-4 w-4" strokeWidth={1.6} />
      </div>
    </div>
  );
};
