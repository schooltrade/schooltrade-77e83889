import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Check } from "lucide-react";
import { useBadges } from "@/lib/session";

interface VerifiedBadgeProps {
  userId?: string | null;
}

export const VerifiedBadge = ({ userId }: VerifiedBadgeProps) => {
  const isVerified = useBadges(userId)?.is_verified;

  if (!isVerified) return null;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex items-center justify-center ml-1">
            <span className="relative inline-flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Check className="h-2.5 w-2.5" strokeWidth={3} />
            </span>
          </span>
        </TooltipTrigger>
        <TooltipContent>
          <p>חשבון מאומת</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
