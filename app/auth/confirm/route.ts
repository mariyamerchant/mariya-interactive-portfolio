import { type NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  const destination = new URL("/login", request.url);

  destination.searchParams.set("notice", "confirmation-failed");
  if (tokenHash && type === "email") {
    const supabase = await createSupabaseServerClient(true);
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) {
      destination.pathname = "/workspace";
      destination.searchParams.delete("notice");
    }
  }

  return NextResponse.redirect(destination, {
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}
