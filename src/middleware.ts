import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = ["/dashboard", "/tools", "/admin", "/api"];
// Identity headers forwarded to Server Components so they don't re-verify the session.
// Always stripped from the incoming request first, so clients can't spoof them.
const UID_HEADER = "x-forma-uid";
const EMAIL_HEADER = "x-forma-email";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  request.headers.delete(UID_HEADER);
  request.headers.delete(EMAIL_HEADER);

  // The landing page is public and needs no session work at all.
  if (pathname === "/") return NextResponse.next({ request: { headers: request.headers } });

  let response = NextResponse.next({ request: { headers: request.headers } });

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
          response = NextResponse.next({ request: { headers: request.headers } });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Verifies the JWT locally when the project uses asymmetric signing keys (no network hop),
  // otherwise falls back to the Auth server. Also refreshes expiring sessions.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims ?? null;

  const isProtected = PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p + "/"),
  );

  const redirectTo = (path: string) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  };

  if (!user && isProtected) {
    if (pathname.startsWith("/api")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return redirectTo("/login");
  }

  if (user && pathname === "/login") {
    return redirectTo("/dashboard");
  }

  if (user?.sub) {
    // Re-create the response with identity headers, keeping any refreshed auth cookies.
    request.headers.set(UID_HEADER, user.sub);
    request.headers.set(EMAIL_HEADER, encodeURIComponent((user.email as string) ?? ""));
    const previous = response;
    response = NextResponse.next({ request: { headers: request.headers } });
    previous.cookies.getAll().forEach((c) => response.cookies.set(c));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
