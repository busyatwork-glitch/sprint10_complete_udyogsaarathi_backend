const { Ollama } = require("ollama");

const ollama = new Ollama({ host: "http://localhost:11434" });
const MODEL  = "llama3:instruct";

// ── Get AI job recommendations for a user ──────────────────────────────────
async function getJobRecommendations(userProfile, jobs) {
  const jobList = jobs.map((j, i) => (
    `${i + 1}. ID:${j._id} | Title:${j.title} | Dept:${j.dept} | Location:${j.location} | PwdTypes:${(j.pwdTypes||[]).join(",")} | Accommodations:${(j.accommodations||j.accomm||[]).join(",")}`
  )).join("\n");

  const prompt = `You are an AI assistant helping Persons with Disabilities (PwDs) in India find suitable government jobs.

User Profile:
- Disability Type: ${userProfile.disabilityType || "Not specified"}
- Location Preference: ${userProfile.location || "Any"}
- Qualification: ${userProfile.qualification || "Not specified"}

Available Jobs:
${jobList}

Task: Rank these jobs from MOST suitable to LEAST suitable for this user based on:
1. Whether the job's pwdTypes includes the user's disability
2. Whether accommodations match user's needs
3. Location match
4. Qualification match

Respond ONLY with a valid JSON array of job IDs in ranked order. Example:
["id1","id2","id3"]

Return ONLY the JSON array, nothing else.`;

  try {
    const response = await ollama.chat({
      model: MODEL,
      messages: [{ role: "user", content: prompt }],
      options: { temperature: 0.1 }
    });

    const text = response.message.content.trim();
    // Extract JSON array from response
    const match = text.match(/\[.*\]/s);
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

  const prompt = `Rewrite this government job description in very simple English that a person with intellectual disability can understand easily. Use short sentences. Avoid jargon. Max 3 sentences.

Job Title: ${title}
Original Description: ${description}

Respond with ONLY the simplified description, nothing else.`;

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
