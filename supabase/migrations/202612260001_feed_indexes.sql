CREATE INDEX IF NOT EXISTS posts_feed_order ON public.posts(created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS likes_by_reader ON public.likes(user_id, post_id);
CREATE INDEX IF NOT EXISTS comments_by_post ON public.comments(post_id, created_at);
