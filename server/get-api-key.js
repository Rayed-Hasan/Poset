import dotenv from "dotenv";
dotenv.config();

import { supabase } from "./supabaseClient.js";

async function getApiKey() {
  const { data, error } = await supabase
    .from("bots")
    .select("id, name, api_key")
    .limit(1);

  if (error) {
    console.error("Error:", error);
    return;
  }

  if (data && data.length > 0) {
    console.log("\n✅ Found bot:");
    console.log(`   Bot ID: ${data[0].id}`);
    console.log(`   Bot Name: ${data[0].name}`);
    console.log(`   API Key: ${data[0].api_key}`);
    console.log("\n👉 In your frontend (App.jsx), replace 'YOUR_BOT_API_KEY_HERE' with:\n");
    console.log(`   '${data[0].api_key}'`);
    console.log("\n");
  } else {
    console.log("No bots found. Create one first!");
  }
}

getApiKey();
