const fs = require("fs");
const path = require("path");

const BASE = path.join("C:\\Users\\Nithin Sai C H\\Desktop\\udyogsaarthi-backend", "src");

// ── 1. AI Service (Ollama) ─────────────────────────────────────────────────
const aiService = `const { Ollama } = require("ollama");

const ollama = new Ollama({ host: "http://localhost:11434" });
const MODEL  = "llama3:instruct";

// ── Get AI job recommendations for a user ──────────────────────────────────
async function getJobRecommendations(userProfile, jobs) {
  const jobList = jobs.map((j, i) => (
    \`\${i + 1}. ID:\${j._id} | Title:\${j.title} | Dept:\${j.dept} | Location:\${j.location} | PwdTypes:\${(j.pwdTypes||[]).join(",")} | Accommodations:\${(j.accommodations||j.accomm||[]).join(",")}\`
  )).join("\\n");

  const prompt = \`You are an AI assistant helping Persons with Disabilities (PwDs) in India find suitable government jobs.

User Profile:
- Disability Type: \${userProfile.disabilityType || "Not specified"}
- Location Preference: \${userProfile.location || "Any"}
- Qualification: \${userProfile.qualification || "Not specified"}

Available Jobs:
\${jobList}

Task: Rank these jobs from MOST suitable to LEAST suitable for this user based on:
1. Whether the job's pwdTypes includes the user's disability
2. Whether accommodations match user's needs
3. Location match
4. Qualification match

Respond ONLY with a valid JSON array of job IDs in ranked order. Example:
["id1","id2","id3"]

Return ONLY the JSON array, nothing else.\`;

  try {
    const response = await ollama.chat({
      model: MODEL,
      messages: [{ role: "user", content: prompt }],
      options: { temperature: 0.1 }
    });

    const text = response.message.content.trim();
    // Extract JSON array from response
    const match = text.match(/\\[.*\\]/s);
    if (!match) return jobs.map(j => j._id.toString());
    const ranked = JSON.parse(match[0]);
    return ranked;
  } catch (err) {
    console.error("AI recommendation error:", err.message);
    // Fallback — return original order
    return jobs.map(j => j._id.toString());
  }
}

// ── Simplify job description for IDD users ─────────────────────────────────
async function simplifyJobDescription(title, description, disabilityType) {
  const needsSimplification = ["Intellectual", "IDD", "Autism"].some(t =>
    (disabilityType || "").includes(t)
  );

  if (!needsSimplification) return description;

  const prompt = \`Rewrite this government job description in very simple English that a person with intellectual disability can understand easily. Use short sentences. Avoid jargon. Max 3 sentences.

Job Title: \${title}
Original Description: \${description}

Respond with ONLY the simplified description, nothing else.\`;

  try {
    const response = await ollama.chat({
      model: MODEL,
      messages: [{ role: "user", content: prompt }],
      options: { temperature: 0.3 }
    });
    return response.message.content.trim();
  } catch (err) {
    console.error("Simplify error:", err.message);
    return description;
  }
}

// ── Check if Ollama is running ─────────────────────────────────────────────
async function checkOllamaHealth() {
  try {
    const response = await ollama.list();
    const models = response.models.map(m => m.name);
    return { running: true, models };
  } catch {
    return { running: false, models: [] };
  }
}

module.exports = { getJobRecommendations, simplifyJobDescription, checkOllamaHealth };
`;

// ── 2. AI Controller ───────────────────────────────────────────────────────
const aiController = `const Job = require("../models/Job");
const { getJobRecommendations, simplifyJobDescription, checkOllamaHealth } = require("../services/aiService");

// GET /api/ai/recommendations
exports.getRecommendations = async (req, res) => {
  try {
    const { disabilityType, location, qualification } = req.query;

    // Get all published jobs
    const jobs = await Job.find().limit(20);
    if (jobs.length === 0) {
      return res.json({ success: true, jobs: [], message: "No jobs available" });
    }

    const userProfile = {
      disabilityType: disabilityType || req.user?.disabilityType || "Locomotor",
      location:       location       || "Any",
      qualification:  qualification  || "Any"
    };

    console.log("🤖 Getting AI recommendations for:", userProfile);

    // Get ranked job IDs from AI
    const rankedIds = await getJobRecommendations(userProfile, jobs);

    // Sort jobs by AI ranking
    const jobMap = {};
    jobs.forEach(j => { jobMap[j._id.toString()] = j; });

    const rankedJobs = [];
    rankedIds.forEach(id => {
      if (jobMap[id]) rankedJobs.push(jobMap[id]);
    });

    // Add any jobs not in ranked list at the end
    jobs.forEach(j => {
      if (!rankedIds.includes(j._id.toString())) rankedJobs.push(j);
    });

    res.json({
      success: true,
      count:   rankedJobs.length,
      profile: userProfile,
      jobs:    rankedJobs
    });
  } catch (err) {
    console.error("getRecommendations error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/ai/simplify/:jobId
exports.simplifyJob = async (req, res) => {
  try {
    const job = await Job.findById(req.params.jobId);
    if (!job) {
      return res.status(404).json({ success: false, message: "Job not found" });
    }

    const { disabilityType } = req.query;
    const simplified = await simplifyJobDescription(
      job.title,
      job.description,
      disabilityType || "Intellectual"
    );

    res.json({
      success: true,
      original:   job.description,
      simplified,
      jobTitle:   job.title
    });
  } catch (err) {
    console.error("simplifyJob error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/ai/health
exports.aiHealth = async (req, res) => {
  try {
    const health = await checkOllamaHealth();
    res.json({
      success: true,
      ollama:  health.running ? "online" : "offline",
      models:  health.models,
      model_in_use: "llama3:instruct"
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
`;

// ── 3. AI Routes ───────────────────────────────────────────────────────────
const aiRoutes = `const express = require("express");
const router  = express.Router();
const auth    = require("../middleware/auth");
const {
  getRecommendations,
  simplifyJob,
  aiHealth
} = require("../controllers/aiController");

router.get("/recommendations", auth, getRecommendations);
router.get("/simplify/:jobId",  auth, simplifyJob);
router.get("/health",                 aiHealth);

module.exports = router;
`;

// ── Write files ────────────────────────────────────────────────────────────
function write(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
  console.log("✅ Created:", filePath);
}

write(path.join(BASE, "services", "aiService.js"),      aiService);
write(path.join(BASE, "controllers", "aiController.js"), aiController);
write(path.join(BASE, "routes",      "ai.js"),           aiRoutes);

// ── Patch server.js ────────────────────────────────────────────────────────
const serverPath = path.join(BASE, "server.js");
let server = fs.readFileSync(serverPath, "utf8");

if (server.includes("/api/ai")) {
  console.log("ℹ️  server.js already has AI route — skipping");
} else {
  server = server.replace(
    `app.use("/api/scraper",      require("./routes/scraper"));`,
    `app.use("/api/scraper",      require("./routes/scraper"));\napp.use("/api/ai",           require("./routes/ai"));`
  );
  fs.writeFileSync(serverPath, server, "utf8");
  console.log("✅ Patched: server.js — AI route added");
}

console.log("\n🎉 Sprint 10 Part A setup complete!");
console.log("─────────────────────────────────────");
console.log("Files created:");
console.log("  src/services/aiService.js");
console.log("  src/controllers/aiController.js");
console.log("  src/routes/ai.js");
console.log("  src/server.js (patched)");
console.log("\nNext: node sprint10-setup.js");