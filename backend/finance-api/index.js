/**
 * Retired legacy Finance Worker.
 *
 * Finance requests must enter through the current Finance ingress and be
 * authorised and executed by the Obsidian Worker. This module intentionally
 * contains no token verifier, database binding, D1 access, Neon URL, or
 * fallback authentication path.
 */
export default {
  async fetch() {
    return new Response(JSON.stringify({
      error: "legacy_finance_worker_retired",
      message: "Use the Southstabr Finance ingress. Identity and access decisions are owned by Obsidian."
    }), {
      status: 410,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff"
      }
    });
  }
};
