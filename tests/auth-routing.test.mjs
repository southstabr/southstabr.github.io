import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  normaliseRoute,
  isGuardedPublicRoute,
  hasAuthenticatedProfile,
  getSessionState,
  resolvePostPolicyDestination,
  guardPublicRoute,
  isOwnerRedirectRoute,
  getOwnerSessionState,
  guardOwnerRoute
} from "../assets/js/shared/auth-routing.js";
import { isLanguageSwitcherRoute } from "../assets/js/shared/language-runtime.js";

test("normalises public paths and keeps hash fragments outside route matching", () => {
  assert.equal(normaliseRoute("/"), "/");
  assert.equal(normaliseRoute("/index.html"), "/");
  assert.equal(normaliseRoute("/account/"), "/account");
  assert.equal(normaliseRoute("/register/index.html"), "/register");
  assert.equal(isGuardedPublicRoute("/", ""), false);
  assert.equal(isGuardedPublicRoute("/account/", "?next=%2Fdashboard"), true);
  assert.equal(isGuardedPublicRoute("/register/", ""), true);
});

test("keeps the homepage and both legal documents public", () => {
  for (const path of ["/", "/terms/", "/privacy/", "/terms/#accounts", "/privacy/#privacy-rights"]) {
    assert.equal(isGuardedPublicRoute(path, ""), false, path);
  }
});

test("does not guard renewal, product, or technical routes", () => {
  for (const path of ["/renewal/", "/dictionary/", "/moneta/", "/recover/", "/auth/callback/"]) {
    assert.equal(isGuardedPublicRoute(path, ""), false, path);
  }
});

test("preserves account payment callbacks", () => {
  assert.equal(isGuardedPublicRoute("/account/", "?payment=pending"), false);
  assert.equal(isGuardedPublicRoute("/account/", "?payment=return&order_nsu=123"), false);
  assert.equal(isGuardedPublicRoute("/account/", "?payment=failed"), true);
});

test("recognises only a real profile response as an authenticated session", () => {
  assert.equal(hasAuthenticatedProfile({ user: { id: "u1", username: "person" } }), true);
  assert.equal(hasAuthenticatedProfile({ user: { username: "person" } }), true);
  assert.equal(hasAuthenticatedProfile({ user: { id: "" } }), false);
  assert.equal(hasAuthenticatedProfile({ user: { username: "   " } }), false);
  assert.equal(hasAuthenticatedProfile({ user: null }), false);
  assert.equal(hasAuthenticatedProfile({}), false);
});

test("resolves post-policy destination only after the official session response", async () => {
  const calls = [];
  const authenticated = await resolvePostPolicyDestination(async path => {
    calls.push(path);
    return { user: { id: "u1" } };
  });
  assert.deepEqual(calls, ["/auth/me"]);
  assert.deepEqual(authenticated, { state: "authenticated", destination: "/dashboard/" });

  const guest = await resolvePostPolicyDestination(async () => {
    const error = new Error("not signed in");
    error.status = 401;
    error.code = "unauthorized";
    error.data = { error: "unauthorized" };
    throw error;
  });
  assert.deepEqual(guest, { state: "unauthenticated", destination: "/register/" });

  const expired = await resolvePostPolicyDestination(async () => {
    const error = new Error("session expired");
    error.status = 401;
    error.code = "session_expired";
    error.data = { error: "session_expired" };
    throw error;
  });
  assert.deepEqual(expired, { state: "expired", destination: "/account/" });

  const malformed = await resolvePostPolicyDestination(async () => ({ user: null }));
  assert.deepEqual(malformed, { state: "unavailable", destination: null });

  const unavailable = await resolvePostPolicyDestination(async () => {
    const error = new Error("network unavailable");
    error.status = 503;
    throw error;
  });
  assert.deepEqual(unavailable, { state: "unavailable", destination: null });
});

test("keeps an authenticated member on sign-in access but redirects account creation to the dashboard", async () => {
  const destinations = [];
  const root = { dataset: { authRoutePending: "true" } };
  const accountResult = await guardPublicRoute({
    pathname: "/account/",
    request: async () => ({ user: { id: "u1", username: "person" } }),
    replace: path => destinations.push(path),
    documentElement: root
  });
  assert.equal(accountResult, "authenticated");
  assert.deepEqual(destinations, []);
  assert.equal(root.dataset.authRouteStatus, "authenticated");
  assert.equal("authRoutePending" in root.dataset, false);

  const registerRoot = { dataset: { authRoutePending: "true" } };
  const registerResult = await guardPublicRoute({
    pathname: "/register/",
    request: async () => ({ user: { id: "u1", username: "person" } }),
    replace: path => destinations.push(path),
    documentElement: registerRoot
  });
  assert.equal(registerResult, "redirected");
  assert.deepEqual(destinations, ["/dashboard/"]);
  assert.equal(registerRoot.dataset.authRouteStatus, "authenticated");
});

test("keeps anonymous visitors on registration and routes expired sessions to sign-in", async () => {
  const anonymous = async () => {
    const error = new Error("not signed in");
    error.status = 401;
    error.code = "unauthorized";
    error.data = { error: "unauthorized" };
    throw error;
  };
  const expired = async () => {
    const error = new Error("session expired");
    error.status = 401;
    error.code = "session_expired";
    error.data = { error: "session_expired" };
    throw error;
  };

  const destinations = [];
  const anonymousRoot = { dataset: { authRoutePending: "true" } };
  const anonymousResult = await guardPublicRoute({
    pathname: "/register/",
    request: anonymous,
    replace: path => destinations.push(path),
    documentElement: anonymousRoot
  });
  assert.equal(anonymousResult, "unauthenticated");
  assert.deepEqual(destinations, []);
  assert.equal(anonymousRoot.dataset.authRouteStatus, "unauthenticated");
  assert.equal("authRoutePending" in anonymousRoot.dataset, false);

  const expiredRegisterRoot = { dataset: { authRoutePending: "true" } };
  const expiredRegisterResult = await guardPublicRoute({
    pathname: "/register/",
    request: expired,
    replace: path => destinations.push(path),
    documentElement: expiredRegisterRoot
  });
  assert.equal(expiredRegisterResult, "redirected");
  assert.deepEqual(destinations, ["/account/"]);
  assert.equal(expiredRegisterRoot.dataset.authRouteStatus, "expired");
  assert.equal("authRoutePending" in expiredRegisterRoot.dataset, false);

  const expiredAccountRoot = { dataset: { authRoutePending: "true" } };
  const expiredAccountResult = await guardPublicRoute({
    pathname: "/account/",
    request: expired,
    replace: path => destinations.push(path),
    documentElement: expiredAccountRoot
  });
  assert.equal(expiredAccountResult, "expired");
  assert.deepEqual(destinations, ["/account/"]);
  assert.equal(expiredAccountRoot.dataset.authRouteStatus, "expired");
});

test("does not redirect when the session service is unavailable", async () => {
  const destinations = [];
  const root = { dataset: { authRoutePending: "true" } };
  const error = new Error("network unavailable");
  error.status = 0;
  const result = await guardPublicRoute({
    pathname: "/account/",
    request: async () => { throw error; },
    replace: path => destinations.push(path),
    documentElement: root
  });
  assert.equal(result, "unavailable");
  assert.deepEqual(destinations, []);
  assert.equal(root.dataset.authRouteStatus, "unavailable");
});

test("Core distinguishes an absent session from an invalid or expired session cookie", async () => {
  const source = await readFile(new URL("../backend/hub-api/index.mjs", import.meta.url), "utf8");
  assert.match(source, /async function me\(req, origin\)[\s\S]*?const token = sessionToken\(req\);[\s\S]*?error:"session_expired"[\s\S]*?error:"unauthorized"/);
});

test("language selector is authorised on exactly the four Southstabr Core environments", () => {
  for (const path of ["/", "/dashboard/", "/account/", "/register/"]) {
    assert.equal(isLanguageSwitcherRoute(path), true, path);
  }
  for (const path of ["/terms/", "/privacy/", "/renewal/", "/dictionary/", "/moneta/", "/games/", "/recover/"]) {
    assert.equal(isLanguageSwitcherRoute(path), false, path);
  }
});


test("only customer-facing entry routes are guarded for the single owner session", () => {
  for (const path of ["/", "/index.html", "/account/", "/account/index.html", "/register/", "/register/index.html", "/dashboard/", "/dashboard/index.html"]) {
    assert.equal(isOwnerRedirectRoute(path), true, path);
  }
  for (const path of ["/control/", "/control/index.html", "/admin/", "/admin/index.html", "/terms/", "/privacy/", "/dictionary/", "/moneta/"]) {
    assert.equal(isOwnerRedirectRoute(path), false, path);
  }
});

test("recognises only a verified owner response as an active owner session", async () => {
  assert.equal(await getOwnerSessionState(async path => {
    assert.equal(path, "/admin/auth/me");
    return { ok: true, user: { role: "admin", username: "owner" } };
  }), "authenticated");

  assert.equal(await getOwnerSessionState(async () => {
    const error = new Error("No owner session");
    error.status = 401;
    throw error;
  }), "unauthenticated");

  assert.equal(await getOwnerSessionState(async () => {
    const error = new Error("Core unavailable");
    error.status = 503;
    throw error;
  }), "unavailable");

  assert.equal(await getOwnerSessionState(async () => ({ ok: true, user: { role: "member" } })), "unavailable");
});

test("redirects an active administrator from home, login, registration and customer dashboard to /admin/", async () => {
  for (const path of ["/", "/account/", "/register/", "/dashboard/"]) {
    const destinations = [];
    const root = { dataset: { ownerRoutePending: "true" } };
    const result = await guardOwnerRoute({
      pathname: path,
      request: async requestedPath => {
        assert.equal(requestedPath, "/admin/auth/me");
        return { ok: true, user: { role: "admin", username: "owner" } };
      },
      replace: destination => destinations.push(destination),
      documentElement: root
    });
    assert.equal(result, "redirected", path);
    assert.deepEqual(destinations, ["/admin/"], path);
    assert.equal(root.dataset.ownerRouteStatus, "authenticated");
    assert.equal("ownerRoutePending" in root.dataset, false);
  }
});

test("does not redirect an anonymous visitor or mask an owner-service outage", async () => {
  const destinations = [];
  const root = { dataset: { ownerRoutePending: "true" } };
  const anonymous = await guardOwnerRoute({
    pathname: "/",
    request: async () => {
      const error = new Error("No owner session");
      error.status = 401;
      throw error;
    },
    replace: destination => destinations.push(destination),
    documentElement: root
  });
  assert.equal(anonymous, "unauthenticated");
  assert.deepEqual(destinations, []);
  assert.equal(root.dataset.ownerRouteStatus, "unauthenticated");

  const unavailableRoot = { dataset: { ownerRoutePending: "true" } };
  const unavailable = await guardOwnerRoute({
    pathname: "/account/",
    request: async () => {
      const error = new Error("Core unavailable");
      error.status = 503;
      throw error;
    },
    replace: destination => destinations.push(destination),
    documentElement: unavailableRoot
  });
  assert.equal(unavailable, "unavailable");
  assert.deepEqual(destinations, []);
  assert.equal(unavailableRoot.dataset.ownerRouteStatus, "unavailable");
});
