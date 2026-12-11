import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export type UserRole = "admin" | "manager" | "employee" | "guest";

/**
 * Pure evaluation helper for strict 4-way RBAC routing (Admin / Manager / Employee / Guest).
 * Evaluates whether a role is authorized for a target pathname,
 * returning the appropriate dashboard redirection URL if blocked.
 */
export function evaluateRoleAccess(
  role: UserRole | string,
  pathname: string
): string | null {
  const isAdminRoute = pathname.startsWith("/admin");
  const isManagerRoute = pathname.startsWith("/manager");
  const isEmployeeRoute = pathname.startsWith("/employee");
  const isGuestRoute = pathname.startsWith("/guest");

  if (!isAdminRoute && !isManagerRoute && !isEmployeeRoute && !isGuestRoute) {
    return null;
  }

  // 1. Role: admin -> Confined to /admin/*
  if (role === "admin") {
    if (isManagerRoute || isEmployeeRoute || isGuestRoute) {
      return "/admin/dashboard";
    }
    return null;
  }

  // 2. Role: manager -> Confined to /manager/*
  if (role === "manager") {
    if (isAdminRoute || isEmployeeRoute || isGuestRoute) {
      return "/manager/dashboard";
    }
    return null;
  }

  // 3. Role: guest -> Strictly confined to /guest/*
  if (role === "guest") {
    if (isAdminRoute || isManagerRoute || isEmployeeRoute) {
      return "/guest/dashboard";
    }
    return null;
  }

  // 4. Role: employee (or unassigned fallback -> least privilege) -> Confined to /employee/*
  if (role === "employee" || !role) {
    if (isAdminRoute || isManagerRoute || isGuestRoute) {
      return "/employee/dashboard";
    }
    return null;
  }

  // Fail closed on unrecognized role values
  return "/login";
}

/**
 * Evaluates whether an incoming request requires canonical hostname or HTTPS 308 redirection.
 * Preserves query strings and paths, while ignoring local development hosts.
 */
export function evaluateCanonicalRedirect(
  url: URL,
  headers: Headers,
  canonicalAppUrl: string | undefined = process.env.NEXT_PUBLIC_APP_URL
): string | null {
  const host =
    headers.get("x-forwarded-host") || headers.get("host") || url.host;
  const proto =
    headers.get("x-forwarded-proto") || url.protocol.replace(":", "");

  // Skip local development
  if (
    !host ||
    host.includes("localhost") ||
    host.startsWith("127.0.0.1") ||
    host.startsWith("0.0.0.0") ||
    host.includes("192.168.")
  ) {
    return null;
  }

  let canonicalHost = "";
  if (canonicalAppUrl) {
    try {
      const parsed = new URL(canonicalAppUrl);
      if (!parsed.host.includes("localhost")) {
        canonicalHost = parsed.host;
      }
    } catch {}
  }

  let targetHost = host;
  let shouldRedirect = false;

  // Check canonical host mismatch (e.g. www vs apex)
  if (canonicalHost && host.toLowerCase() !== canonicalHost.toLowerCase()) {
    const cleanHost = host.toLowerCase().replace(/^www\./, "");
    const cleanCanonical = canonicalHost.toLowerCase().replace(/^www\./, "");
    if (cleanHost === cleanCanonical) {
      targetHost = canonicalHost;
      shouldRedirect = true;
    }
  }

  // Check HTTP -> HTTPS
  if (proto.toLowerCase() === "http") {
    shouldRedirect = true;
  }

  if (shouldRedirect) {
    const search = url.search;
    const pathname = url.pathname;
    return `https://${targetHost}${pathname}${search}`;
  }

  return null;
}

export async function middleware(request: NextRequest) {
  // 1. Enforce canonical hostname & HTTPS permanent redirect (308) in production
  const canonicalRedirectUrl = evaluateCanonicalRedirect(
    request.nextUrl,
    request.headers
  );
  if (canonicalRedirectUrl) {
    return NextResponse.redirect(new URL(canonicalRedirectUrl), 308);
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const pathname = request.nextUrl.pathname;
  const isAdminRoute = pathname.startsWith("/admin");
  const isManagerRoute = pathname.startsWith("/manager");
  const isEmployeeRoute = pathname.startsWith("/employee");
  const isGuestRoute = pathname.startsWith("/guest");
  const isProtectedRoute =
    isAdminRoute || isManagerRoute || isEmployeeRoute || isGuestRoute;

  const isApiRoute = pathname.startsWith("/api/v1/");
  if (isApiRoute) {
    response.headers.set("Cache-Control", "private, no-cache, no-store, must-revalidate");
  }

  const hasAuthCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-"));

  // Skip remote auth checks on public pages and unauthenticated API probes (e.g. /api/v1/health).
  // Authenticated /api/v1/* requests still refresh expired Supabase cookies cleanly.
  if (!isProtectedRoute && !(isApiRoute && hasAuthCookie)) {
    return response;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  const hasSupabase =
    Boolean(supabaseUrl) && !supabaseUrl.includes("your-project-ref");

  // Fail-closed: If Supabase configuration is missing, protected routes MUST NOT be accessible
  if (!hasSupabase) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("error", "database_unreachable");
    return NextResponse.redirect(loginUrl);
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isApiRoute) {
    return response;
  }

  // Helper to preserve refreshed auth cookies on redirects
  const redirectWithCookies = (targetUrl: URL) => {
    const redirectRes = NextResponse.redirect(targetUrl);
    for (const c of response.cookies.getAll()) {
      redirectRes.cookies.set(c);
    }
    return redirectRes;
  };

  // 1. Unauthenticated users cannot access protected workspace routes
  if (isProtectedRoute && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return redirectWithCookies(loginUrl);
  }

  if (user) {
    // ── Email verification enforcement ──
    const isEmailVerified = Boolean(user.email_confirmed_at);
    if (isProtectedRoute && !isEmailVerified) {
      const verifyUrl = new URL("/auth/verify-email", request.url);
      verifyUrl.searchParams.set("email", encodeURIComponent(user.email || ""));
      return redirectWithCookies(verifyUrl);
    }

    let role =
      (user.app_metadata?.role as string) ||
      (user.user_metadata?.role as string) ||
      null;

    if (!role) {
      try {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle();

        if (profile?.role) {
          role = profile.role as string;
        } else {
          // Principle of least privilege: default to employee, never escalate
          role = "employee";
        }
      } catch {
        role = "employee";
      }
    }

    // 2. Strict 3-Way Cross-Role Confinement
    const redirectPath = evaluateRoleAccess(role, pathname);
    if (redirectPath) {
      return redirectWithCookies(new URL(redirectPath, request.url));
    }
  }

  if (pathname.startsWith("/api/v1/")) {
    response.headers.set("Cache-Control", "private, no-cache, no-store, must-revalidate");
  }

  return response;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/manager/:path*",
    "/employee/:path*",
    "/guest/:path*",
    "/api/v1/:path*",
  ],
};
