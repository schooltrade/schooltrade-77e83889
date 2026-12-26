import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";

// The server issues this private token after checking the school code and the personal code.
// Every request that acts for an account carries it; the server never trusts a code sent by the browser.
const TOKEN_KEY = "schooltradeSession";
const SCHOOL_KEY = "schoolCode";
const HEADER = "x-schooltrade-session";

export interface Account {
  id: string;
  code: string;
  name: string;
  isPremium: boolean;
  isVerified: boolean;
  hasAnimatedName: boolean;
  hasClubBadge: boolean;
  isCryptoCreator: boolean;
  isNewsPublisher: boolean;
  isAdmin: boolean;
}

let account: Account | null = null;
const listeners = new Set<() => void>();
const setAccount = (next: Account | null) => { account = next; listeners.forEach((l) => l()); };

export const getAccount = () => account;
export const useAccount = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, getAccount);

export const sessionToken = () => sessionStorage.getItem(TOKEN_KEY) || "";
export const getSchoolCode = () => sessionStorage.getItem(SCHOOL_KEY) || "";
export const setSchoolCode = (code: string) => sessionStorage.setItem(SCHOOL_KEY, code);

/** Sends the private session with a database request. */
export const withSession = <T extends { setHeader(name: string, value: string): unknown }>(request: T): T => {
  const token = sessionToken();
  if (token) request.setHeader(HEADER, token);
  return request;
};

const clear = () => {
  // userCode/userName/userRole are what older versions stored.
  [TOKEN_KEY, "userCode", "userName", "userRole"].forEach((key) => sessionStorage.removeItem(key));
  setAccount(null);
};

const begin = (data: unknown): Account | null => {
  const result = data as { token: string; account: Account } | null;
  if (!result?.token || !result.account) return null;
  sessionStorage.setItem(TOKEN_KEY, result.token);
  setAccount(result.account);
  return result.account;
};

/** Resolves to null when the personal code is unknown. */
export const signIn = async (code: string) => {
  const { data, error } = await supabase.rpc("sign_in", { _school_code: getSchoolCode(), _code: code });
  if (error) throw error;
  return begin(data);
};

export const signUp = async (name: string) => {
  const { data, error } = await supabase.rpc("sign_up", { _school_code: getSchoolCode(), _name: name });
  if (error) throw error;
  return begin(data);
};

/** Restores the signed-in account after a reload; an ended session signs out. */
export const restoreSession = async () => {
  if (!sessionToken()) { clear(); return null; }
  const { data, error } = await withSession(supabase.rpc("my_account"));
  if (error) throw error;
  if (!data) { clear(); return null; }
  setAccount(data as unknown as Account);
  return account;
};

export const signOut = () => {
  const request = withSession(supabase.rpc("sign_out"));
  clear();
  void request.then(() => undefined);
};

type Badges = { is_verified: boolean; has_animated_name: boolean; has_club_badge: boolean };
let badges: Map<string, Badges> | null = null;
let loading = false;
const badgeListeners = new Set<() => void>();
const loadBadges = async () => {
  if (badges || loading || !sessionToken()) return;
  loading = true;
  const { data } = await withSession(supabase.rpc("user_badges"));
  loading = false;
  if (!data) return;
  badges = new Map(data.map(({ id, ...flags }) => [id, flags]));
  badgeListeners.forEach((l) => l());
};
/** Special markers (verified, animated name, club badge) for an account ID. */
export const useBadges = (userId?: string | null): Badges | undefined => {
  const all = useSyncExternalStore((l) => { badgeListeners.add(l); void loadBadges(); return () => { badgeListeners.delete(l); }; }, () => badges);
  return userId ? all?.get(userId) : undefined;
};
