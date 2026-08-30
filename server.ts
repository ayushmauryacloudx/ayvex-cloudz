import express from 'express';
import path from 'path';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import admin from 'firebase-admin';
import { getAuth } from 'firebase-admin/auth';
import { GoogleGenAI } from '@google/genai';
import { SecretManagerServiceClient } from '@google-cloud/secret-manager';
import { JournalEntrySchema } from './src/types';
import { zodToJsonSchema } from 'zod-to-json-schema';

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(cors());

// Initialize Firebase Admin
let adminApp: ReturnType<typeof admin.initializeApp> | null = null;
function getFirebaseAdmin() {
  if (!adminApp) {
    if (!process.env.FIREBASE_PROJECT_ID) {
      console.warn("FIREBASE_PROJECT_ID not set. Using default project ID for admin init.");
    }
    
    // In production/Google Cloud, it automatically uses Application Default Credentials.
    // Ensure FIREBASE_PROJECT_ID is provided if needed, or default.
    const projectId = process.env.FIREBASE_PROJECT_ID || 'gen-lang-client-0383638130';
    adminApp = admin.initializeApp({
      projectId
    });
  }
  return adminApp;
}

// Initialize Gemini
let ai: GoogleGenAI | null = null;
async function getAI() {
  if (!ai) {
    let apiKey = process.env.GEMINI_API_KEY;
    
    // Try to get from Secret Manager if not in environment
    if (!apiKey) {
      try {
        const client = new SecretManagerServiceClient();
        const projectId = process.env.FIREBASE_PROJECT_ID || 'gen-lang-client-0383638130';
        const name = `projects/${projectId}/secrets/GEMINI_API_KEY/versions/latest`;
        const [version] = await client.accessSecretVersion({ name });
        apiKey = version.payload?.data?.toString();
      } catch (err) {
        console.warn("Could not retrieve key from Secret Manager, falling back to process.env", err);
      }
    }
    
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable or Secret is required");
    }
    ai = new GoogleGenAI({ apiKey });
  }
  return ai;
}

// Resilient fallback ladder for Gemini API calls
async function generateContentWithFallback(ai: GoogleGenAI, contents: string, config?: any) {
  const models = [
    "gemini-3.6-flash",
    "gemini-3.1-flash-lite",
    "gemini-flash-latest",
    "gemini-3.7-flash",
    "gemini-3.1-pro-preview"
  ];
  
  let lastError;
  for (const model of models) {
    try {
      return await ai.models.generateContent({
        model,
        contents,
        config
      });
    } catch (err: any) {
      lastError = err;
      const status = err?.status || err?.response?.status || err?.code;
      // Recoverable errors: 429 Resource Exhausted, 503 Unavailable, 500 Internal Error
      if (status === 429 || status === 503 || status === 500 || err.message?.includes('429') || err.message?.includes('503')) {
        console.warn(`Model ${model} failed with ${status}. Retrying with next model...`);
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

// Middleware to verify Firebase Auth Token
const verifyAuth = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing or invalid token' });
    return;
  }
  
  const token = authHeader.split('Bearer ')[1];
  try {
    const adminApp = getFirebaseAdmin();
    const decodedToken = await getAuth(adminApp).verifyIdToken(token);
    (req as any).user = decodedToken;
    next();
  } catch (error) {
    console.error("Error verifying auth token:", error);
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

// --- API ROUTES ---

// 1. Extract structured data from a journal entry
app.post('/api/extract-journal', verifyAuth, async (req, res) => {
  try {
    const ai = await getAI();
    const { text, projectName } = (req.body && typeof req.body === 'object') ? req.body : {} as any;
    
    if (!text) {
      res.status(400).json({ error: "Missing 'text' in request body" });
      return;
    }

    let prompt = `Analyze the following journal entry for a technical student/developer.\n\nEntry:\n"${text}"\n\n`;
    if (projectName) {
      prompt += `This entry is related to the project: "${projectName}".\n`;
    }
    
    const responseSchema = zodToJsonSchema(JournalEntrySchema as any);
    
    const response = await generateContentWithFallback(ai, prompt, {
      responseMimeType: 'application/json',
      responseSchema: responseSchema as any,
    });

    const output = response.text;
    if (!output) {
      throw new Error("Gemini returned empty output");
    }
    
    const parsedData = JSON.parse(output);
    res.json(parsedData);
  } catch (error) {
    console.error("Error extracting journal:", error);
    res.status(500).json({ error: 'Failed to extract journal data' });
  }
});

// 2. Project Copilot: Recommend next step based on project memory
app.post('/api/project-copilot', verifyAuth, async (req, res) => {
  try {
    const ai = await getAI();
    const { projectData, previousEntries } = (req.body && typeof req.body === 'object') ? req.body : {} as any;
    
    if (!projectData) {
      res.status(400).json({ error: "Missing project data" });
      return;
    }

    let prompt = `You are an AI Project & Skill Copilot. The user has asked for recommendations on what to work on next for their project.\n\n`;
    prompt += `Project Overview:\nName: ${projectData.name}\nDescription: ${projectData.description || 'N/A'}\nTechnologies: ${(projectData.technologies || []).join(', ')}\n\n`;
    
    if (previousEntries && previousEntries.length > 0) {
      prompt += `Project Memory (Previous Journal Entries):\n`;
      previousEntries.forEach((entry: any, index: number) => {
        prompt += `Entry ${index + 1}:\nCompleted: ${entry.structuredData?.completed || 'N/A'}\nLearned: ${entry.structuredData?.learned || 'N/A'}\nBlocker: ${entry.structuredData?.blocker || 'N/A'}\n\n`;
      });
    } else {
      prompt += `No previous journal entries found.\n`;
    }

    prompt += `Based on the project overview and previous entries, provide a concise, actionable recommendation for what the user should work on next. Focus on resolving blockers or continuing the natural progression of the project. Do not give a generic answer. Limit your response to 2-3 sentences.`;

    const response = await generateContentWithFallback(ai, prompt);

    res.json({ recommendation: response.text });
  } catch (error) {
    console.error("Error in project copilot:", error);
    res.status(500).json({ error: 'Failed to generate recommendation' });
  }
});

// 3. Generate AI Project Summary
app.post('/api/project-summary', verifyAuth, async (req, res) => {
  try {
    const ai = await getAI();
    const { projectData, previousEntries } = (req.body && typeof req.body === 'object') ? req.body : {} as any;
    
    if (!projectData || !previousEntries) {
      res.status(400).json({ error: "Missing required data" });
      return;
    }

    let prompt = `Generate an AI summary for the project "${projectData.name}".\n\n`;
    prompt += `Technologies: ${(projectData.technologies || []).join(', ')}\n\n`;
    prompt += `Historical Entries:\n`;
    previousEntries.forEach((entry: any, index: number) => {
      prompt += `- Completed: ${entry.structuredData?.completed}, Blocker: ${entry.structuredData?.blocker}\n`;
    });
    
    prompt += `\nProvide a high-level summary including:\n- Current project status\n- Major accomplishments\n- Current blockers\n- Recommended next steps.\nMake it technical and concise. Return the response formatted as Markdown.`;

    const response = await generateContentWithFallback(ai, prompt);

    res.json({ summary: response.text });
  } catch (error) {
    console.error("Error generating project summary:", error);
    res.status(500).json({ error: 'Failed to generate project summary' });
  }
});

// 4. Weekly Technical Review
app.post('/api/weekly-review', verifyAuth, async (req, res) => {
  try {
    const ai = await getAI();
    const { entries } = (req.body && typeof req.body === 'object') ? req.body : {} as any;
    
    if (!entries || entries.length === 0) {
      res.status(400).json({ error: "No entries provided for review" });
      return;
    }

    let prompt = `Generate a Weekly Technical Review based on the following journal entries from the past 7 days.\n\n`;
    entries.forEach((entry: any, index: number) => {
      prompt += `Entry ${index + 1}:\nProject: ${entry.structuredData?.project || 'N/A'}\nCompleted: ${entry.structuredData?.completed || 'N/A'}\nLearned: ${entry.structuredData?.learned || 'N/A'}\nTechnologies: ${(entry.structuredData?.technologies || []).join(', ')}\nSkills: ${(entry.structuredData?.skills || []).join(', ')}\nBlockers: ${entry.structuredData?.blocker || 'N/A'}\n\n`;
    });
    
    const schema = {
      type: "object",
      properties: {
        built: { type: "string" },
        learned: { type: "string" },
        problems: { type: "string" },
        technologies: { type: "array", items: { type: "string" } },
        skills: { type: "array", items: { type: "string" } },
        projects: { type: "array", items: { type: "string" } },
        nextFocus: { type: "string" }
      },
      required: ["built", "learned", "problems", "technologies", "skills", "projects", "nextFocus"]
    };

    const response = await generateContentWithFallback(ai, prompt, {
      responseMimeType: 'application/json',
      responseSchema: schema as any,
    });

    const output = response.text;
    if (!output) throw new Error("Gemini returned empty output");
    
    res.json(JSON.parse(output));
  } catch (error) {
    console.error("Error generating weekly review:", error);
    res.status(500).json({ error: 'Failed to generate weekly review' });
  }
});

// 6. Generic Chat Endpoint
app.post('/api/chat', verifyAuth, async (req, res) => {
  try {
    const ai = await getAI();
    const { messages } = (req.body && typeof req.body === 'object') ? req.body : {} as any;
    
    if (!messages || !Array.isArray(messages)) {
      res.status(400).json({ error: "Missing or invalid messages array" });
      return;
    }

    // Convert frontend messages to Gemini format (user vs model)
    const geminiMessages = messages.map(msg => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }]
    }));
    
    const response = await generateContentWithFallback(ai, geminiMessages);

    if (!response.text) {
      throw new Error("Gemini returned empty output");
    }

    res.json({ text: response.text });
  } catch (error) {
    console.error("Error in chat endpoint:", error);
    res.status(500).json({ error: 'Failed to generate chat response' });
  }
});
app.post('/api/portfolio-highlight', verifyAuth, async (req, res) => {
  try {
    const ai = await getAI();
    const { achievementText, projectName } = (req.body && typeof req.body === 'object') ? req.body : {} as any;
    
    if (!achievementText) {
      res.status(400).json({ error: "Missing achievement text" });
      return;
    }

    let prompt = `Turn the following technical achievement into a concise, professional portfolio description.\n\nAchievement: "${achievementText}"\nProject: ${projectName || 'N/A'}\n\n`;
    
    const schema = {
      type: "object",
      properties: {
        title: { type: "string" },
        description: { type: "string" },
        technologies: { type: "array", items: { type: "string" } },
        impact: { type: "string" },
        resumeBullet: { type: "string" }
      },
      required: ["title", "description", "technologies", "impact", "resumeBullet"]
    };

    const response = await generateContentWithFallback(ai, prompt, {
      responseMimeType: 'application/json',
      responseSchema: schema as any,
    });

    const output = response.text;
    if (!output) throw new Error("Gemini returned empty output");
    
    res.json(JSON.parse(output));
  } catch (error) {
    console.error("Error generating portfolio highlight:", error);
    res.status(500).json({ error: 'Failed to generate portfolio highlight' });
  }
});


async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  if (!process.env.VERCEL) {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  }
}
startServer();

export default app;