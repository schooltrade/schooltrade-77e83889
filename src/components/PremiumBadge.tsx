import { Badge } from "@/components/ui/badge";

interface PremiumBadgeProps {
  userCode: string;
}

const PREMIUM_BADGE_CODES = ["161221063", "752025692"];

export const PremiumBadge = ({ userCode }: PremiumBadgeProps) => {
  const showBadge = PREMIUM_BADGE_CODES.includes(userCode);

  if (!showBadge) return null;

  return (
    <Badge className="mr-1.5 border border-primary/25 bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary shadow-sm">
      חבר מועדון
    </Badge>
  );
};
