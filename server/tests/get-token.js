// =============================================================================
// Quick helper: Login to Supabase and print the JWT token
// Usage: node tests/get-token.js <email> <password>
// =============================================================================

import dotenv from "dotenv";
dotenv.config();

import { createClient } from "@supabase/supabase-js";

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

const email = process.argv[2];
const password = process.argv[3];

if (!email || !password) {
  console.log("\n❌ Usage: node tests/get-token.js <email> <password>");
  console.log("   Example: node tests/get-token.js test@example.com MyPassword123!\n");
  process.exit(1);
}

async function main() {
  console.log(`\n🔐 Logging in as ${email}...`);

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    console.log(`\n❌ Login failed: ${error.message}`);
    console.log("\nIf you haven't created a user yet, go to:");
    console.log("   Supabase Dashboard → Authentication → Users → Add User");
    console.log("   Tick 'Auto Confirm User' checkbox\n");
    process.exit(1);
  }

  console.log(`\n✅ Login successful!`);
  console.log(`   User ID : ${data.user.id}`);
  console.log(`   Email   : ${data.user.email}`);
  console.log(`\n🔑 Access Token (JWT):\n`);
  console.log(data.session.access_token);
  console.log(`\n📋 Copy the token above and use it like:`);
  console.log(`   Authorization: Bearer <token>`);
  console.log(`   x-workspace-id: 11111111-1111-1111-1111-111111111111\n`);
}

main();
