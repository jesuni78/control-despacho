import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export const SUPABASE_CONFIG = {
  url: "https://xxozcbahokewtmeyrmmr.supabase.co",
  publishableKey: "sb_publishable_kJ-jf7xkBOe4fIq5bM0WfQ_SilFhv_O"
};

export const SUPABASE_URL = SUPABASE_CONFIG.url;
export const SUPABASE_ANON_KEY = SUPABASE_CONFIG.publishableKey;

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
