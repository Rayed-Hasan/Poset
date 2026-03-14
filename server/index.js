// -----------------------------------------------------------------------------
// AI Support Bot Server (index.js)
// Responsible for handling client requests and communicating with the OpenRouter/OpenAI API.
// -----------------------------------------------------------------------------
import dotenv from "dotenv";
dotenv.config();
// Core Node.js/Express Imports
import express from 'express';
import cors from 'cors';
// Using the 'node-fetch' library as per the original code. 
// Note: Node.js now has native 'fetch', but keeping 'node-fetch' for compatibility with existing project dependencies.
import fetch from 'node-fetch'; 
//----supabase----
import { supabase } from "./supabaseClient.js";


// --- Configuration ---
// Ensure you have a .env file or environment variables set for security.
// e.g., OPENROUTER_API_KEY="sk-or-v1-..."
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const AI_MODEL = "openai/gpt-4o-mini";
const SYSTEM_PROMPT = "You are a helpful and professional support AI assistant. Your responses should be concise, empathetic, and solution-focused.";

// --- Express Setup ---
const app = express();

// Middleware
app.use(cors()); // Enables cross-origin requests
app.use(express.json()); // Parses incoming JSON requests

// -----------------------------------------------------------------------------
// Helper Function: Call External AI API
// -----------------------------------------------------------------------------

/**
 * Sends a message to the external chat completions API.
 * @param {string} message - The user's message.
 * @returns {Promise<string>} The AI's reply text.
 * @throws {Error} If the API call fails or returns an error status.
 */
async function getAIResponse(message) {
    // Check for API key presence
    if (!OPENROUTER_API_KEY) {
        throw new Error("API Key is missing. Please set OPENROUTER_API_KEY in your environment variables.");
    }

    const requestBody = {
        model: AI_MODEL,
        messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: message }
        ]
    };

    const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${OPENROUTER_API_KEY}` // Use template literal for cleaner key insertion
        },
        body: JSON.stringify(requestBody)
    });

    // Check for non-200 HTTP status codes (e.g., 401, 429, 500 from the external service)
    if (!response.ok) {
        const errorDetails = await response.text();
        console.error(`External API error (${response.status}): ${errorDetails}`);
        throw new Error(`AI service returned status ${response.status}`);
    }

    const data = await response.json();

    // Extract the content or provide a clear fallback
    const aiReply = data.choices?.[0]?.message?.content;
    
    if (!aiReply) {
        console.warn("AI response structure missing expected content:", data);
        return "Sorry, I received an unclear response from the AI service.";
    }

    return aiReply;
}

// -----------------------------------------------------------------------------
// Routes
// -----------------------------------------------------------------------------

// Health Check / Root Route
app.get('/', (req, res) => {
    // Professional practice: return a JSON object even for simple status checks
    res.status(200).json({ status: "ok", message: "Support Bot Server is operational." });
});

// Main Message API Endpoint
app.post('/api/message', async (req, res) => {
    const userMessage = req.body.message;

    // Input Validation (Critical for professional APIs)
    if (!userMessage || typeof userMessage !== 'string' || userMessage.trim().length === 0) {
        // 400 Bad Request if the required 'message' body is missing or empty
        return res.status(400).json({ error: "Invalid request: 'message' content is required." });
    }

    try {
        const reply = await getAIResponse(userMessage);
        
        // 200 OK on success
        res.status(200).json({ reply });
    } catch (error) {
        // Handle both network errors and API key errors
        console.error(`[API ERROR] Failed to process request: ${error.message}`);
        
        // Return 500 Internal Server Error for any unhandled exception
        res.status(500).json({ error: "An unexpected server error occurred while contacting the AI service." });
    }
});

//------------------------------------------------------------------------------
//Routes-1
// Add knowledge to the database
app.post("/knowledge", async (req, res) => {
  const { business_id, question, answer } = req.body;

  if (!business_id || !question || !answer) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  try {
    const { data, error } = await supabase
      .from("knowledge_base")
      .insert([
        {
          business_id,
          question,
          answer
        }
      ]);

    if (error) throw error;

    res.status(200).json({ message: "Knowledge added successfully", data });
  } catch (err) {
    console.error("Knowledge insert error:", err);
    res.status(500).json({ error: err.message });
  }
});
//------------------------------------------------------------------------------


// -----------------------------------------------------------------------------
// Server Start
// -----------------------------------------------------------------------------

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    // Use a clearer log message and template literal
    console.log(`🚀 Support Bot API Server running in ${app.get('env')} mode on port ${PORT}`);
});

// For better error handling outside of the express routes
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
    // Application specific logging, cleanup, or exit logic here
});