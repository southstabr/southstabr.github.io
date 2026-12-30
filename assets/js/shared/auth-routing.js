const GUARDED_PUBLIC_ROUTES = new Set(["/account", "/register"]);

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

const OWNER_REDIRECT_ROUTES = new Set(["/", "/account", "/register", "/dashboard"]);

export function isOwnerRedirectRoute(pathname = "/") {
  return OWNER_REDIRECT_ROUTES.has(normaliseRoute(pathname));
}

/**
 * Resolve the separately protected owner session. A missing owner session is
 * distinct from a failed owner service so an outage never silently signs out
 * or changes a visitor's route.
 */
export async function getOwnerSessionState(request) {
  if (typeof request !== "function") throw new TypeError("A session request function is required.");
  try {
    const session = await request("/admin/auth/me");
    return session?.ok === true && session?.user?.role === "admin" ? "authenticated" : "unavailable";
  } catch (error) {
    return Number(error?.status) === 401 ? "unauthenticated" : "unavailable";
  }
}

export async function guardOwnerRoute({
  pathname = globalThis.location?.pathname || "/",
  request,
  replace = destination => globalThis.location?.replace?.(destination),
  documentElement = globalThis.document?.documentElement
} = {}) {
  const route = normaliseRoute(pathname);
  if (!isOwnerRedirectRoute(route)) return "not-applicable";
  const state = await getOwnerSessionState(request);
  if (documentElement) {
    documentElement.dataset.ownerRouteStatus = state;
    delete documentElement.dataset.ownerRoutePending;
  }
  if (state === "authenticated") {
    replace("/control/");
    return "redirected";
  }
  return state;
}

export function hasAuthenticatedProfile(profile) {
  return Boolean(
    profile?.user &&
    ((typeof profile.user.id === "string" && profile.user.id.trim().length > 0) ||
      (typeof profile.user.username === "string" && profile.user.username.trim().length > 0))
  );
}

/**
 * Resolve identity only through the official Core session endpoint.
 * Core distinguishes anonymous requests from invalid or expired session cookies.
 * Network, malformed responses, timeouts and server failures remain unknown.
 */
export async function getSessionState(request) {
  if (typeof request !== "function") throw new TypeError("A session request function is required.");
  try {
    const profile = await request("/auth/me");
    return hasAuthenticatedProfile(profile) ? "authenticated" : "unavailable";
  } catch (error) {
    if (Number(error?.status) !== 401) return "unavailable";
    return error?.data?.error === "session_expired" || error?.code === "session_expired"
      ? "expired"
      : "unauthenticated";
  }
}

export async function resolvePostPolicyDestination(request) {
  const state = await getSessionState(request);
  return {
    state,
    destination: state === "authenticated" ? "/dashboard/" :
      state === "expired" ? "/account/" :
      state === "unauthenticated" ? "/register/" : null
  };
}

export async function guardPublicRoute({
  pathname = globalThis.location?.pathname || "/",
  search = globalThis.location?.search || "",
  request,
  replace = (url) => globalThis.location?.replace?.(url),
  documentElement = globalThis.document?.documentElement
} = {}) {
  if (!isGuardedPublicRoute(pathname, search)) return "not-applicable";
  const state = await getSessionState(request);
  const route = normaliseRoute(pathname);

  if (state === "authenticated") {
    if (documentElement) {
      documentElement.dataset.authRouteStatus = state;
      delete documentElement.dataset.authRoutePending;
    }
    if (route === "/register") {
      replace("/dashboard/");
      return "redirected";
    }
    return "authenticated";
  }

  if (state === "expired" && route === "/register") {
    if (documentElement) {
      documentElement.dataset.authRouteStatus = "expired";
      delete documentElement.dataset.authRoutePending;
    }
    replace("/account/");
    return "redirected";
  }

  if (documentElement) {
    documentElement.dataset.authRouteStatus = state;
    delete documentElement.dataset.authRoutePending;
  }
  return state;
}
