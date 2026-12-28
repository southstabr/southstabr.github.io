import test from "node:test";
import assert from "node:assert/strict";
import { pooledNeonConnectionString } from "../modules/neon-pooler.mjs";

test("DIRECTORY and account connection strings are forced through Neon transaction pooling", () => {
  const direct="postgresql://role:secret@ep-example-123.c-18.us-east-1.aws.neon.tech/neondb?sslmode=require";
  const pooled=pooledNeonConnectionString(direct,"ACCOUNTS A");
  assert.match(pooled,/ep-example-123-pooler\.c-18\.us-east-1\.aws\.neon\.tech/);
  assert.match(pooled,/sslmode=require/);
  assert.equal(pooledNeonConnectionString(pooled),pooled);
});

test("pooler conversion rejects malformed or non-Neon database URLs", () => {
  assert.throws(()=>pooledNeonConnectionString("not-a-url"),/URL is invalid/);
  assert.throws(()=>pooledNeonConnectionString("mysql://role:secret@db.example/neondb"),/must use PostgreSQL/);
  assert.throws(()=>pooledNeonConnectionString("postgresql://role:secret@db.example/neondb"),/not a Neon compute endpoint/);
});
