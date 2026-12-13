ALTER TABLE public.books
  ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS genre text NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS language text NOT NULL DEFAULT 'he',
  ADD COLUMN IF NOT EXISTS age_group text NOT NULL DEFAULT '9-12',
  ADD COLUMN IF NOT EXISTS series text,
  ADD COLUMN IF NOT EXISTS cover_url text,
  ADD COLUMN IF NOT EXISTS cover_style text NOT NULL DEFAULT 'midnight',
  ADD COLUMN IF NOT EXISTS chapters jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS font text NOT NULL DEFAULT 'serif',
  ADD COLUMN IF NOT EXISTS word_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published';
ALTER TABLE public.books ADD CONSTRAINT books_status_check CHECK (status IN ('draft','published'));
CREATE INDEX IF NOT EXISTS books_author_code_idx ON public.books (author_code);
CREATE INDEX IF NOT EXISTS books_public_idx ON public.books (is_public, status, created_at DESC);

DROP POLICY IF EXISTS "Anyone can create books" ON public.books;
DROP POLICY IF EXISTS "Anyone can delete books" ON public.books;
DROP POLICY IF EXISTS "Anyone can update books" ON public.books;
DROP POLICY IF EXISTS "Anyone can view own books" ON public.books;
DROP POLICY IF EXISTS "Public books are viewable by everyone" ON public.books;
CREATE POLICY "Published public books are viewable by everyone" ON public.books FOR SELECT TO anon, authenticated USING (is_public = true AND status = 'published');
GRANT ALL ON public.books TO service_role;

CREATE TABLE public.book_reader_state (
  user_code text NOT NULL,
  book_key text NOT NULL,
  status text NOT NULL DEFAULT 'none' CHECK (status IN ('none','reading','finished','want')),
  favorite boolean NOT NULL DEFAULT false,
  saved boolean NOT NULL DEFAULT false,
  collections text[] NOT NULL DEFAULT '{}',
  position jsonb NOT NULL DEFAULT '{}'::jsonb,
  bookmarks jsonb NOT NULL DEFAULT '[]'::jsonb,
  highlights jsonb NOT NULL DEFAULT '[]'::jsonb,
  pages_read integer NOT NULL DEFAULT 0,
  progress numeric NOT NULL DEFAULT 0,
  book_meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at timestamptz,
  finished_at timestamptz,
  last_read_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_code, book_key)
);
CREATE INDEX book_reader_state_book_idx ON public.book_reader_state (book_key);
GRANT ALL ON public.book_reader_state TO service_role;
ALTER TABLE public.book_reader_state ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.book_reader_profiles (
  user_code text PRIMARY KEY,
  collections text[] NOT NULL DEFAULT '{}',
  reading_days date[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.book_reader_profiles TO service_role;
ALTER TABLE public.book_reader_profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.book_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  book_key text NOT NULL,
  user_code text NOT NULL,
  user_name text NOT NULL,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (book_key, user_code)
);
CREATE INDEX book_reviews_book_idx ON public.book_reviews (book_key);
GRANT ALL ON public.book_reviews TO service_role;
ALTER TABLE public.book_reviews ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.book_translations (
  book_key text NOT NULL,
  language text NOT NULL,
  chapter integer NOT NULL,
  segment integer NOT NULL,
  content text NOT NULL,
  source_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (book_key, language, chapter, segment)
);
GRANT ALL ON public.book_translations TO service_role;
ALTER TABLE public.book_translations ENABLE ROW LEVEL SECURITY;