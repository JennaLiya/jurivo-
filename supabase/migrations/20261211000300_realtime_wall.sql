-- Push wall changes to open apps so the community wall updates live.
alter publication supabase_realtime add table public.posts, public.post_replies, public.post_helpful;
