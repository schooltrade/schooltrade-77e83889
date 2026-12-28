import { sessionToken } from "@/lib/session";
import { supabase } from "@/integrations/supabase/client";

export class BooksApiError extends Error { status?: number; constructor(m: string, s?: number) { super(m); this.status = s; } }

/** Calls the library service; the server resolves the reader from its existing private session. */
export async function booksApi<T = any>(code: string, action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke("books-api", { headers: { "x-schooltrade-session": sessionToken() }, body: { ...payload, action } });
  if (error) {
    let message = "החיבור לספרייה נכשל. בדקו את האינטרנט ונסו שוב.";
    let status: number | undefined;
    const ctx = (error as { context?: Response }).context;
    if (ctx instanceof Response) {
      status = ctx.status;
      try { const b = await ctx.clone().json(); if (b?.error) message = b.error; } catch { /* keep default */ }
    }
    throw new BooksApiError(message, status);
  }
  if (data?.error) throw new BooksApiError(data.error);
  return data as T;
}
