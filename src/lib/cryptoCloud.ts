import { supabase } from "@/integrations/supabase/client";
import { withCryptoTimeout } from "@/lib/cryptoLoading";
import { sessionToken } from "@/lib/session";

export type CryptoCloudStatus = "loading" | "ready" | "error" | "local";
export type CryptoCloudAction = "buy" | "sell" | "create" | "tick" | "reset";

export interface CryptoCloudResponse<T> {
  state: T;
  revision: number;
  balance: string;
  conflict?: boolean;
  result?: {
    cost?: string;
    value?: string;
    profit?: string;
    cryptoId?: string;
    buyPercentage?: number;
    spike?: { id: string; name: string; multiplier: number } | null;
    surge?: { name: string; change: number } | null;
    eventEnded?: boolean;
  };
}

const readInvokeError = async (error: unknown): Promise<Error> => {
  if (error && typeof error === "object" && "context" in error) {
    const context = (error as { context?: unknown }).context;
    if (context instanceof Response) {
      try {
        const body = await context.clone().json() as { error?: string };
        if (body.error) return new Error(body.error);
      } catch {
        // Keep the original invocation error when the response has no JSON body.
      }
    }
  }
  return error instanceof Error ? error : new Error("Crypto cloud request failed");
};

const invoke = async <T>(body: Record<string, unknown>): Promise<CryptoCloudResponse<T>> => {
  try {
    const { data, error } = await withCryptoTimeout((signal) =>
      supabase.functions.invoke("crypto-game", { body, signal })
    );
    if (error) throw await readInvokeError(error);
    if (!data || typeof data !== "object" || !("state" in data)) {
      throw new Error("Invalid Crypto cloud response");
    }
    return data as CryptoCloudResponse<T>;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("החיבור לשמירת הקריפטו לקח יותר מדי זמן. נסה שוב.");
    }
    throw error;
  }
};

// The private session decides whose profile this is; the code only keys the local loading state.
export const loadCryptoCloud = <T>(_code: string) => invoke<T>({ operation: "load", session: sessionToken() });

export const applyCryptoCloudAction = <T>(
  _code: string,
  action: CryptoCloudAction,
  payload: Record<string, unknown>,
  expectedRevision: number,
) => invoke<T>({
  operation: "action",
  session: sessionToken(),
  action,
  payload,
  expectedRevision,
  requestId: crypto.randomUUID(),
});
