import { createClient } from "@supabase/supabase-js";

// The publishable key is meant to be public: it only allows what the row level
// security rules in supabase/migrations allow. Override both in Netlify if needed.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://bzlisvjgbiyuuwuzanws.supabase.co";
const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_5cFl8z6gAojr2VkEMdBqqA_vT2SssIr";

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
