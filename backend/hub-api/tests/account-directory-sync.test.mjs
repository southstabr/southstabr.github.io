import test from "node:test";
import assert from "node:assert/strict";
import { createAccountDirectorySynchronizer } from "../modules/account-directory-sync.mjs";

function fixture({ accountStatus = "active", existing = null, shardExists = true } = {}) {
  const mappings = new Map();
  if (existing) mappings.set("user-1", { ...existing });
  let accountCount = existing && existing.account_status !== "deleted" ? 1 : 0;
  let inserts = 0;
  let rollbacks = 0;
  const accountPools = {
    A: {
      async query(sql, params) {
        assert.match(sql, /SELECT username_normalized,status FROM public\.users/);
        assert.deepEqual(params, ["user-1"]);
        return { rowCount: 1, rows: [{ username_normalized: "owner.example", status: accountStatus }] };
      }
    }
  };
  const directoryPool = {
    async connect() {
      return {
        async query(sql, params = []) {
          if (sql === "BEGIN" || sql === "COMMIT") return { rowCount: 0, rows: [] };
          if (sql === "ROLLBACK") { rollbacks += 1; return { rowCount: 0, rows: [] }; }
          if (/SELECT shard_id FROM public\.shard_registry/.test(sql)) {
            return { rowCount: shardExists ? 1 : 0, rows: shardExists ? [{ shard_id: "A" }] : [] };
          }
          if (/SELECT shard_id,account_status,username_normalized FROM public\.account_directory/.test(sql)) {
            const row = mappings.get(params[0]);
            return { rowCount: row ? 1 : 0, rows: row ? [{ ...row }] : [] };
          }
          if (/INSERT INTO public\.account_directory/.test(sql)) {
            inserts += 1;
            if (mappings.has(params[0]) || [...mappings.values()].some(row => row.username_normalized === params[1])) {
              return { rowCount: 0, rows: [] };
            }
            const row = { user_id: params[0], username_normalized: params[1], shard_id: params[2], account_status: params[3] };
            mappings.set(params[0], row);
            return { rowCount: 1, rows: [{ user_id: row.user_id, account_status: row.account_status }] };
          }
          if (/UPDATE public\.account_directory SET username_normalized/.test(sql)) {
            const row = mappings.get(params[0]);
            if (row) row.username_normalized = params[1];
            return { rowCount: row ? 1 : 0, rows: [] };
          }
          if (/UPDATE public\.shard_registry SET account_count=account_count\+1/.test(sql)) {
            accountCount += 1;
            return { rowCount: 1, rows: [] };
          }
          throw new Error("Unexpected SQL in account-directory test: " + sql);
        },
        release() {}
      };
    }
  };
  return {
    synchronizer: createAccountDirectorySynchronizer({ directoryPool, accountPools }),
    mappings, get accountCount() { return accountCount; },
    get inserts() { return inserts; }, get rollbacks() { return rollbacks; }
  };
}

test("a valid pre-existing account gets its missing central route exactly once", async () => {
  const f = fixture();
  const first = await f.synchronizer.ensureAccountDirectoryMapping("user-1", "A");
  const second = await f.synchronizer.ensureAccountDirectoryMapping("user-1", "A");
  assert.deepEqual(first, { shardId: "A", accountStatus: "active", created: true });
  assert.deepEqual(second, { shardId: "A", accountStatus: "active", created: false });
  assert.equal(f.mappings.get("user-1").username_normalized, "owner.example");
  assert.equal(f.accountCount, 1);
  assert.equal(f.inserts, 1);
});

test("an existing DIRECTORY block is preserved instead of silently reactivating an account", async () => {
  const f = fixture({ existing: { username_normalized: "owner.example", shard_id: "A", account_status: "blocked" } });
  const result = await f.synchronizer.ensureAccountDirectoryMapping("user-1", "A");
  assert.equal(result.accountStatus, "blocked");
  assert.equal(result.created, false);
  assert.equal(f.mappings.get("user-1").account_status, "blocked");
  assert.equal(f.accountCount, 1);
  assert.equal(f.inserts, 0);
});

test("a mapping assigned to another shard is rejected and rolled back", async () => {
  const f = fixture({ existing: { username_normalized: "owner.example", shard_id: "B", account_status: "active" } });
  await assert.rejects(
    f.synchronizer.ensureAccountDirectoryMapping("user-1", "A"),
    /different shard/
  );
  assert.equal(f.rollbacks, 1);
});

test("non-active account states are mapped conservatively", async () => {
  const f = fixture({ accountStatus: "suspended" });
  const result = await f.synchronizer.ensureAccountDirectoryMapping("user-1", "A");
  assert.equal(result.accountStatus, "blocked");
});
test("unknown account states fail closed instead of creating an active DIRECTORY route", async () => {
  const f = fixture({ accountStatus: "legacy-unknown" });
  const result = await f.synchronizer.ensureAccountDirectoryMapping("user-1", "A");
  assert.equal(result.accountStatus, "blocked");
  assert.equal(f.mappings.get("user-1").account_status, "blocked");
});
