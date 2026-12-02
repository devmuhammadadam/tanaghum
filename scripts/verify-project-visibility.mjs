import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd(), true);

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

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

const PROJECTS = {
  public: {
    id: "51946bdc-9025-4c9f-90bd-6e4c5c0bf765",
    name: "RLS Verification Project",
  },
  private: {
    id: "07dee832-57d9-4069-92b8-dd99ab4ad44f",
    name: "RLS Private Verification Project",
  },
};

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error("Missing Supabase URL or anon key.");
}

for (const [role, user] of Object.entries(USERS)) {
  if (!user.email || !user.password) {
    throw new Error(`Missing credentials for ${role}. Check .env.local.`);
  }
}

function createSupabaseClient() {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

const clients = {
  owner: createSupabaseClient(),
  admin: createSupabaseClient(),
  member: createSupabaseClient(),
  anonymous: createSupabaseClient(),
};

const results = {
  passed: 0,
  failed: 0,
};

let publicTaskId;
let privateTaskId;
let publicCommentId;
let privateCommentId;

function logResult(description, passed, details = "") {
  if (passed) {
    results.passed++;
    console.log(`PASS ${description}`);
  } else {
    results.failed++;
    console.error(`FAIL ${description}${details ? ` — ${details}` : ""}`);
  }
}

async function loginUsers() {
  for (const role of ["owner", "admin", "member"]) {
    const user = USERS[role];

    const { data, error } = await clients[role].auth.signInWithPassword({
      email: user.email,
      password: user.password,
    });

    if (error || !data.user) {
      throw new Error(`${role} login failed: ${error?.message}`);
    }

    if (data.user.id !== user.id) {
      throw new Error(`${role} account ID does not match expected ID.`);
    }

    console.log(`${role.toUpperCase()} login: SUCCESS`);
  }
}

async function verifyProject(project, expectedVisibility) {
  const { data, error } = await clients.owner
    .from("projects")
    .select("id, name, visibility, owner_id")
    .eq("id", project.id)
    .single();

  if (error) {
    throw new Error(`Cannot verify ${project.name}: ${error.message}`);
  }

  if (
    data.visibility !== expectedVisibility ||
    data.owner_id !== USERS.owner.id
  ) {
    throw new Error(`Unexpected configuration for ${project.name}.`);
  }
}

async function createTestData() {
  for (const [visibility, project] of Object.entries(PROJECTS)) {
    const { data: task, error: taskError } = await clients.owner
      .from("tasks")
      .insert({
        project_id: project.id,
        title: `RLS VISIBILITY TEST ${visibility.toUpperCase()}`,
        description: "Temporary task for project visibility verification.",
        status: "todo",
        priority: "medium",
      })
      .select("id")
      .single();

    if (taskError || !task) {
      throw new Error(
        `Cannot create ${visibility} test task: ${taskError?.message}`,
      );
    }

    if (visibility === "public") {
      publicTaskId = task.id;
    } else {
      privateTaskId = task.id;
    }

    const { data: comment, error: commentError } = await clients.owner
      .from("task_comments")
      .insert({
        task_id: task.id,
        content: `RLS VISIBILITY TEST ${visibility.toUpperCase()} COMMENT`,
      })
      .select("id")
      .single();

    if (commentError || !comment) {
      throw new Error(
        `Cannot create ${visibility} test comment: ${commentError?.message}`,
      );
    }

    if (visibility === "public") {
      publicCommentId = comment.id;
    } else {
      privateCommentId = comment.id;
    }
  }

  console.log("Temporary public/private tasks and comments: CREATED");
}

async function expectVisible(client, table, id, description) {
  const { data, error } = await client.from(table).select("id").eq("id", id);

  logResult(
    description,
    !error && data?.length === 1,
    error?.message || `Expected 1 row, received ${data?.length ?? 0}`,
  );
}

async function expectHidden(client, table, id, description) {
  const { data, error } = await client.from(table).select("id").eq("id", id);

  logResult(
    description,
    !error && data?.length === 0,
    error?.message || `Expected 0 rows, received ${data?.length ?? 0}`,
  );
}

async function verifyVisibility() {
  console.log("\nPROJECT VISIBILITY:");

  await expectVisible(
    clients.owner,
    "projects",
    PROJECTS.public.id,
    "Owner can read public project",
  );

  await expectVisible(
    clients.owner,
    "projects",
    PROJECTS.private.id,
    "Owner can read private project",
  );

  await expectVisible(
    clients.admin,
    "projects",
    PROJECTS.public.id,
    "Admin can read public project",
  );

  await expectVisible(
    clients.member,
    "projects",
    PROJECTS.public.id,
    "Member can read public project",
  );

  await expectHidden(
    clients.admin,
    "projects",
    PROJECTS.private.id,
    "Admin cannot read private project",
  );

  await expectHidden(
    clients.member,
    "projects",
    PROJECTS.private.id,
    "Member cannot read private project",
  );

  await expectVisible(
    clients.anonymous,
    "projects",
    PROJECTS.public.id,
    "Anonymous can read public project",
  );

  await expectHidden(
    clients.anonymous,
    "projects",
    PROJECTS.private.id,
    "Anonymous cannot read private project",
  );

  console.log("\nTASK VISIBILITY:");

  await expectVisible(
    clients.owner,
    "tasks",
    publicTaskId,
    "Owner can read public project task",
  );

  await expectVisible(
    clients.owner,
    "tasks",
    privateTaskId,
    "Owner can read private project task",
  );

  await expectVisible(
    clients.admin,
    "tasks",
    publicTaskId,
    "Admin can read public project task",
  );

  await expectVisible(
    clients.member,
    "tasks",
    publicTaskId,
    "Member can read public project task",
  );

  await expectHidden(
    clients.admin,
    "tasks",
    privateTaskId,
    "Admin cannot read private project task",
  );

  await expectHidden(
    clients.member,
    "tasks",
    privateTaskId,
    "Member cannot read private project task",
  );

  await expectVisible(
    clients.anonymous,
    "tasks",
    publicTaskId,
    "Anonymous can read public project task",
  );

  await expectHidden(
    clients.anonymous,
    "tasks",
    privateTaskId,
    "Anonymous cannot read private project task",
  );

  console.log("\nCOMMENT VISIBILITY:");

  await expectVisible(
    clients.owner,
    "task_comments",
    publicCommentId,
    "Owner can read public project comment",
  );

  await expectVisible(
    clients.owner,
    "task_comments",
    privateCommentId,
    "Owner can read private project comment",
  );

  await expectVisible(
    clients.admin,
    "task_comments",
    publicCommentId,
    "Admin can read public project comment",
  );

  await expectVisible(
    clients.member,
    "task_comments",
    publicCommentId,
    "Member can read public project comment",
  );

  await expectHidden(
    clients.admin,
    "task_comments",
    privateCommentId,
    "Admin cannot read private project comment",
  );

  await expectHidden(
    clients.member,
    "task_comments",
    privateCommentId,
    "Member cannot read private project comment",
  );

  await expectVisible(
    clients.anonymous,
    "task_comments",
    publicCommentId,
    "Anonymous can read public project comment",
  );

  await expectHidden(
    clients.anonymous,
    "task_comments",
    privateCommentId,
    "Anonymous cannot read private project comment",
  );
}

async function verifyAnonymousWritesDenied() {
  console.log("\nANONYMOUS WRITE ACCESS:");

  const { data: taskData, error: taskError } = await clients.anonymous
    .from("tasks")
    .insert({
      project_id: PROJECTS.public.id,
      title: "RLS VISIBILITY TEST ANONYMOUS TASK",
      status: "todo",
      priority: "low",
    })
    .select("id");

  if (taskData?.length) {
    await clients.owner
      .from("tasks")
      .delete()
      .in(
        "id",
        taskData.map((task) => task.id),
      );
  }

  logResult(
    "Anonymous cannot create a task in public project",
    Boolean(taskError),
    taskError?.message || "Unexpected task creation",
  );

  const { data: commentData, error: commentError } = await clients.anonymous
    .from("task_comments")
    .insert({
      task_id: publicTaskId,
      content: "RLS VISIBILITY TEST ANONYMOUS COMMENT",
    })
    .select("id");

  if (commentData?.length) {
    await clients.owner
      .from("task_comments")
      .delete()
      .in(
        "id",
        commentData.map((comment) => comment.id),
      );
  }

  logResult(
    "Anonymous cannot create a comment in public project",
    Boolean(commentError),
    commentError?.message || "Unexpected comment creation",
  );
}

async function cleanup() {
  console.log("\nCLEANUP:");

  let cleanupFailed = false;

  if (publicCommentId || privateCommentId) {
    const ids = [publicCommentId, privateCommentId].filter(Boolean);

    const { error } = await clients.owner
      .from("task_comments")
      .delete()
      .in("id", ids);

    if (error) {
      cleanupFailed = true;
      console.error(`Comment cleanup failed: ${error.message}`);
    } else {
      console.log("Temporary comments cleanup: SUCCESS");
    }
  }

  if (publicTaskId || privateTaskId) {
    const ids = [publicTaskId, privateTaskId].filter(Boolean);

    const { error } = await clients.owner.from("tasks").delete().in("id", ids);

    if (error) {
      cleanupFailed = true;
      console.error(`Task cleanup failed: ${error.message}`);
    } else {
      console.log("Temporary tasks cleanup: SUCCESS");
    }
  }

  if (cleanupFailed) {
    results.failed++;
  }

  return !cleanupFailed;
}

async function main() {
  let setupCompleted = false;

  try {
    console.log("AUTHENTICATION:");
    await loginUsers();

    console.log("\nPROJECT CONFIGURATION:");
    await verifyProject(PROJECTS.public, "public");
    await verifyProject(PROJECTS.private, "private");
    console.log("Public/private project configuration: VERIFIED");

    await createTestData();
    setupCompleted = true;

    await verifyVisibility();
    await verifyAnonymousWritesDenied();
  } catch (error) {
    console.error(`\nTEST EXECUTION ERROR: ${error.message}`);
    results.failed++;
  } finally {
    if (setupCompleted || publicTaskId || privateTaskId) {
      await cleanup();
    }
  }

  console.log("\nSUMMARY:");
  console.log(`Passed: ${results.passed}`);
  console.log(`Failed: ${results.failed}`);

  for (const client of Object.values(clients)) {
    await client.auth.signOut();
  }

  if (results.failed > 0) {
    process.exitCode = 1;
  }
}

main();
