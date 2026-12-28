const GUARDED_PUBLIC_ROUTES = new Set(["/", "/account", "/register"]);

export function normaliseRoute(pathname = "/") {
  const path = String(pathname || "/")
    .replace(/\/index\.html?$/i, "")
    .replace(/\/+$/, "");
  return path || "/";
}

export function isGuardedPublicRoute(pathname = "/", search = "") {
  const route = normaliseRoute(pathname);
  if (!GUARDED_PUBLIC_ROUTES.has(route)) return false;

  if (route === "/account") {
    const params = new URLSearchParams(String(search || "").replace(/^\?/, ""));
    if (["pending", "return"].includes(params.get("payment"))) return false;
  }
  return true;
}

export function hasAuthenticatedProfile(profile) {
  return Boolean(
    profile?.user &&
    (typeof profile.user.id === "string" ||
      typeof profile.user.username === "string" && profile.user.username.trim())
  );
}

export async function guardPublicRoute({
  pathname = globalThis.location?.pathname || "/",
  search = globalThis.location?.search || "",
  hostname = globalThis.location?.hostname || "",
  request,
  replace = (url) => globalThis.location?.replace?.(url),
  documentElement = globalThis.document?.documentElement
} = {}) {
  if (!isGuardedPublicRoute(pathname, search)) return "not-applicable";
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    if (documentElement) {
      documentElement.dataset.authRouteStatus = "local-preview";
      delete documentElement.dataset.authRoutePending;
    }
    return "local-preview";
  }
  if (typeof request !== "function") throw new TypeError("A session request function is required.");

  let state = "unavailable";
  try {
    const profile = await request("/auth/me");
    if (hasAuthenticatedProfile(profile)) {
      state = "authenticated";
      if (documentElement) documentElement.dataset.authRouteStatus = state;
      replace("/dashboard/");
      return "redirected";
    }
    state = "unauthenticated";
  } catch (error) {
    state = Number(error?.status) === 401 ? "unauthenticated" : "unavailable";
  } finally {
    if (documentElement) {
      documentElement.dataset.authRouteStatus = state;
      delete documentElement.dataset.authRoutePending;
    }
  }
  return state;
}
