export interface MessagingAccount {
  code: string;
  isPremium?: boolean;
}

export function canUseMessaging(account: MessagingAccount | null): boolean {
  return Boolean(account?.code.trim());
}
