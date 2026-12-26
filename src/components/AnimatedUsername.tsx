import { ReactNode } from "react";
import { useBadges } from "@/lib/session";

interface AnimatedUsernameProps {
  userId?: string | null;
  children: ReactNode;
}

export const AnimatedUsername = ({ userId, children }: AnimatedUsernameProps) => {
  const shouldAnimate = useBadges(userId)?.has_animated_name;

  if (!shouldAnimate) {
    return <>{children}</>;
  }

  return (
    <span className="animated-premium-username">
      {children}
    </span>
  );
};
