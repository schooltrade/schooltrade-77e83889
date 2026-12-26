import { Badge } from "@/components/ui/badge";
import { useBadges } from "@/lib/session";

interface PremiumBadgeProps {
  userId?: string | null;
}

export const PremiumBadge = ({ userId }: PremiumBadgeProps) => {
  const showBadge = useBadges(userId)?.has_club_badge;

  if (!showBadge) return null;

  return (
    <Badge className="mr-1.5 border border-primary/25 bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary shadow-sm">
      חבר מועדון
    </Badge>
  );
};
