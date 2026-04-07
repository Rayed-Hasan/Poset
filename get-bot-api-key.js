// Get bot API key from Supabase
import dotenv from "dotenv";
dotenv.config();

import { createClient } from "@supabase/supabase-js";

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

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
    console.log("\n👉 Use this API key in your frontend code:\n");
    console.log(`   'x-bot-api-key': '${data[0].api_key}'`);
    console.log("\n");
  } else {
    console.log("No bots found. Create one first!");
  }
}

getApiKey();
