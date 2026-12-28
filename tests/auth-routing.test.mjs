import test from "node:test";
import assert from "node:assert/strict";
import {
  normaliseRoute,
  isGuardedPublicRoute,
  hasAuthenticatedProfile,
  guardPublicRoute
} from "../assets/js/shared/auth-routing.js";
import { isLanguageSwitcherRoute } from "../assets/js/shared/language-runtime.js";

test("normalises public paths and keeps hash fragments outside route matching", () => {
  assert.equal(normaliseRoute("/"), "/");
  assert.equal(normaliseRoute("/index.html"), "/");
  assert.equal(normaliseRoute("/account/"), "/account");
  assert.equal(normaliseRoute("/register/index.html"), "/register");
  assert.equal(isGuardedPublicRoute("/", ""), true);
  assert.equal(isGuardedPublicRoute("/account/", "?next=%2Fdashboard"), true);
  assert.equal(isGuardedPublicRoute("/register/", ""), true);
});

test("does not guard legal, renewal, product, or technical routes", () => {
  for (const path of ["/terms/", "/privacy/", "/renewal/", "/dictionary/", "/moneta/", "/recover/", "/auth/callback/"]) {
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
  assert.equal(hasAuthenticatedProfile({ user: null }), false);
  assert.equal(hasAuthenticatedProfile({}), false);
});

test("local browser previews use the injected session checker like the published routes", async () => {
  const destinations=[];
  const root={dataset:{authRoutePending:"true"}};
  const result=await guardPublicRoute({
    pathname:"/",hostname:"127.0.0.1",
    request:async()=>({user:{id:"preview-user"}}),
    replace:path=>destinations.push(path),
    documentElement:root
  });
  assert.equal(result,"redirected");
  assert.deepEqual(destinations,["/dashboard/"]);
  assert.equal(root.dataset.authRouteStatus,"authenticated");
  assert.equal("authRoutePending" in root.dataset,false);
});

test("redirects authenticated visitors only after the session endpoint confirms them", async () => {
  const root = { dataset: { authRoutePending: "true" } };
  const destinations = [];
  const result = await guardPublicRoute({
    pathname: "/",
    search: "",
    request: async path => {
      assert.equal(path, "/auth/me");
      return { user: { id: "u1", username: "person" }, access: { status: "renewal_due" } };
    },
    replace: path => destinations.push(path),
    documentElement: root
  });
  assert.equal(result, "redirected");
  assert.deepEqual(destinations, ["/dashboard/"]);
  assert.equal(root.dataset.authRouteStatus, "authenticated");
  assert.equal("authRoutePending" in root.dataset, false);
});

test("does not redirect while session initialisation is still pending", async () => {
  let resolveSession;
  const destinations = [];
  const root = { dataset: { authRoutePending: "true" } };
  const pending = guardPublicRoute({
    pathname: "/account/",
    request: () => new Promise(resolve => { resolveSession = resolve; }),
    replace: path => destinations.push(path),
    documentElement: root
  });
  assert.deepEqual(destinations, []);
  assert.equal(root.dataset.authRoutePending, "true");
  resolveSession({ user: { id: "u1", username: "person" }, access: { status: "renewal_due" } });
  assert.equal(await pending, "redirected");
  assert.deepEqual(destinations, ["/dashboard/"]);
});

test("allows anonymous visitors and treats expired sessions as unauthenticated", async () => {
  for (const request of [
    async () => { const error = new Error("expired"); error.status = 401; throw error; },
    async () => ({ user: null })
  ]) {
    const destinations = [];
    const root = { dataset: { authRoutePending: "true" } };
    const result = await guardPublicRoute({
      pathname: "/register/",
      request,
      replace: path => destinations.push(path),
      documentElement: root
    });
    assert.equal(result, "unauthenticated");
    assert.deepEqual(destinations, []);
    assert.equal("authRoutePending" in root.dataset, false);
  }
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

test("language selector is authorised on exactly the four Southstabr Core environments", () => {
  for (const path of ["/", "/dashboard/", "/account/", "/register/"]) {
    assert.equal(isLanguageSwitcherRoute(path), true, path);
  }
  for (const path of ["/terms/", "/privacy/", "/renewal/", "/dictionary/", "/moneta/", "/games/", "/recover/"]) {
    assert.equal(isLanguageSwitcherRoute(path), false, path);
  }
});
