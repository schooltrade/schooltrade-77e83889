-- ---------- Sessions ----------
CREATE TABLE public.app_sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '30 days'
);
CREATE INDEX app_sessions_user_id_idx ON public.app_sessions(user_id);
ALTER TABLE public.app_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_sessions FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.app_sessions TO service_role;

-- Account markers that used to be hard-coded lists of personal codes in the browser bundle.
ALTER TABLE public.users
  ADD COLUMN is_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN has_animated_name boolean NOT NULL DEFAULT false,
  ADD COLUMN has_club_badge boolean NOT NULL DEFAULT false,
  ADD COLUMN is_crypto_creator boolean NOT NULL DEFAULT false,
  ADD COLUMN is_news_publisher boolean NOT NULL DEFAULT false;

-- Identity of the caller: resolved only from the session token header, never from a supplied code.
CREATE FUNCTION public.app_user_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, extensions AS $$
  SELECT s.user_id FROM public.app_sessions s
  WHERE s.token_hash = encode(extensions.digest(
      NULLIF(current_setting('request.headers', true), '')::json->>'x-schooltrade-session', 'sha256'), 'hex')
    AND s.expires_at > now()
$$;
CREATE FUNCTION public.app_user_code() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT code FROM public.users WHERE id = public.app_user_id()
$$;
CREATE FUNCTION public.app_user_is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_code = public.app_user_code() AND role = 'admin')
$$;
CREATE FUNCTION public.app_user_is_publisher() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT is_news_publisher FROM public.users WHERE id = public.app_user_id()), false)
$$;
-- Every action that names an account must name the signed-in one.
CREATE FUNCTION public.app_require_self(_code text) RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _code IS NULL OR public.app_user_code() IS DISTINCT FROM _code THEN
    RAISE EXCEPTION 'יש להתחבר מחדש' USING errcode = '42501';
  END IF;
END $$;
CREATE FUNCTION public.app_require_user() RETURNS public.users
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE u public.users;
BEGIN
  SELECT * INTO u FROM public.users WHERE id = public.app_user_id();
  IF u.id IS NULL THEN RAISE EXCEPTION 'יש להתחבר מחדש' USING errcode = '42501'; END IF;
  RETURN u;
END $$;

CREATE FUNCTION public._account_json(_user uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object('id', u.id, 'code', u.code, 'name', u.name,
    'isPremium', COALESCE(u.is_premium, false), 'isVerified', u.is_verified, 'hasAnimatedName', u.has_animated_name,
    'hasClubBadge', u.has_club_badge, 'isCryptoCreator', u.is_crypto_creator, 'isNewsPublisher', u.is_news_publisher,
    'isAdmin', EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_code = u.code AND r.role = 'admin'))
  FROM public.users u WHERE u.id = _user
$$;
CREATE FUNCTION public._start_session(_user uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE t text := encode(extensions.gen_random_bytes(32), 'hex');
BEGIN
  DELETE FROM public.app_sessions WHERE user_id = _user AND expires_at < now();
  INSERT INTO public.app_sessions(token_hash, user_id) VALUES (encode(extensions.digest(t, 'sha256'), 'hex'), _user);
  RETURN jsonb_build_object('token', t, 'account', public._account_json(_user));
END $$;

-- Sign-in keeps the same two codes people already type: the school code, then the personal code.
CREATE FUNCTION public.sign_in(_school_code text, _code text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid;
BEGIN
  IF NOT COALESCE(public.verify_school_code(_school_code), false) THEN RAISE EXCEPTION 'קוד בית הספר שגוי' USING errcode = '28000'; END IF;
  SELECT id INTO uid FROM public.users WHERE code = _code;
  IF uid IS NULL THEN RETURN NULL; END IF;
  PERFORM public.expire_old_subscriptions();
  RETURN public._start_session(uid);
END $$;
CREATE FUNCTION public.sign_up(_school_code text, _name text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE n text := btrim(COALESCE(_name, '')); c text; uid uuid;
BEGIN
  IF NOT COALESCE(public.verify_school_code(_school_code), false) THEN RAISE EXCEPTION 'קוד בית הספר שגוי' USING errcode = '28000'; END IF;
  IF length(n) < 2 OR length(n) > 50 THEN RAISE EXCEPTION 'השם חייב להכיל בין 2 ל־50 תווים' USING errcode = '22023'; END IF;
  LOOP
    c := (100000000 + (('x' || encode(extensions.gen_random_bytes(8), 'hex'))::bit(64)::bigint & 9223372036854775807) % 900000000)::text;
    INSERT INTO public.users(code, name, role) VALUES (c, n, 'user') ON CONFLICT (code) DO NOTHING RETURNING id INTO uid;
    EXIT WHEN uid IS NOT NULL;
  END LOOP;
  RETURN public._start_session(uid);
END $$;
CREATE FUNCTION public.sign_out() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, extensions AS $$
  DELETE FROM public.app_sessions WHERE token_hash = encode(extensions.digest(
    NULLIF(current_setting('request.headers', true), '')::json->>'x-schooltrade-session', 'sha256'), 'hex')
$$;
CREATE FUNCTION public.my_account() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT public._account_json(public.app_user_id()) $$;

-- People are identified to each other by public account ID, never by personal code.
CREATE FUNCTION public.user_directory() RETURNS TABLE(id uuid, name text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE me public.users := public.app_require_user();
BEGIN RETURN QUERY SELECT u.id, u.name FROM public.users u WHERE u.id <> me.id ORDER BY u.name; END $$;
CREATE FUNCTION public.user_badges() RETURNS TABLE(id uuid, is_verified boolean, has_animated_name boolean, has_club_badge boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.id, u.is_verified, u.has_animated_name, u.has_club_badge FROM public.users u
  WHERE public.app_user_id() IS NOT NULL AND (u.is_verified OR u.has_animated_name OR u.has_club_badge)
$$;
CREATE FUNCTION public.shop_equipped_skin_of(_user_id uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT us.skin_id FROM public.users u JOIN public.equipped_skins e ON e.user_code = u.code
  JOIN public.user_skins us ON us.id = e.user_skin_id AND us.owner_code = u.code WHERE u.id = _user_id
$$;

-- ---------- Public account IDs on shared content ----------
ALTER TABLE public.posts ADD COLUMN owner_id uuid;
ALTER TABLE public.comments ADD COLUMN user_id uuid;
ALTER TABLE public.school_news ADD COLUMN author_id uuid;
ALTER TABLE public.game_scores ADD COLUMN user_id uuid;
ALTER TABLE public.keif_balances ADD COLUMN user_id uuid;
ALTER TABLE public.user_avatars ADD COLUMN user_id uuid UNIQUE;
UPDATE public.posts t SET owner_id = u.id FROM public.users u WHERE u.code = t.owner_code;
UPDATE public.comments t SET user_id = u.id FROM public.users u WHERE u.code = t.user_code;
UPDATE public.school_news t SET author_id = u.id FROM public.users u WHERE u.code = t.author_code;
UPDATE public.game_scores t SET user_id = u.id FROM public.users u WHERE u.code = t.user_code;
UPDATE public.keif_balances t SET user_id = u.id FROM public.users u WHERE u.code = t.user_code;
UPDATE public.user_avatars t SET user_id = u.id FROM public.users u WHERE u.code = t.user_code;
CREATE INDEX posts_owner_id_idx ON public.posts(owner_id);
CREATE INDEX comments_user_id_idx ON public.comments(user_id);
CREATE INDEX game_scores_user_id_idx ON public.game_scores(user_id, game_key);
CREATE INDEX keif_balances_user_id_idx ON public.keif_balances(user_id);

-- Author fields come from the session, so nobody can sign content with another name.
CREATE FUNCTION public.app_stamp_author() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE k text := TG_ARGV[0]; u public.users;
BEGIN
  SELECT * INTO u FROM public.users WHERE id = public.app_user_id();
  IF u.id IS NULL THEN SELECT * INTO u FROM public.users WHERE code = to_jsonb(NEW)->>(k || '_code'); END IF;
  IF u.id IS NULL THEN RETURN NEW; END IF;
  RETURN jsonb_populate_record(NEW, jsonb_build_object(k || '_id', u.id, k || '_code', u.code, k || '_name', u.name));
END $$;
CREATE TRIGGER stamp_author BEFORE INSERT ON public.posts FOR EACH ROW EXECUTE FUNCTION public.app_stamp_author('owner');
CREATE TRIGGER stamp_author BEFORE INSERT ON public.comments FOR EACH ROW EXECUTE FUNCTION public.app_stamp_author('user');
CREATE TRIGGER stamp_author BEFORE INSERT ON public.school_news FOR EACH ROW EXECUTE FUNCTION public.app_stamp_author('author');
CREATE TRIGGER stamp_author BEFORE INSERT ON public.game_scores FOR EACH ROW EXECUTE FUNCTION public.app_stamp_author('user');
CREATE TRIGGER stamp_author BEFORE INSERT ON public.user_avatars FOR EACH ROW EXECUTE FUNCTION public.app_stamp_author('user');
CREATE FUNCTION public.app_fill_user_id() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN SELECT id INTO NEW.user_id FROM public.users WHERE code = NEW.user_code; RETURN NEW; END $$;
CREATE TRIGGER fill_user_id BEFORE INSERT ON public.keif_balances FOR EACH ROW EXECUTE FUNCTION public.app_fill_user_id();

-- ---------- Private chats ----------
CREATE FUNCTION public._dm_participant(_chat uuid) RETURNS public.users
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE me public.users := public.app_require_user();
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.private_chats c WHERE c.id = _chat AND me.code IN (c.user1_code, c.user2_code)) THEN
    RAISE EXCEPTION 'השיחה לא נמצאה' USING errcode = '42501';
  END IF;
  RETURN me;
END $$;
CREATE FUNCTION public.dm_list() RETURNS TABLE(id uuid, other_id uuid, other_name text, last_message_at timestamptz, created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE me public.users := public.app_require_user();
BEGIN
  RETURN QUERY SELECT c.id, o.id, COALESCE(o.name, CASE WHEN c.user1_code = me.code THEN c.user2_name ELSE c.user1_name END), c.last_message_at, c.created_at
  FROM public.private_chats c
  LEFT JOIN public.users o ON o.code = CASE WHEN c.user1_code = me.code THEN c.user2_code ELSE c.user1_code END
  WHERE c.is_active AND me.code IN (c.user1_code, c.user2_code)
  ORDER BY c.last_message_at DESC NULLS LAST;
END $$;
CREATE FUNCTION public.dm_messages(_chat uuid) RETURNS TABLE(id uuid, sender_name text, is_mine boolean, content text, created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE me public.users := public._dm_participant(_chat);
BEGIN
  RETURN QUERY SELECT m.id, m.sender_name, m.sender_code = me.code, m.content, m.created_at
  FROM public.private_messages m WHERE m.chat_id = _chat ORDER BY m.created_at;
END $$;
CREATE FUNCTION public.dm_unread(_chat uuid, _since timestamptz) RETURNS integer
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE me public.users := public._dm_participant(_chat);
BEGIN RETURN (SELECT count(*)::int FROM public.private_messages m WHERE m.chat_id = _chat AND m.sender_code <> me.code AND m.created_at > _since); END $$;
CREATE FUNCTION public.dm_send(_chat uuid, _content text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me public.users := public._dm_participant(_chat); c text := left(btrim(COALESCE(_content, '')), 10000);
BEGIN
  IF c = '' THEN RAISE EXCEPTION 'הודעה ריקה' USING errcode = '22023'; END IF;
  INSERT INTO public.private_messages(chat_id, sender_code, sender_name, content, month_year) VALUES (_chat, me.code, me.name, c, to_char(now(), 'YYYY-MM'));
  UPDATE public.private_chats SET last_message_at = now() WHERE id = _chat;
END $$;
CREATE FUNCTION public.dm_open(_user uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me public.users := public.app_require_user(); o public.users; cid uuid;
BEGIN
  SELECT * INTO o FROM public.users WHERE id = _user;
  IF o.id IS NULL OR o.id = me.id THEN RAISE EXCEPTION 'משתמש לא נמצא' USING errcode = '22023'; END IF;
  SELECT c.id INTO cid FROM public.private_chats c WHERE c.is_active AND ((c.user1_code = me.code AND c.user2_code = o.code) OR (c.user1_code = o.code AND c.user2_code = me.code))
    ORDER BY c.created_at LIMIT 1;
  IF cid IS NULL THEN
    INSERT INTO public.private_chats(user1_code, user2_code, user1_name, user2_name) VALUES (me.code, o.code, me.name, o.name) RETURNING id INTO cid;
  END IF;
  RETURN cid;
END $$;

-- ---------- Auction bids ----------
CREATE FUNCTION public.place_bid(_post uuid, _amount numeric) RETURNS numeric
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.posts; total numeric;
BEGIN
  PERFORM public.app_require_user();
  SELECT * INTO p FROM public.posts WHERE id = _post FOR UPDATE;
  IF p.id IS NULL OR NOT COALESCE(p.auction_active, false) THEN RAISE EXCEPTION 'המכירה אינה פעילה' USING errcode = '22023'; END IF;
  IF _amount IS NULL OR _amount <= 0 OR _amount = 'NaN'::numeric THEN RAISE EXCEPTION 'סכום לא תקין' USING errcode = '22023'; END IF;
  total := COALESCE(p.current_bid_price, 0) + _amount;
  IF total > COALESCE(p.max_bid_limit, 200) THEN RAISE EXCEPTION 'הצעת המחיר גבוהה מדי' USING errcode = '22023'; END IF;
  INSERT INTO public.bids(post_id, bid_amount) VALUES (_post, _amount);
  UPDATE public.posts SET current_bid_price = total WHERE id = _post;
  RETURN total;
END $$;

-- ---------- Coin conversion: the server decides the amount ----------
CREATE TABLE public.keif_conversions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  source text NOT NULL,
  amount numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX keif_conversions_user_idx ON public.keif_conversions(user_id, created_at DESC);
ALTER TABLE public.keif_conversions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.keif_conversions FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.keif_conversions TO service_role;

-- Crypto and arcade totals are read from server records. Learning games run in the browser, so their
-- claimed totals are only accepted up to a small daily limit; the rest stays convertible on later days.
CREATE FUNCTION public._keif_sources(_user uuid, _claimed jsonb)
RETURNS TABLE(source text, total numeric, converted numeric, available numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH bal AS (SELECT * FROM public.keif_balances WHERE user_id = _user ORDER BY created_at LIMIT 1),
  arcade AS (
    SELECT COALESCE(sum(LEAST(best, cap)), 0)::numeric AS t FROM (
      SELECT game_key, max(score)::numeric AS best, CASE game_key WHEN 'flappy' THEN 10000 WHEN 'snake' THEN 100000 WHEN 'runner' THEN 1000000 WHEN 'puzzle2048' THEN 4000000 ELSE 2147483647 END::numeric AS cap
      FROM public.game_scores WHERE user_id = _user AND game_key IN ('flappy','runner','idle','snake','puzzle2048') GROUP BY game_key) b
  ),
  st AS (SELECT game_state AS g, balance FROM public.crypto_game_states WHERE user_id = _user),
  crypto AS (
    SELECT trunc(COALESCE((SELECT balance FROM st), 0) + COALESCE((
      SELECT sum(GREATEST(0, (l->>'investedAmount')::numeric * (1 + ((c->>'change24h')::numeric - COALESCE((l->>'buyPercentage')::numeric, 0)) / 100)))
      FROM st, jsonb_each(COALESCE(g->'holdings', '{}'::jsonb)) h(id, lots), jsonb_array_elements(lots) l,
           jsonb_array_elements(g->'cryptos') c WHERE c->>'id' = h.id), 0)) AS t
  ),
  src(source, total, converted, daily_cap) AS (
    SELECT k, CASE WHEN _claimed->>k ~ '^\d{1,9}$' THEN (_claimed->>k)::numeric ELSE 0 END,
      COALESCE((SELECT CASE k WHEN 'math' THEN converted_math WHEN 'hebrew' THEN converted_hebrew ELSE converted_english END FROM bal), 0), 2000::numeric
    FROM unnest(ARRAY['math','hebrew','english']) k
    UNION ALL SELECT 'arcade', (SELECT t FROM arcade), COALESCE((SELECT converted_arcade FROM bal), 0), 50000000::numeric
    UNION ALL SELECT 'crypto', (SELECT t FROM crypto), COALESCE((SELECT converted_crypto FROM bal), 0), NULL::numeric
  )
  SELECT s.source, s.total, s.converted, trunc(GREATEST(0, LEAST(s.total - s.converted, s.daily_cap - COALESCE((
    SELECT sum(k.amount) FROM public.keif_conversions k WHERE k.user_id = _user AND k.source = s.source
      AND k.created_at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Jerusalem') AT TIME ZONE 'Asia/Jerusalem')), 0))))
  FROM src s
$$;
CREATE FUNCTION public.keif_status(_claimed jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE me public.users := public.app_require_user();
BEGIN
  RETURN jsonb_build_object('balance', public_total.t, 'sources', (
    SELECT jsonb_object_agg(s.source, jsonb_build_object('total', trunc(s.total)::text, 'converted', trunc(s.converted)::text, 'available', s.available::text))
    FROM public._keif_sources(me.id, COALESCE(_claimed, '{}'::jsonb)) s))
  FROM (SELECT trunc(COALESCE((SELECT total_keif FROM public.keif_balances WHERE user_id = me.id ORDER BY created_at LIMIT 1), 0))::text AS t) public_total;
END $$;
CREATE FUNCTION public.keif_convert_points(_sources text[], _claimed jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me public.users := public.app_require_user(); rid uuid; r record; added numeric := 0; result numeric;
BEGIN
  PERFORM 1 FROM public.users WHERE id = me.id FOR UPDATE;
  SELECT id INTO rid FROM public.keif_balances WHERE user_id = me.id ORDER BY created_at LIMIT 1;
  IF rid IS NULL THEN INSERT INTO public.keif_balances(user_code, user_name, total_keif) VALUES (me.code, me.name, 0) RETURNING id INTO rid; END IF;
  FOR r IN SELECT s.source, s.available FROM public._keif_sources(me.id, COALESCE(_claimed, '{}'::jsonb)) s WHERE s.source = ANY(COALESCE(_sources, '{}')) AND s.available > 0 LOOP
    INSERT INTO public.keif_conversions(user_id, source, amount) VALUES (me.id, r.source, r.available);
    UPDATE public.keif_balances SET
      total_keif = total_keif + r.available,
      converted_math = converted_math + CASE WHEN r.source = 'math' THEN r.available ELSE 0 END,
      converted_hebrew = converted_hebrew + CASE WHEN r.source = 'hebrew' THEN r.available ELSE 0 END,
      converted_english = converted_english + CASE WHEN r.source = 'english' THEN r.available ELSE 0 END,
      converted_crypto = converted_crypto + CASE WHEN r.source = 'crypto' THEN r.available ELSE 0 END,
      converted_arcade = converted_arcade + CASE WHEN r.source = 'arcade' THEN r.available ELSE 0 END,
      user_name = me.name, updated_at = now()
    WHERE id = rid;
    added := added + r.available;
  END LOOP;
  SELECT trunc(total_keif) INTO result FROM public.keif_balances WHERE id = rid;
  RETURN jsonb_build_object('added', added::text, 'balance', result::text);
END $$;

-- ---------- Who may call what ----------
REVOKE ALL ON FUNCTION public._account_json(uuid), public._start_session(uuid), public._dm_participant(uuid), public._keif_sources(uuid, jsonb),
  public.app_require_self(text), public.app_require_user(), public.app_stamp_author(), public.app_fill_user_id() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.app_user_id(), public.app_user_code(), public.app_user_is_admin(), public.app_user_is_publisher(),
  public.sign_in(text, text), public.sign_up(text, text), public.sign_out(), public.my_account(), public.user_directory(), public.user_badges(),
  public.shop_equipped_skin_of(uuid), public.dm_list(), public.dm_messages(uuid), public.dm_unread(uuid, timestamptz), public.dm_send(uuid, text),
  public.dm_open(uuid), public.place_bid(uuid, numeric), public.keif_status(jsonb), public.keif_convert_points(text[], jsonb) TO anon, authenticated, service_role;