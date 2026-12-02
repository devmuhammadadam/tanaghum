import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd(), true);

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const projectId = "51946bdc-9025-4c9f-90bd-6e4c5c0bf765";

const users = [
  {
    role: "Owner",
    expectedRole: "owner",
    email: process.env.RLS_TEST_OWNER_EMAIL,
    password: process.env.RLS_TEST_OWNER_PASSWORD,
  },
  {
    role: "Admin",
    expectedRole: "admin",
    email: process.env.RLS_TEST_ADMIN_EMAIL,
    password: process.env.RLS_TEST_ADMIN_PASSWORD,
  },
  {
    role: "Member",
    expectedRole: "member",
    email: process.env.RLS_TEST_MEMBER_EMAIL,
    password: process.env.RLS_TEST_MEMBER_PASSWORD,
  },
];

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Supabase URL or anon key is missing.");
}

if (users.some((user) => !user.email || !user.password)) {
  throw new Error("One or more test account credentials are missing.");
}

const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

for (const user of users) {
  console.log(`\n========== ${user.role} ==========`);

  const { data: authData, error: authError } =
    await supabase.auth.signInWithPassword({
      email: user.email,
      password: user.password,
    });

  if (authError) {
    console.error("LOGIN FAILED:", authError.message);
    continue;
  }

  console.log("LOGIN: SUCCESS");

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, name, visibility, owner_id")
    .eq("id", projectId)
    .maybeSingle();

  if (projectError || !project) {
    console.error(
      "PROJECT READ FAILED:",
      projectError?.message ?? "No row visible",
    );
    await supabase.auth.signOut();
    continue;
  }

  console.log("PROJECT READ: SUCCESS");

  const { data: membership, error: membershipError } = await supabase
    .from("project_members")
    .select("role")
    .eq("project_id", projectId)
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (membershipError) {
    console.error("MEMBERSHIP READ FAILED:", membershipError.message);
  } else {
    const actualRole = membership?.role ?? null;
    console.log("MEMBERSHIP:", actualRole);

    console.log(
      "ROLE CHECK:",
      actualRole === user.expectedRole ? "PASS" : "FAIL",
    );
  }

  // Update the project name to its existing value.
  // This checks authorization without changing the name.
  const { data: updatedRows, error: updateError } = await supabase
    .from("projects")
    .update({ name: project.name })
    .eq("id", projectId)
    .select("id");

  if (updateError) {
    console.log("PROJECT UPDATE: DENIED");
    console.log("Reason:", updateError.message);
  } else {
    const updated = updatedRows.length > 0;
    const expected =
      user.expectedRole === "owner" || user.expectedRole === "admin";

    console.log("PROJECT UPDATE:", updated ? "ALLOWED" : "NO ROW UPDATED");
    console.log("UPDATE POLICY CHECK:", updated === expected ? "PASS" : "FAIL");
  }

  await supabase.auth.signOut();
}

// Anonymous access test.
console.log("\n========== ANONYMOUS ==========");

const anonymousClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

const { data: publicProject, error: publicReadError } = await anonymousClient
  .from("projects")
  .select("id, name, visibility")
  .eq("id", projectId)
  .maybeSingle();

if (publicReadError) {
  console.log("PUBLIC PROJECT READ: ERROR");
  console.log(publicReadError.message);
} else {
  console.log(
    "PUBLIC PROJECT READ:",
    publicProject ? "SUCCESS" : "NO ROW VISIBLE",
  );
}

const { data: anonymousUpdate, error: anonymousUpdateError } =
  await anonymousClient
    .from("projects")
    .update({ name: publicProject?.name ?? "Unauthorized test" })
    .eq("id", projectId)
    .select("id");

if (anonymousUpdateError) {
  console.log("ANONYMOUS UPDATE: DENIED");
  console.log("Reason:", anonymousUpdateError.message);
} else {
  console.log(
    "ANONYMOUS UPDATE:",
    anonymousUpdate?.length ? "UNEXPECTEDLY ALLOWED" : "NO ROW UPDATED",
  );
}

console.log("\n========== TEST FINISHED ==========");
