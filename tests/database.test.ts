import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const owner = "10000000-0000-4000-8000-000000000001";
const unauthorized = "10000000-0000-4000-8000-000000000002";

test("database migration restricts access, cascades deletes and reserves usage", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated;
      insert into auth.users values ('${owner}'), ('${unauthorized}');
    `);
    await db.exec(await readFile(new URL("../supabase/migrations/202612080001_jarvis_live.sql", import.meta.url), "utf8"));
    await db.query("insert into public.jarvis_owner(user_id) values ($1)", [owner]);
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [owner]);

    const id = (await db.query<{ id: string }>("insert into public.jarvis_threads(title) values ('First') returning id")).rows[0].id;
    await db.query("insert into public.jarvis_messages(thread_id,role,text,source) values ($1, 'user', 'Hello', 'text')", [id]);
    await db.exec("insert into public.jarvis_memories(title,category,detail) values ('Favorite', 'Preferences', 'Gold')");
    await assert.rejects(db.query("select public.jarvis_reserve_usage($1,'text','test',20)", [owner]), /permission denied/);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [unauthorized]);
    assert.equal((await db.query("select * from public.jarvis_memories")).rows.length, 0);
    assert.equal((await db.query("select * from public.jarvis_messages")).rows.length, 0);
    await assert.rejects(db.exec("insert into public.jarvis_threads(title) values ('Unauthorized')"), /row-level security/);
    await assert.rejects(db.exec("select * from public.jarvis_owner"), /permission denied/);

    await db.exec("reset role; set role service_role");
    const reserve = (id: string, kind: string, price: number) => db.query<{ id: string | null }>(
      "select public.jarvis_reserve_usage($1,$2,'test',$3) id", [id, kind, price],
    );
    assert.equal((await reserve(unauthorized, "text", 100)).rows[0].id, null);
    assert.ok((await reserve(owner, "text", 499_900)).rows[0].id);
    assert.equal((await reserve(owner, "text", 101)).rows[0].id, null);
    assert.ok((await reserve(owner, "voice", 100)).rows[0].id);

    await db.exec("reset role; set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [owner]);
    await db.query("delete from public.jarvis_threads where id = $1", [id]);
    assert.equal((await db.query("select * from public.jarvis_messages")).rows.length, 0);
  } finally {
    await db.close();
  }
});

test("workspace and appearance migrations preserve existing settings and enforce owner access", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated;
      insert into auth.users values ('${owner}'), ('${unauthorized}');
    `);
    for (const name of ["202612080001_jarvis_live.sql", "202612080002_workspace_mode.sql", "202612080003_appearance.sql"]) {
      await db.exec(await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), "utf8"));
    }
    await db.query("insert into public.jarvis_owner(user_id) values ($1)", [owner]);
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [owner]);
    await db.exec("insert into public.jarvis_settings(daily_text) values (25)");
    await db.exec("insert into public.jarvis_settings(workspace_mode) values ('work') on conflict(user_id) do update set workspace_mode = excluded.workspace_mode");
    await db.query("insert into public.jarvis_settings(appearance) values ($1::jsonb) on conflict(user_id) do update set appearance = excluded.appearance", [JSON.stringify({ primary: "#68caff" })]);
    const value = await db.query("select workspace_mode, daily_text, appearance from public.jarvis_settings");
    assert.deepEqual(value.rows, [{ workspace_mode: "work", daily_text: 25, appearance: { primary: "#68caff" } }]);
    await assert.rejects(db.exec("update public.jarvis_settings set appearance = 'true'::jsonb"), /check constraint/);
    await assert.rejects(db.exec("update public.jarvis_settings set workspace_mode = 'invalid'"), /check constraint/);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [unauthorized]);
    assert.equal((await db.query("select workspace_mode, appearance from public.jarvis_settings")).rows.length, 0);
    await assert.rejects(db.exec("insert into public.jarvis_settings(workspace_mode) values ('personal')"), /row-level security/);
  } finally { await db.close(); }
});
