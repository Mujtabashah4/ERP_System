import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Routes reachable without a session (spec §7.4: only /p/[id] + /api/health
// are meant to be unauthenticated in the shipped app; /login obviously has
// to be reachable too, /api/keep-alive and /api/audit-retention authenticate
// themselves via CRON_SECRET rather than a user session (no human caller —
// GitHub Actions only), and /reset-password is reached via a Supabase
// recovery-link redirect whose session tokens live in the URL fragment —
// never sent to the server, so this request looks unauthenticated even
// though the client is about to establish a session from the fragment).
const PUBLIC_PATH_PREFIXES = [
  "/login",
  "/reset-password",
  "/p/",
  "/api/health",
  "/api/keep-alive",
  "/api/audit-retention",
];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

/**
 * Runs on every request (see `config.matcher` below). Refreshes the Supabase
 * session cookie, gates protected routes, and forces a token refresh when a
 * user's role has changed server-side since their JWT was issued (spec
 * §3.2 "JWT staleness": role_version in profiles vs the role_version claim).
 *
 * Named `proxy` per the Next.js 16 rename of `middleware` — see
 * node_modules/next/dist/docs/01-app/01-getting-started/16-proxy.md.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const { data, error } = await supabase.auth.getClaims();
  const claims = error ? null : (data?.claims as Record<string, unknown> | undefined);
  const pathname = request.nextUrl.pathname;

  if (!claims && !isPublicPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (claims && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (claims) {
    const jwtRoleVersion = claims.role_version as number | undefined;
    const { data: profile } = await supabase
      .from("profiles")
      .select("role_version, is_active")
      .eq("id", claims.sub as string)
      .single();

    if (!profile || profile.is_active === false) {
      await supabase.auth.signOut();
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = "";
      return NextResponse.redirect(url, { headers: response.headers });
    }

    if (profile.role_version !== jwtRoleVersion) {
      // Role changed since this JWT was issued — force a refresh so the
      // next request carries the updated `user_role` claim, then re-run
      // this request against the fresh session.
      await supabase.auth.refreshSession();
      const url = request.nextUrl.clone();
      return NextResponse.redirect(url, { headers: response.headers });
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
