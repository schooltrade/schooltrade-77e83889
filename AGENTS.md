# Project rules

- Parse content-filter results through `src/lib/moderationResult.ts`; failed requests, invalid responses and backend rejections must not authorize publication. The pure decision module keeps this security boundary directly testable.
- Route all registered users to the existing PrivateChats implementation, including the legacy LimitedChatTab entry point; keep UI access/history rules in chatAccess, which is not a substitute for server authorization.
- Keep messenger presentation in MessengerPanels and backend interaction in the existing PrivateChats; merge message history and realtime events by ID through messengerState to prevent duplicate timeline entries.- Chat media (photos, video, voice) is uploaded, opened and deleted only via the `chat-media` edge function, which checks conversation membership; the `chat-photos` bucket has no browser policies. Keeps media limited to the participants of the signed-in session.

- Open chats use one cleaned-up data-free broadcast channel and targeted participant-checked reads; never toggle initial loading during updates, so media players and composer stay mounted.
- Listen-once recipient URLs require an atomic backend reservation; completion carries its token, and normal voice never reserves. This serializes concurrent devices without consuming failed starts.
- Crypto Game progress lives only in `crypto_game_states`, keyed by `users.id` resolved server-side from the session token in the `crypto-game` function; the browser never stores or uploads progress. One source of truth across devices.

- Extend the existing Books tab with modules under src/components/books and shared pure book helpers under supabase/functions/_shared; keep catalog-only titles distinct from readable text to avoid unauthorized copies.
- Library private reads and writes resolve a verified account ID server-side, never a supplied code; keep these features on hold while code-only sign-in remains unchanged.
- Chat media focus lives in mediaFocus; optional UI sounds must check it before creating audio contexts, so playback keeps focus.
- Identity is the server-issued session token, never a supplied personal code: `sign_in`/`sign_up` issue it, database calls send it with `withSession` (`src/lib/session.ts`), RLS and functions resolve it with `app_user_id()`/`app_require_self()`, and edge functions with `_shared/session.ts`. A code from the browser can be anyone's.
- Personal codes are the sign-in secret: never select, return, log or hard-code them for anyone but their owner or an admin; reference people by `users.id` and keep special account markers as `users` columns. New tables with a code column get column-level grants without it.
- Coin amounts are computed by the server (`keif_status`/`keif_convert_points`), never sent by the browser; browser-played games can only claim up to a daily limit because their play is not verifiable.
