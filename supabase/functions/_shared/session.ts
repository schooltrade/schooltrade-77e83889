// Resolves the signed-in account from the private session token. A supplied personal code is never trusted.
export type SessionUser = { id: string; code: string; name: string };

export async function sessionUser(
  // deno-lint-ignore no-explicit-any
  db: any,
  token: unknown,
): Promise<SessionUser | null> {
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) return null;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const { data, error } = await db.from("app_sessions").select("users!inner(id,code,name)")
    .eq("token_hash", hash).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (error) throw error;
  return (data?.users as SessionUser | undefined) ?? null;
}
