const fetch = (...args) => import('node-fetch').then(({default:fetch}) => fetch(...args));
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.post("/api/chat", async (req, res) => {
  const { message } = req.body;

  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://yourdomain.com", // Replace with your domain or "http://localhost"
        "X-Title": "Customer-Support-SaaS"
      },
      body: JSON.stringify({
        model: "openai/gpt-3.5-turbo", // You can change to other OpenRouter models later
        messages: [{ role: "user", content: message }]
      })
    });

    const data = await response.json();
    const botMessage = data.choices[0]?.message?.content;

    res.json({ reply: botMessage });
  } catch (error) {
    console.error("Error with OpenRouter API:", error);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.listen(5000, () => console.log("✅ Server running on http://localhost:5000"));