import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/auth/supabase-server";
import { getServerEnv } from "@/lib/env";

export async function requireUserId() {
  const env = getServerEnv();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  if ((!error || error) && !data.user && env.NODE_ENV === "development" && env.DEV_BYPASS_USER_ID) {
    return { userId: env.DEV_BYPASS_USER_ID, response: null };
  }

  if (error || !data.user) {
    return {
      userId: null,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  return { userId: data.user.id, response: null };
}
