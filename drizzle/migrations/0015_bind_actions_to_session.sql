-- ---------- Table rules ----------
DROP POLICY "Users can view all users" ON public.users;
DROP POLICY "Users can delete their own account" ON public.users;
REVOKE ALL ON public.users FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.users TO anon, authenticated;
CREATE POLICY "Own account or admin can view" ON public.users FOR SELECT TO anon, authenticated
  USING (id = (SELECT public.app_user_id()) OR (SELECT public.app_user_is_admin()));
CREATE POLICY "Own account or admin can delete" ON public.users FOR DELETE TO anon, authenticated
  USING (id = (SELECT public.app_user_id()) OR (SELECT public.app_user_is_admin()));

-- Marketplace posts stay publicly readable, without the author's personal code.
DROP POLICY "Anyone can delete posts" ON public.posts;
DROP POLICY "Anyone can create posts" ON public.posts;
DROP POLICY "Anyone can update posts" ON public.posts;
REVOKE ALL ON public.posts FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, owner_id, owner_name, description, price, photo_path, photo_url, created_at, posting_mode, original_price, current_bid_price, auction_active, max_bid_limit) ON public.posts TO anon, authenticated;
GRANT INSERT (id, description, price, photo_path, photo_url, posting_mode, original_price, current_bid_price, auction_active) ON public.posts TO anon, authenticated;
GRANT DELETE ON public.posts TO anon, authenticated;
CREATE POLICY "Signed-in accounts create their own posts" ON public.posts FOR INSERT TO anon, authenticated
  WITH CHECK (owner_id = (SELECT public.app_user_id()));
CREATE POLICY "Owner or admin can delete posts" ON public.posts FOR DELETE TO anon, authenticated
  USING (owner_id = (SELECT public.app_user_id()) OR (SELECT public.app_user_is_admin()));

DROP POLICY "Anyone can delete comments" ON public.comments;
DROP POLICY "Anyone can create comments" ON public.comments;
DROP POLICY "Anyone can view comments" ON public.comments;
REVOKE ALL ON public.comments FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, post_id, user_id, user_name, content, created_at), INSERT (post_id, content), DELETE ON public.comments TO anon, authenticated;
CREATE POLICY "Signed-in accounts read comments" ON public.comments FOR SELECT TO anon, authenticated
  USING ((SELECT public.app_user_id()) IS NOT NULL);
CREATE POLICY "Signed-in accounts create their own comments" ON public.comments FOR INSERT TO anon, authenticated
  WITH CHECK (user_id = (SELECT public.app_user_id()));
CREATE POLICY "Author or admin can delete comments" ON public.comments FOR DELETE TO anon, authenticated
  USING (user_id = (SELECT public.app_user_id()) OR (SELECT public.app_user_is_admin()));

DROP POLICY "Author can delete own news" ON public.school_news;
DROP POLICY "Only admin can post news" ON public.school_news;
REVOKE ALL ON public.school_news FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, author_id, author_name, content, image_url, created_at), INSERT (content, image_url), DELETE ON public.school_news TO anon, authenticated;
CREATE POLICY "Approved publishers create news" ON public.school_news FOR INSERT TO anon, authenticated
  WITH CHECK (author_id = (SELECT public.app_user_id()) AND (SELECT public.app_user_is_publisher()));
CREATE POLICY "Approved publishers delete news" ON public.school_news FOR DELETE TO anon, authenticated
  USING ((SELECT public.app_user_is_publisher()));

DROP POLICY "Anyone can insert keif balance" ON public.keif_balances;
DROP POLICY "Anyone can update keif balance" ON public.keif_balances;
DROP POLICY "Anyone can view keif balances" ON public.keif_balances;
REVOKE ALL ON public.keif_balances FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, user_id, user_name, total_keif) ON public.keif_balances TO anon, authenticated;
CREATE POLICY "Signed-in accounts read the leaderboard" ON public.keif_balances FOR SELECT TO anon, authenticated
  USING ((SELECT public.app_user_id()) IS NOT NULL);

DROP POLICY "Anyone can insert streaks" ON public.user_streaks;
DROP POLICY "Anyone can update streaks" ON public.user_streaks;
DROP POLICY "Anyone can view streaks" ON public.user_streaks;
REVOKE ALL ON public.user_streaks FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.user_streaks TO anon, authenticated;
CREATE POLICY "Own streak only" ON public.user_streaks FOR SELECT TO anon, authenticated
  USING (user_code = (SELECT public.app_user_code()));

-- Private chats are reachable only through the participant-checked dm_* functions.
DROP POLICY "Premium users can create chats" ON public.private_chats;
DROP POLICY "Anyone can view chats" ON public.private_chats;
DROP POLICY "Anyone can update chats" ON public.private_chats;
DROP POLICY "Anyone can send messages" ON public.private_messages;
DROP POLICY "Anyone can view messages" ON public.private_messages;
REVOKE ALL ON public.private_chats, public.private_messages FROM PUBLIC, anon, authenticated;

DROP POLICY "Avatar records are viewable by app users" ON public.user_avatars;
DROP POLICY "Avatar records can be created with valid data" ON public.user_avatars;
DROP POLICY "Avatar records can be updated with valid data" ON public.user_avatars;
-- user_avatars has no display name column, so it only needs its account ID and code filled in.
DROP TRIGGER stamp_author ON public.user_avatars;
CREATE FUNCTION public.app_fill_user_code() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN SELECT code INTO NEW.user_code FROM public.users WHERE id = NEW.user_id; RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.app_fill_user_code() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER fill_user_code BEFORE INSERT OR UPDATE ON public.user_avatars FOR EACH ROW EXECUTE FUNCTION public.app_fill_user_code();
REVOKE ALL ON public.user_avatars FROM PUBLIC, anon, authenticated;
GRANT SELECT (user_id, avatar_url), INSERT (user_id, avatar_url), UPDATE (user_id, avatar_url) ON public.user_avatars TO anon, authenticated;
CREATE POLICY "Own avatar only" ON public.user_avatars FOR SELECT TO anon, authenticated USING (user_id = (SELECT public.app_user_id()));
CREATE POLICY "Create own avatar" ON public.user_avatars FOR INSERT TO anon, authenticated
  WITH CHECK (user_id = (SELECT public.app_user_id()) AND avatar_url ~ '^https://' AND length(avatar_url) <= 2048 AND (avatar_url ~ '^https://[a-z0-9.-]*readyplayer\.me/' OR avatar_url LIKE '%.glb%' OR avatar_url LIKE '%.png%'));
CREATE POLICY "Update own avatar" ON public.user_avatars FOR UPDATE TO anon, authenticated
  USING (user_id = (SELECT public.app_user_id()))
  WITH CHECK (user_id = (SELECT public.app_user_id()) AND avatar_url ~ '^https://' AND length(avatar_url) <= 2048 AND (avatar_url ~ '^https://[a-z0-9.-]*readyplayer\.me/' OR avatar_url LIKE '%.glb%' OR avatar_url LIKE '%.png%'));

-- Personal codes double as the sign-in secret, so they must not be readable in scores or books either.
DROP POLICY "Anyone can insert game scores" ON public.game_scores;
REVOKE ALL ON public.game_scores FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, game_key, user_id, user_name, score, created_at), INSERT (game_key, score) ON public.game_scores TO anon, authenticated;
CREATE POLICY "Signed-in accounts add their own scores" ON public.game_scores FOR INSERT TO anon, authenticated
  WITH CHECK (user_id = (SELECT public.app_user_id()));
REVOKE ALL ON public.books FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, author_name, title, content, is_public, is_official, created_at, updated_at, description, genre, language, age_group, series, cover_url, cover_style, chapters, font, word_count, status) ON public.books TO anon, authenticated;

-- ---------- Groups: the supplied code must be the signed-in account ----------
CREATE OR REPLACE FUNCTION public._group_member(_code text, _group uuid) RETURNS chat_group_members
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE m public.chat_group_members;
BEGIN
  PERFORM public.app_require_self(_code);
  SELECT * INTO m FROM chat_group_members WHERE group_id = _group AND user_code = _code;
  IF m.id IS NULL THEN RAISE EXCEPTION 'אינך חבר בקבוצה'; END IF;
  RETURN m;
END $$;
CREATE OR REPLACE FUNCTION public.group_add_members(_code text, _group uuid, _members text[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE m public.chat_group_members;
BEGIN
  m := _group_member(_code, _group);
  IF NOT m.is_admin THEN RAISE EXCEPTION 'רק מנהל הקבוצה יכול להוסיף משתתפים'; END IF;
  INSERT INTO chat_group_members(group_id, user_code, user_name)
    SELECT _group, u.code, u.name FROM users u WHERE u.id::text = ANY(COALESCE(_members, '{}'))
    ON CONFLICT DO NOTHING;
END $$;
CREATE OR REPLACE FUNCTION public.group_create(_code text, _name text, _emoji text, _members text[]) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g uuid; n text; me text;
BEGIN
  PERFORM public.app_require_self(_code);
  SELECT name INTO me FROM users WHERE code = _code;
  n := left(btrim(COALESCE(_name, '')), 60);
  IF n = '' THEN RAISE EXCEPTION 'יש לתת שם לקבוצה'; END IF;
  INSERT INTO chat_groups(name, avatar_emoji, created_by_code) VALUES (n, left(COALESCE(NULLIF(_emoji, ''), '👥'), 8), _code) RETURNING id INTO g;
  INSERT INTO chat_group_members(group_id, user_code, user_name, is_admin) VALUES (g, _code, me, true);
  INSERT INTO chat_group_members(group_id, user_code, user_name)
    SELECT g, u.code, u.name FROM users u WHERE u.id::text = ANY(COALESCE(_members, '{}')) AND u.code <> _code
    ON CONFLICT DO NOTHING;
  RETURN g;
END $$;
CREATE OR REPLACE FUNCTION public.group_list(_code text)
RETURNS TABLE(group_id uuid, name text, avatar_emoji text, last_message_at timestamptz, created_at timestamptz, is_admin boolean, member_count bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.app_require_self(_code);
  RETURN QUERY SELECT g.id, g.name, g.avatar_emoji, g.last_message_at, g.created_at, m.is_admin,
    (SELECT count(*) FROM chat_group_members x WHERE x.group_id = g.id)
  FROM chat_group_members m JOIN chat_groups g ON g.id = m.group_id
  WHERE m.user_code = _code ORDER BY g.last_message_at DESC;
END $$;

-- ---------- Shop ----------
CREATE OR REPLACE FUNCTION public.shop_balance(_user_code text) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.app_require_self(_user_code);
  RETURN trunc(COALESCE((SELECT total_keif FROM keif_balances WHERE user_code = _user_code ORDER BY created_at LIMIT 1), 0))::text;
END $$;
CREATE OR REPLACE FUNCTION public.shop_my_skins(_user_code text)
RETURNS TABLE(user_skin_id uuid, skin_id integer, equipped boolean, on_sale boolean, balance numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.app_require_self(_user_code);
  RETURN QUERY SELECT us.id, us.skin_id,
    EXISTS (SELECT 1 FROM equipped_skins e WHERE e.user_code = _user_code AND e.user_skin_id = us.id),
    EXISTS (SELECT 1 FROM skin_offers o WHERE o.user_skin_id = us.id AND o.status = 'active'),
    COALESCE((SELECT k.total_keif FROM keif_balances k WHERE k.user_code = _user_code ORDER BY k.created_at LIMIT 1), 0)
  FROM user_skins us WHERE us.owner_code = _user_code;
END $$;
CREATE OR REPLACE FUNCTION public.shop_offers(_user_code text)
RETURNS TABLE(offer_id uuid, skin_id integer, seller_name text, price text, comment text, created_at timestamptz, is_mine boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.app_require_self(_user_code);
  RETURN QUERY SELECT o.id, us.skin_id, COALESCE(u.name, 'משתמש'), trunc(o.price)::text, o.comment, o.created_at, o.seller_code = _user_code
  FROM skin_offers o JOIN user_skins us ON us.id = o.user_skin_id
  LEFT JOIN users u ON u.code = o.seller_code
  WHERE o.status = 'active' ORDER BY o.created_at DESC LIMIT 200;
END $$;
CREATE OR REPLACE FUNCTION public.shop_equipped_skin(_user_code text) RETURNS integer
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.app_require_self(_user_code);
  RETURN (SELECT us.skin_id FROM equipped_skins e JOIN user_skins us ON us.id = e.user_skin_id
    WHERE e.user_code = _user_code AND us.owner_code = _user_code);
END $$;
CREATE OR REPLACE FUNCTION public.shop_buy_catalog(_user_code text, _skin_id integer) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p numeric; until timestamptz;
BEGIN
  PERFORM public.app_require_self(_user_code);
  SELECT price, available_until INTO p, until FROM skins WHERE id = _skin_id;
  IF p IS NULL THEN RAISE EXCEPTION 'סקין לא קיים'; END IF;
  IF until IS NOT NULL AND now() >= until THEN RAISE EXCEPTION 'הקולקציה הסתיימה ולא ניתן לרכוש סקין זה'; END IF;
  IF EXISTS (SELECT 1 FROM user_skins WHERE owner_code = _user_code AND skin_id = _skin_id) THEN RAISE EXCEPTION 'הסקין כבר בבעלותך'; END IF;
  PERFORM _shop_debit(_user_code, p);
  INSERT INTO user_skins(skin_id, owner_code) VALUES (_skin_id, _user_code);
  INSERT INTO skin_transactions(skin_id, buyer_code, price) VALUES (_skin_id, _user_code, p);
END $$;
CREATE OR REPLACE FUNCTION public.shop_buy_offer(_user_code text, _offer_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o record; sk integer;
BEGIN
  PERFORM public.app_require_self(_user_code);
  SELECT * INTO o FROM skin_offers WHERE id = _offer_id FOR UPDATE;
  IF o IS NULL OR o.status <> 'active' THEN RAISE EXCEPTION 'ההצעה כבר אינה זמינה'; END IF;
  IF o.seller_code = _user_code THEN RAISE EXCEPTION 'לא ניתן לקנות הצעה שלך'; END IF;
  SELECT skin_id INTO sk FROM user_skins WHERE id = o.user_skin_id AND owner_code = o.seller_code FOR UPDATE;
  IF sk IS NULL THEN RAISE EXCEPTION 'המוכר כבר אינו מחזיק בסקין'; END IF;
  IF EXISTS (SELECT 1 FROM user_skins WHERE owner_code = _user_code AND skin_id = sk) THEN RAISE EXCEPTION 'הסקין כבר בבעלותך'; END IF;
  PERFORM _shop_debit(_user_code, o.price);
  IF EXISTS (SELECT 1 FROM keif_balances WHERE user_code = o.seller_code) THEN
    UPDATE keif_balances SET total_keif = total_keif + o.price, updated_at = now()
     WHERE id = (SELECT id FROM keif_balances WHERE user_code = o.seller_code ORDER BY created_at LIMIT 1);
  ELSE
    INSERT INTO keif_balances(user_code, user_name, total_keif)
    VALUES (o.seller_code, COALESCE((SELECT name FROM users WHERE code = o.seller_code), 'משתמש'), o.price);
  END IF;
  DELETE FROM equipped_skins WHERE user_skin_id = o.user_skin_id;
  UPDATE user_skins SET owner_code = _user_code, acquired_at = now() WHERE id = o.user_skin_id;
  UPDATE skin_offers SET status = 'sold', updated_at = now() WHERE id = o.id;
  UPDATE skin_offers SET status = 'cancelled', updated_at = now() WHERE user_skin_id = o.user_skin_id AND status = 'active';
  INSERT INTO skin_transactions(skin_id, buyer_code, seller_code, price, offer_id) VALUES (sk, _user_code, o.seller_code, o.price, o.id);
END $$;
CREATE OR REPLACE FUNCTION public.shop_cancel_offer(_user_code text, _offer_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.app_require_self(_user_code);
  UPDATE skin_offers SET status = 'cancelled', updated_at = now()
  WHERE id = _offer_id AND seller_code = _user_code AND status = 'active';
  IF NOT FOUND THEN RAISE EXCEPTION 'ההצעה לא נמצאה'; END IF;
END $$;
CREATE OR REPLACE FUNCTION public.shop_create_offer(_user_code text, _user_skin_id uuid, _price numeric, _comment text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.app_require_self(_user_code);
  IF _price IS NULL OR _price <= 0 OR _price > 1e30 THEN RAISE EXCEPTION 'מחיר לא תקין'; END IF;
  PERFORM 1 FROM user_skins WHERE id = _user_skin_id AND owner_code = _user_code FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'הסקין אינו בבעלותך'; END IF;
  IF EXISTS (SELECT 1 FROM skin_offers WHERE user_skin_id = _user_skin_id AND status = 'active') THEN RAISE EXCEPTION 'הסקין כבר מוצע למכירה'; END IF;
  INSERT INTO skin_offers(user_skin_id, seller_code, price, comment)
  VALUES (_user_skin_id, _user_code, round(_price), left(btrim(COALESCE(_comment, '')), 300));
END $$;
CREATE OR REPLACE FUNCTION public.shop_equip(_user_code text, _user_skin_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.app_require_self(_user_code);
  IF _user_skin_id IS NULL THEN DELETE FROM equipped_skins WHERE user_code = _user_code; RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM user_skins WHERE id = _user_skin_id AND owner_code = _user_code) THEN RAISE EXCEPTION 'הסקין אינו בבעלותך'; END IF;
  INSERT INTO equipped_skins(user_code, user_skin_id) VALUES (_user_code, _user_skin_id)
  ON CONFLICT (user_code) DO UPDATE SET user_skin_id = EXCLUDED.user_skin_id, updated_at = now();
END $$;

-- The old conversion accepted any amount for any account.
DROP FUNCTION public.keif_convert(text, text, numeric, jsonb);

-- ---------- Streaks ----------
CREATE OR REPLACE FUNCTION public.streak_check_in(_user_code text)
RETURNS TABLE(current_streak integer, longest_streak integer, last_visit_date date, days_missed integer, server_date date)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _today DATE := (now() AT TIME ZONE 'Asia/Jerusalem')::date;
  _rec public.user_streaks%ROWTYPE;
  _diff INTEGER;
  _new_streak INTEGER;
BEGIN
  PERFORM public.app_require_self(_user_code);
  SELECT * INTO _rec FROM public.user_streaks WHERE user_code = _user_code;
  IF NOT FOUND THEN
    INSERT INTO public.user_streaks (user_code, current_streak, longest_streak, last_visit_date)
    VALUES (_user_code, 1, 1, _today) RETURNING * INTO _rec;
    RETURN QUERY SELECT _rec.current_streak, _rec.longest_streak, _rec.last_visit_date, 0, _today;
    RETURN;
  END IF;
  _diff := _today - _rec.last_visit_date;
  IF _diff = 0 THEN
    RETURN QUERY SELECT _rec.current_streak, _rec.longest_streak, _rec.last_visit_date, 0, _today;
    RETURN;
  ELSIF _diff = 1 THEN
    _new_streak := _rec.current_streak + 1;
  ELSIF _diff >= 2 AND _diff <= 3 THEN
    UPDATE public.user_streaks SET last_visit_date = _today, current_streak = _rec.current_streak + 1
    WHERE user_code = _user_code RETURNING * INTO _rec;
    RETURN QUERY SELECT _rec.current_streak, GREATEST(_rec.longest_streak, _rec.current_streak), _rec.last_visit_date, _diff - 1, _today;
    RETURN;
  ELSE
    _new_streak := 1;
  END IF;
  UPDATE public.user_streaks SET current_streak = _new_streak, longest_streak = GREATEST(_rec.longest_streak, _new_streak), last_visit_date = _today
  WHERE user_code = _user_code RETURNING * INTO _rec;
  RETURN QUERY SELECT _rec.current_streak, _rec.longest_streak, _rec.last_visit_date, 0, _today;
END $$;
CREATE OR REPLACE FUNCTION public.streak_status(_user_code text)
RETURNS TABLE(current_streak integer, longest_streak integer, last_visit_date date, days_missed integer, server_date date)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _today DATE := (now() AT TIME ZONE 'Asia/Jerusalem')::date;
  _rec public.user_streaks%ROWTYPE;
BEGIN
  PERFORM public.app_require_self(_user_code);
  SELECT * INTO _rec FROM public.user_streaks WHERE user_code = _user_code;
  IF NOT FOUND THEN RETURN QUERY SELECT 0, 0, _today, 0, _today; RETURN; END IF;
  RETURN QUERY SELECT _rec.current_streak, _rec.longest_streak, _rec.last_visit_date, GREATEST(_today - _rec.last_visit_date, 0), _today;
END $$;