import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd(), true);

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const USERS = {
  owner: {
    id: "454ebc04-3520-450d-b57b-c52ca1b5fef1",
    email: process.env.RLS_TEST_OWNER_EMAIL,
    password: process.env.RLS_TEST_OWNER_PASSWORD,
  },
  admin: {
    id: "9f257380-637f-4f86-a0b7-bb095c2776af",
    email: process.env.RLS_TEST_ADMIN_EMAIL,
    password: process.env.RLS_TEST_ADMIN_PASSWORD,
  },
  member: {
    id: "ecfb3956-21f3-4280-8f76-e8426b1794ca",
    email: process.env.RLS_TEST_MEMBER_EMAIL,
    password: process.env.RLS_TEST_MEMBER_PASSWORD,
  },
};

const NOTIFICATIONS = {
  owner: "a1000000-0000-4000-8000-000000000001",
  admin: "a1000000-0000-4000-8000-000000000002",
  member: "a1000000-0000-4000-8000-000000000003",
};

const notificationIds = Object.values(NOTIFICATIONS);
const profileIds = Object.values(USERS).map((user) => user.id);

if (!URL || !ANON_KEY) {
  throw new Error("Missing Supabase URL or anon key.");
}

const clients = Object.fromEntries(
  [...Object.keys(USERS), "anonymous"].map((role) => [
    role,
    createClient(URL, ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    }),
  ]),
);

const results = { passed: 0, failed: 0 };
const originalProfiles = new Map();
const changedNotifications = new Set();

function check(description, passed, details = "") {
  if (passed) {
    results.passed++;
    console.log(`PASS ${description}`);
  } else {
    results.failed++;
    console.error(`FAIL ${description}${details ? ` — ${details}` : ""}`);
  }
}

async function loginUsers() {
  for (const role of Object.keys(USERS)) {
    const user = USERS[role];

    const { data, error } = await clients[role].auth.signInWithPassword({
      email: user.email,
      password: user.password,
    });

    if (error || data.user?.id !== user.id) {
      throw new Error(
        `${role} login failed or ID mismatch: ${error?.message ?? ""}`,
      );
    }

    console.log(`${role.toUpperCase()} login: SUCCESS`);
  }
}

async function verifyProfiles() {
  console.log("\nPROFILE VISIBILITY:");

  for (const role of [...Object.keys(USERS), "anonymous"]) {
    const { data, error } = await clients[role]
      .from("profiles")
      .select("id, full_name, avatar_url")
      .in("id", profileIds);

    check(
      `${role} can read the three profiles visible through the public project`,
      !error && data?.length === 3,
      error?.message ?? `Expected 3 profiles, received ${data?.length ?? 0}`,
    );
  }

  console.log("\nPROFILE EMAIL PRIVACY:");

  for (const role of ["owner", "anonymous"]) {
    const userId = USERS.owner.id;

    const { error } = await clients[role]
      .from("profiles")
      .select("email")
      .eq("id", userId);

    check(
      `${role} cannot read profile email`,
      Boolean(error),
      "Email query unexpectedly succeeded",
    );
  }
}

async function verifyProfileUpdates() {
  console.log("\nPROFILE UPDATE AUTHORIZATION:");

  for (const role of Object.keys(USERS)) {
    const user = USERS[role];
    const client = clients[role];

    const { data: profile, error: readError } = await client
      .from("profiles")
      .select("id, full_name")
      .eq("id", user.id)
      .single();

    if (readError || !profile) {
      check(
        `${role} can load own profile for update test`,
        false,
        readError?.message,
      );
      continue;
    }

    originalProfiles.set(role, profile.full_name);

    const temporaryName = `RLS TEST TEMP ${role.toUpperCase()}`;

    const { data, error } = await client
      .from("profiles")
      .update({ full_name: temporaryName })
      .eq("id", user.id)
      .select("id");

    check(
      `${role} can update own profile`,
      !error && data?.length === 1,
      error?.message ?? "No profile row updated",
    );
  }

  const adminId = USERS.admin.id;

  const { data: adminProfile, error: adminReadError } = await clients.owner
    .from("profiles")
    .select("id, full_name")
    .eq("id", adminId)
    .single();

  if (adminReadError || !adminProfile) {
    check(
      "Owner cannot load admin profile for update test",
      false,
      adminReadError?.message,
    );
  } else {
    const { data, error } = await clients.owner
      .from("profiles")
      .update({ full_name: adminProfile.full_name })
      .eq("id", adminId)
      .select("id");

    check(
      "Owner cannot update another user's profile",
      !error && data?.length === 0,
      error?.message ?? `Unexpectedly updated ${data?.length ?? 0} rows`,
    );
  }
}

async function verifyNotificationIsolation() {
  console.log("\nNOTIFICATION READ ISOLATION:");

  for (const role of Object.keys(USERS)) {
    const ownId = NOTIFICATIONS[role];

    const { data, error } = await clients[role]
      .from("notifications")
      .select("id, recipient_id, type, payload, read_at")
      .in("id", notificationIds);

    check(
      `${role} can read only their own notification`,
      !error &&
        data?.length === 1 &&
        data[0].id === ownId &&
        data[0].recipient_id === USERS[role].id,
      error?.message ?? `Unexpected notification rows: ${data?.length ?? 0}`,
    );
  }

  const { data: anonymousData, error: anonymousError } = await clients.anonymous
    .from("notifications")
    .select("id")
    .in("id", notificationIds);

  check(
    "Anonymous cannot read notifications",
    Boolean(anonymousError) || anonymousData?.length === 0,
    anonymousError?.message ?? `Received ${anonymousData?.length ?? 0} rows`,
  );
}

async function verifyNotificationUpdates() {
  console.log("\nNOTIFICATION READ STATE:");

  for (const role of Object.keys(USERS)) {
    const client = clients[role];
    const ownId = NOTIFICATIONS[role];

    const { data, error } = await client
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", ownId)
      .select("id, read_at");

    if (!error && data?.length === 1) {
      changedNotifications.add(role);
    }

    check(
      `${role} can update own notification read_at`,
      !error && data?.length === 1 && data[0].read_at !== null,
      error?.message ?? "Expected one updated notification",
    );
  }

  const { data, error } = await clients.owner
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", NOTIFICATIONS.admin)
    .select("id");

  check(
    "Owner cannot update admin notification",
    !error && data?.length === 0,
    error?.message ?? `Unexpectedly updated ${data?.length ?? 0} rows`,
  );
}

async function verifySensitiveNotificationColumns() {
  console.log("\nNOTIFICATION COLUMN PROTECTION:");

  const ownerClient = clients.owner;
  const ownerNotification = NOTIFICATIONS.owner;

  const attempts = [
    ["recipient_id", { recipient_id: USERS.admin.id }],
    ["type", { type: "rls_test_modified" }],
    ["payload", { payload: { message: "Modified by client" } }],
  ];

  for (const [column, values] of attempts) {
    const { error } = await ownerClient
      .from("notifications")
      .update(values)
      .eq("id", ownerNotification);

    check(
      `Client cannot update notification ${column}`,
      Boolean(error),
      "Sensitive column update unexpectedly succeeded",
    );
  }
}

async function verifyNotificationInsertDelete() {
  console.log("\nNOTIFICATION INSERT AND DELETE:");

  const { error: insertError } = await clients.owner
    .from("notifications")
    .insert({
      recipient_id: USERS.owner.id,
      type: "rls_test_client_insert",
      payload: { message: "Should be rejected" },
    });

  check(
    "Authenticated user cannot insert notifications directly",
    Boolean(insertError),
    "Notification insert unexpectedly succeeded",
  );

  const { error: deleteError } = await clients.owner
    .from("notifications")
    .delete()
    .eq("id", NOTIFICATIONS.owner);

  check(
    "Authenticated user cannot delete own notification directly",
    Boolean(deleteError),
    "Notification delete unexpectedly succeeded",
  );
}

async function restoreTestChanges() {
  console.log("\nRESTORE TEST CHANGES:");

  for (const role of Object.keys(USERS)) {
    if (!originalProfiles.has(role)) continue;

    const { error } = await clients[role]
      .from("profiles")
      .update({ full_name: originalProfiles.get(role) })
      .eq("id", USERS[role].id);

    check(`${role} profile restored`, !error, error?.message ?? "");
  }

  for (const role of changedNotifications) {
    const { error } = await clients[role]
      .from("notifications")
      .update({ read_at: null })
      .eq("id", NOTIFICATIONS[role]);

    check(
      `${role} notification read_at restored`,
      !error,
      error?.message ?? "",
    );
  }
}

async function main() {
  try {
    console.log("AUTHENTICATION:");
    await loginUsers();

    await verifyProfiles();
    await verifyProfileUpdates();
    await verifyNotificationIsolation();
    await verifyNotificationUpdates();
    await verifySensitiveNotificationColumns();
    await verifyNotificationInsertDelete();
  } catch (error) {
    results.failed++;
    console.error(`\nTEST EXECUTION ERROR: ${error.message}`);
  } finally {
    await restoreTestChanges();

    for (const client of Object.values(clients)) {
      await client.auth.signOut();
    }
  }

  console.log("\nSUMMARY:");
  console.log(`Passed: ${results.passed}`);
  console.log(`Failed: ${results.failed}`);

  if (results.failed > 0) {
    process.exitCode = 1;
  }
}

main();
