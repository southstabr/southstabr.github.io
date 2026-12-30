const DIRECTORY_STATUSES = new Set(["pending","active","blocked","deletion_pending","deleted"]);

function directoryStatusFromAccountStatus(value) {
  const status = String(value || "").trim().toLowerCase();
  if (DIRECTORY_STATUSES.has(status)) return status;
  if (status === "suspended" || status === "disabled") return "blocked";
  return "blocked";
}

export function createAccountDirectorySynchronizer({ directoryPool, accountPools }) {
  if (!directoryPool || !accountPools) throw new TypeError("Directory and account database pools are required.");

  async function ensureAccountDirectoryMapping(userId, shardId) {
    const database = accountPools[shardId];
    if (!database) throw new Error("The account shard for this session is not configured.");

    // Read only the minimum server-owned identity fields. Never trust a browser
    // supplied username, role, status, or shard when building the central route.
    const source = await database.query(
      "SELECT username_normalized,status FROM public.users WHERE id=$1 LIMIT 1",
      [userId]
    );
    const account = source.rows[0];
    if (!account) throw new Error("The signed-in account could not be found in its assigned shard.");

    const username = String(account.username_normalized || "").trim().toLowerCase();
    if (!username) throw new Error("The account has no valid central routing identifier.");
    const sourceStatus = directoryStatusFromAccountStatus(account.status);

    const client = await directoryPool.connect();
    let created = false;
    let accountStatus = sourceStatus;
    try {
      await client.query("BEGIN");
      const shard = await client.query(
        "SELECT shard_id FROM public.shard_registry WHERE shard_id=$1 FOR UPDATE",
        [shardId]
      );
      if (!shard.rowCount) throw new Error("The assigned account shard is not registered in DIRECTORY.");

      let mapping = await client.query(
        "SELECT shard_id,account_status,username_normalized FROM public.account_directory WHERE user_id=$1 FOR UPDATE",
        [userId]
      );

      if (mapping.rowCount) {
        const current = mapping.rows[0];
        if (current.shard_id !== shardId) {
          throw new Error("The central account route points to a different shard. Sign-in was stopped safely.");
        }
        accountStatus = current.account_status;
        if (current.username_normalized !== username) {
          await client.query(
            "UPDATE public.account_directory SET username_normalized=$2,updated_at=NOW() WHERE user_id=$1",
            [userId, username]
          );
        }
      } else {
        const inserted = await client.query(
          "INSERT INTO public.account_directory(user_id,username_normalized,shard_id,account_status) VALUES($1,$2,$3,$4) ON CONFLICT(user_id) DO NOTHING RETURNING user_id,account_status",
          [userId, username, shardId, sourceStatus]
        );
        if (inserted.rowCount) {
          created = true;
          accountStatus = inserted.rows[0].account_status;
          await client.query(
            "UPDATE public.shard_registry SET account_count=account_count+1,updated_at=NOW() WHERE shard_id=$1",
            [shardId]
          );
        } else {
          // A concurrent sign-in may have created the mapping after our read.
          mapping = await client.query(
            "SELECT shard_id,account_status,username_normalized FROM public.account_directory WHERE user_id=$1 FOR UPDATE",
            [userId]
          );
          if (!mapping.rowCount || mapping.rows[0].shard_id !== shardId) {
            throw new Error("A conflicting central account route already exists. Sign-in was stopped safely.");
          }
          accountStatus = mapping.rows[0].account_status;
          if (mapping.rows[0].username_normalized !== username) {
            await client.query(
              "UPDATE public.account_directory SET username_normalized=$2,updated_at=NOW() WHERE user_id=$1",
              [userId, username]
            );
          }
        }
      }

      await client.query("COMMIT");
      return { shardId, accountStatus, created };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  return { ensureAccountDirectoryMapping };
}
