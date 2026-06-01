/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";

// Load environment configuration
dotenv.config();

const app = express();
const PORT = 3000;

// Increase payload bounds for high-res medical image uploads
app.use(express.json({ limit: "25mb" }));

// Express route prioritizing API handlers first
app.get("/api/health", (req, res) => {
  res.json({
    status: "healthy",
    hasGeminiKey: !!process.env.GEMINI_API_KEY,
  });
});

// Taiwan NHI Card OCR scanner endpoint
app.post("/api/ocr", async (req, res): Promise<any> => {
  try {
    const { image } = req.body;
    if (!image) {
      return res.status(400).json({ error: "Missing image payload." });
    }

    // Capture standard base64 data stream & mime type
    const matches = image.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-+.]+);base64,(.+)$/);
    if (!matches || matches.length < 3) {
      return res.status(400).json({ error: "Invalid base64 image data uri format." });
    }

    const mimeType = matches[1];
    const base64Data = matches[2];

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      console.warn("No GEMINI_API_KEY set. Simulating OCR response...");
      // For developer preview without API key, return emulated valid Minguo conversion data
      return res.json({
        success: true,
        isSimulated: true,
        data: {
          name: "陳健康",
          nationalId: "A123456789",
          birthDate: "1994-05-12",
          gender: "male",
          insuranceCardNumber: "000012345678",
        },
      });
    }

    // Initialize the official Google Gen AI Client
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    console.log("Analyzing Taiwan NHI Card layout with gemini-3.5-flash...");

    const promptText = `You are an expert Taiwanese Medical OCR scanner. Analyze the provided image of a Taiwan National Health Insurance Card (健保卡).
    Carefully extract and standardize these values:
    1. Full Name (姓名)
    2. National ID Number (身分證字號 / 居留證號, must follow Taiwan syntax like A123456789)
    3. Date of Birth (出生日期)
       - Taiwan cards usually list this in Minguo calendar text like "民國 83 年 10 月 23 日" or "83/10/23".
       - You MUST convert this into standard AD calendar "YYYY-MM-DD" format.
       - Calculation: Minguo Year + 1911 = AD year (e.g., 83 + 1911 = 1994, so 83/10/23 -> '1994-10-23').
    4. Gender (性別)
       - Infer from ID: 2nd digit '1' / 'A' (male), '2' / 'B' (female), or 'other'.
    5. Card Number (健保卡號, normally a 12-digit number near the bottom chips or chip-side).

    Examine characters meticulously to avoid optical errors.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          inlineData: {
            mimeType,
            data: base64Data,
          },
        },
        {
          text: promptText,
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: {
              type: Type.STRING,
              description: "Full traditional chinese name on the card",
            },
            nationalId: {
              type: Type.STRING,
              description: "Format like [A-Z][1-2][0-9]{8}",
            },
            birthDate: {
              type: Type.STRING,
              description: "Strict YYYY-MM-DD format based on converted Minguo year",
            },
            gender: {
              type: Type.STRING,
              enum: ["male", "female", "other"],
              description: "Extracted gender",
            },
            insuranceCardNumber: {
              type: Type.STRING,
              description: "12-digit NHI insurance card number",
            },
          },
          required: ["name", "nationalId", "birthDate", "gender"],
        },
      },
    });

    const parsedText = response.text || "{}";
    const data = JSON.parse(parsedText);

    res.json({
      success: true,
      isSimulated: false,
      data,
    });
  } catch (error: any) {
    console.error("Gemini OCR failure:", error);
    res.status(500).json({
      error: "OCR analysis failed: " + (error instanceof Error ? error.message : String(error)),
    });
  }
});

// Configure Vite middleware or production static files
async function mountApplication() {
  if (process.env.NODE_ENV !== "production") {
    console.log("Starting server in Full-Stack Developer Mode...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Starting server in Production Mode...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`TeleHealth Server is active at: http://localhost:${PORT}`);
  });
}

mountApplication();
