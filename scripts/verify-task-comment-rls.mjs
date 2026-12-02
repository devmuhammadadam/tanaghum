import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd(), true);

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const projectId = "51946bdc-9025-4c9f-90bd-6e4c5c0bf765";

const users = {
  owner: {
    label: "Owner",
    id: "454ebc04-3520-450d-b57b-c52ca1b5fef1",
    email: process.env.RLS_TEST_OWNER_EMAIL,
    password: process.env.RLS_TEST_OWNER_PASSWORD,
  },
  admin: {
    label: "Admin",
    id: "9f257380-637f-4f86-a0b7-bb095c2776af",
    email: process.env.RLS_TEST_ADMIN_EMAIL,
    password: process.env.RLS_TEST_ADMIN_PASSWORD,
  },
  member: {
    label: "Member",
    id: "ecfb3956-21f3-4280-8f76-e8426b1794ca",
    email: process.env.RLS_TEST_MEMBER_EMAIL,
    password: process.env.RLS_TEST_MEMBER_PASSWORD,
  },
};

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Supabase URL or anon key is missing.");
}

for (const [role, user] of Object.entries(users)) {
  if (!user.email || !user.password) {
    throw new Error(`Missing credentials for ${role}.`);
  }
}

const clients = {};
const authenticatedRoles = new Set();

const createdTaskIds = [];
const createdCommentIds = [];

let passed = 0;
let failed = 0;

function report(label, success, details = "") {
  if (success) {
    passed++;
    console.log(`PASS  ${label}`);
  } else {
    failed++;
    console.error(`FAIL  ${label}`);
  }

  if (details) {
    console.log(`      ${details}`);
  }
}

function createUserClient() {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

async function loginAllUsers() {
  for (const [role, user] of Object.entries(users)) {
    const client = createUserClient();

    const { data, error } = await client.auth.signInWithPassword({
      email: user.email,
      password: user.password,
    });

    if (error) {
      throw new Error(`${user.label} login failed: ${error.message}`);
    }

    if (data.user.id !== user.id) {
      throw new Error(`${user.label} authenticated with an unexpected user ID.`);
    }

    clients[role] = client;
    authenticatedRoles.add(role);

    console.log(`${user.label} login: SUCCESS`);
  }
}

async function createTask(role, title, assigneeId = null) {
  const { data, error } = await clients[role]
    .from("tasks")
    .insert({
      project_id: projectId,
      title,
      description: "Temporary RLS verification task",
      assignee_id: assigneeId,
      status: "todo",
      priority: "medium",
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(`Task creation failed (${role}): ${error.message}`);
  }

  createdTaskIds.push(data.id);
  return data.id;
}

async function createComment(role, taskId, content) {
  const { data, error } = await clients[role]
    .from("task_comments")
    .insert({
      task_id: taskId,
      content,
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(`Comment creation failed (${role}): ${error.message}`);
  }

  createdCommentIds.push(data.id);
  return data.id;
}

async function testMutation(label, operation, expectedAllowed) {
  try {
    const { data, error } = await operation();

    const actualAllowed =
      !error && Array.isArray(data) && data.length > 0;

    const details = error
      ? `Database response: ${error.code ?? "error"}`
      : actualAllowed
        ? "A row was affected."
        : "No row was affected.";

    report(
      label,
      actualAllowed === expectedAllowed,
      details
    );
  } catch (error) {
    report(label, false, error.message);
  }
}

async function cleanup() {
  console.log("\n========== CLEANUP ==========");

  if (!authenticatedRoles.has("owner")) {
    console.log("Owner session unavailable; automatic cleanup skipped.");
    return;
  }

  const owner = clients.owner;

  if (createdCommentIds.length > 0) {
    const { error } = await owner
      .from("task_comments")
      .delete()
      .in("id", createdCommentIds);

    if (error) {
      console.error("Comment cleanup failed:", error.message);
    } else {
      console.log("Temporary comments cleanup: SUCCESS");
    }
  }

  if (createdTaskIds.length > 0) {
    const { error } = await owner
      .from("tasks")
      .delete()
      .in("id", createdTaskIds);

    if (error) {
      console.error("Task cleanup failed:", error.message);
    } else {
      console.log("Temporary tasks cleanup: SUCCESS");
    }
  }
}

async function main() {
  await loginAllUsers();

  console.log("\n========== TASK CREATION ==========");

  const ownerTask = await createTask(
    "owner",
    "RLS TEST - Owner Task"
  );

  const adminTask = await createTask(
    "admin",
    "RLS TEST - Admin Task"
  );

  const memberTask = await createTask(
    "member",
    "RLS TEST - Member Task"
  );

  const assignedMemberTask = await createTask(
    "owner",
    "RLS TEST - Assigned To Member",
    users.member.id
  );

  const memberDeleteTask = await createTask(
    "member",
    "RLS TEST - Member Delete Task"
  );

  report("Owner can create a task", true);
  report("Admin can create a task", true);
  report("Member can create a task", true);

  console.log("\n========== TASK UPDATE ==========");

  await testMutation(
    "Owner can update a member-created task",
    () =>
      clients.owner
        .from("tasks")
        .update({ title: "RLS TEST - Owner Updated Member Task" })
        .eq("id", memberTask)
        .select("id"),
    true
  );

  await testMutation(
    "Admin can update an owner-created task",
    () =>
      clients.admin
        .from("tasks")
        .update({ title: "RLS TEST - Admin Updated Owner Task" })
        .eq("id", ownerTask)
        .select("id"),
    true
  );

  await testMutation(
    "Member can update a task assigned to them",
    () =>
      clients.member
        .from("tasks")
        .update({ title: "RLS TEST - Member Updated Assigned Task" })
        .eq("id", assignedMemberTask)
        .select("id"),
    true
  );

  await testMutation(
    "Member cannot update an unrelated admin task",
    () =>
      clients.member
        .from("tasks")
        .update({ title: "RLS TEST - Unauthorized Update" })
        .eq("id", adminTask)
        .select("id"),
    false
  );

  console.log("\n========== TASK DELETE ==========");

  await testMutation(
    "Member can delete a task they created",
    () =>
      clients.member
        .from("tasks")
        .delete()
        .eq("id", memberDeleteTask)
        .select("id"),
    true
  );

  await testMutation(
    "Member cannot delete an owner-created task",
    () =>
      clients.member
        .from("tasks")
        .delete()
        .eq("id", ownerTask)
        .select("id"),
    false
  );

  await testMutation(
    "Admin can delete a member-created task",
    () =>
      clients.admin
        .from("tasks")
        .delete()
        .eq("id", memberTask)
        .select("id"),
    true
  );

  await testMutation(
    "Owner can delete an admin-created task",
    () =>
      clients.owner
        .from("tasks")
        .delete()
        .eq("id", adminTask)
        .select("id"),
    true
  );

  console.log("\n========== COMMENT CREATION ==========");

  const ownerComment = await createComment(
    "owner",
    ownerTask,
    "RLS TEST - Owner Comment"
  );

  const adminComment = await createComment(
    "admin",
    ownerTask,
    "RLS TEST - Admin Comment"
  );

  const memberComment = await createComment(
    "member",
    ownerTask,
    "RLS TEST - Member Comment"
  );

  const memberCommentForAdmin = await createComment(
    "member",
    ownerTask,
    "RLS TEST - Member Comment For Admin Delete"
  );

  report("Owner can create a comment", true);
  report("Admin can create a comment", true);
  report("Member can create a comment", true);

  console.log("\n========== COMMENT UPDATE ==========");

  await testMutation(
    "Owner can update their own comment",
    () =>
      clients.owner
        .from("task_comments")
        .update({ content: "RLS TEST - Owner Updated Own Comment" })
        .eq("id", ownerComment)
        .select("id"),
    true
  );

  await testMutation(
    "Admin can update their own comment",
    () =>
      clients.admin
        .from("task_comments")
        .update({ content: "RLS TEST - Admin Updated Own Comment" })
        .eq("id", adminComment)
        .select("id"),
    true
  );

  await testMutation(
    "Member can update their own comment",
    () =>
      clients.member
        .from("task_comments")
        .update({ content: "RLS TEST - Member Updated Own Comment" })
        .eq("id", memberComment)
        .select("id"),
    true
  );

  await testMutation(
    "Member cannot update owner's comment",
    () =>
      clients.member
        .from("task_comments")
        .update({ content: "RLS TEST - Unauthorized Comment Update" })
        .eq("id", ownerComment)
        .select("id"),
    false
  );

  await testMutation(
    "Admin cannot update member's comment",
    () =>
      clients.admin
        .from("task_comments")
        .update({ content: "RLS TEST - Unauthorized Comment Update" })
        .eq("id", memberComment)
        .select("id"),
    false
  );

  await testMutation(
    "Owner cannot update admin's comment",
    () =>
      clients.owner
        .from("task_comments")
        .update({ content: "RLS TEST - Unauthorized Comment Update" })
        .eq("id", adminComment)
        .select("id"),
    false
  );

  console.log("\n========== COMMENT DELETE ==========");

  await testMutation(
    "Member can delete their own comment",
    () =>
      clients.member
        .from("task_comments")
        .delete()
        .eq("id", memberComment)
        .select("id"),
    true
  );

  await testMutation(
    "Member cannot delete owner's comment",
    () =>
      clients.member
        .from("task_comments")
        .delete()
        .eq("id", ownerComment)
        .select("id"),
    false
  );

  await testMutation(
    "Admin can delete a member's comment",
    () =>
      clients.admin
        .from("task_comments")
        .delete()
        .eq("id", memberCommentForAdmin)
        .select("id"),
    true
  );

  await testMutation(
    "Owner can delete an admin's comment",
    () =>
      clients.owner
        .from("task_comments")
        .delete()
        .eq("id", adminComment)
        .select("id"),
    true
  );
}

try {
  await main();
} catch (error) {
  console.error("\nTEST EXECUTION ERROR:", error.message);
} finally {
  await cleanup();

  for (const client of Object.values(clients)) {
    await client.auth.signOut();
  }

  console.log("\n========== SUMMARY ==========");
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log("========== TEST FINISHED ==========");
}
