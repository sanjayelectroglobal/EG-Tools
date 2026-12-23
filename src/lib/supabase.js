import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL || "https://jbbaveypwqjlqynqhukf.supabase.co";
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY || "sb_publishable_x5EoPLMgckDcYUeCLEY9ig_aqyLmUjM";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
