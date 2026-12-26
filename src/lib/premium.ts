import { useAccount } from "@/lib/session";

/** Club membership comes from the server with the signed-in account. */
export const useIsPremium = () => useAccount()?.isPremium ?? false;
