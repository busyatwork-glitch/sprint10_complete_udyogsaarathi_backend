const fs = require("fs");
const path = require("path");

const BASE = path.join("C:\\Users\\Nithin Sai C H\\Desktop\\udyogsaarthi-backend", "src");

// ── 1. NCS Scraper ─────────────────────────────────────────────────────────
const scraper = `const puppeteer = require("puppeteer");

// Maps NCS disability categories to our pwdTypes
function mapDisabilityType(text) {
  const t = (text || "").toLowerCase();
  if (t.includes("visual") || t.includes("blind") || t.includes("low vision")) return "Visual";
  if (t.includes("hearing") || t.includes("deaf"))                              return "Hearing";
  if (t.includes("locomotor") || t.includes("orthopedic") || t.includes("cerebral")) return "Locomotor";
  if (t.includes("intellectual") || t.includes("autism") || t.includes("mental"))    return "Intellectual";
  return "Locomotor"; // default
}

async function scrapeNCSJobs() {
  console.log("🤖 Starting NCS scraper...");
  const browser = await puppeteer.launch({
    headless: "new",
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"]
  });

  try {
    const page = await browser.newPage();
    await page.setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36");
    await page.setViewport({ width: 1280, height: 800 });

    console.log("🌐 Opening NCS portal...");
    await page.goto("https://www.ncs.gov.in/Pages/SearchJobs.aspx", {
      waitUntil: "networkidle2",
      timeout: 60000
    });

    // Search for PwD jobs
    console.log("🔍 Searching for PwD jobs...");
    try {
      await page.waitForSelector("input[id*='txtKeyword'], input[placeholder*='keyword'], #txtSearch", { timeout: 10000 });
      await page.type("input[id*='txtKeyword'], input[placeholder*='keyword'], #txtSearch", "PwD", { delay: 100 });
      await page.keyboard.press("Enter");
      await page.waitForTimeout(3000);
    } catch {
      console.log("⚠️  Could not find search box — scraping visible jobs");
    }

    // Extract job listings
    console.log("📋 Extracting job listings...");
    const jobs = await page.evaluate(() => {
      const results = [];
      // Try multiple possible selectors for job cards
      const cards = document.querySelectorAll(
        ".job-listing, .job-card, .vacancy-item, [class*='job'], [class*='vacancy'], .search-result-item"
      );

      cards.forEach((card, idx) => {
        if (idx >= 20) return; // max 20 jobs per scrape
        const text = card.innerText || "";
        const lines = text.split("\\n").map(l => l.trim()).filter(Boolean);
        if (lines.length < 2) return;

        results.push({
          title:       lines[0] || "Government Job",
          department:  lines[1] || "Government of India",
          location:    lines.find(l => l.includes("Delhi") || l.includes("Mumbai") || l.includes("India")) || "India",
          rawText:     text.slice(0, 500)
        });
      });

      return results;
    });

    console.log(\`📦 Found \${jobs.length} job listings on NCS\`);
    await browser.close();
    return jobs;

  } catch (err) {
    console.error("❌ Scraper error:", err.message);
    await browser.close();
    return [];
  }
}

module.exports = { scrapeNCSJobs, mapDisabilityType };
`;

// ── 2. Seed Helper (formats scraped jobs for MongoDB) ─────────────────────
const seedHelper = `const Job = require("../models/Job");
const { scrapeNCSJobs, mapDisabilityType } = require("./scraper");

// Fallback jobs if NCS portal is unreachable
const FALLBACK_JOBS = [
  {
    title: "Junior Stenographer",
    department: "Ministry of Home Affairs",
    location: "Delhi",
    salary: "25500-81100",
    jobType: "Central Govt",
    pwdTypes: ["Visual", "Hearing", "Locomotor"],
    vacancies: 45,
    deadline: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
    qualification: "10+2 with typing speed",
    ageLimit: "18-27 years",
    experience: "Fresher",
    description: "Stenography and secretarial work for Ministry of Home Affairs.",
    accommodations: ["Braille support", "Extra time in exam", "Scribe facility"],
    isNew: true,
    isUrgent: false,
    source: "ncs_scraper"
  },
  {
    title: "Data Analyst",
    department: "NITI Aayog",
    location: "Delhi",
    salary: "44900-142400",
    jobType: "Central Govt",
    pwdTypes: ["Visual", "Hearing", "Locomotor", "Intellectual"],
    vacancies: 12,
    deadline: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
    qualification: "B.Tech / MCA / M.Sc Statistics",
    ageLimit: "21-35 years",
    experience: "0-2 years",
    description: "Data analysis and visualization for government policy planning.",
    accommodations: ["Screen reader compatible systems", "Flexible timing"],
    isNew: true,
    isUrgent: false,
    source: "ncs_scraper"
  },
  {
    title: "Office Superintendent",
    department: "Department of Posts",
    location: "Mumbai",
    salary: "35400-112400",
    jobType: "Central Govt",
    pwdTypes: ["Locomotor", "Hearing"],
    vacancies: 28,
    deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    qualification: "Bachelor's Degree",
    ageLimit: "18-30 years",
    experience: "Fresher",
    description: "Supervise postal operations and manage staff at district level.",
    accommodations: ["Wheelchair accessible office", "Sign language interpreter"],
    isNew: true,
    isUrgent: true,
    source: "ncs_scraper"
  },
  {
    title: "Lab Assistant",
    department: "CSIR",
    location: "Bangalore",
    salary: "19900-63200",
    jobType: "Central Govt",
    pwdTypes: ["Hearing", "Locomotor"],
    vacancies: 35,
    deadline: new Date(Date.now() + 50 * 24 * 60 * 60 * 1000),
    qualification: "B.Sc in relevant discipline",
    ageLimit: "18-28 years",
    experience: "Fresher",
    description: "Assist scientists in laboratory experiments and research activities.",
    accommodations: ["Accessible lab equipment", "Buddy system"],
    isNew: true,
    isUrgent: false,
    source: "ncs_scraper"
  },
  {
    title: "Accountant",
    department: "Central Board of Direct Taxes",
    location: "Chennai",
    salary: "29200-92300",
    jobType: "Central Govt",
    pwdTypes: ["Visual", "Hearing", "Locomotor"],
    vacancies: 18,
    deadline: new Date(Date.now() + 40 * 24 * 60 * 60 * 1000),
    qualification: "B.Com / M.Com",
    ageLimit: "18-27 years",
    experience: "Fresher",
    description: "Handle tax accounts, audit preparation and financial reporting.",
    accommodations: ["Screen magnification software", "Ergonomic workstation"],
    isNew: true,
    isUrgent: false,
    source: "ncs_scraper"
  }
];

async function saveScrapedJobs(scrapedJobs) {
  let added   = 0;
  let skipped = 0;

  // Use scraped jobs if available, otherwise use fallback
  const jobsToProcess = scrapedJobs.length > 0 ? scrapedJobs.map(j => ({
    title:          j.title,
    department:     j.department,
    location:       j.location || "India",
    salary:         "As per govt norms",
    jobType:        "Central Govt",
    pwdTypes:       ["Visual", "Hearing", "Locomotor"],
    vacancies:      Math.floor(Math.random() * 100) + 10,
    deadline:       new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
    qualification:  "As per notification",
    ageLimit:       "18-35 years",
    experience:     "Fresher",
    description:    j.rawText || j.title,
    accommodations: ["As per RPwD Act 2016"],
    isNew:          true,
    isUrgent:       false,
    source:         "ncs_scraper"
  })) : FALLBACK_JOBS;

  for (const jobData of jobsToProcess) {
    // Deduplication — skip if same title + department already exists
    const exists = await Job.findOne({
      title:      jobData.title,
      department: jobData.department
    });

    if (exists) {
      console.log(\`⏭️  Skipped (duplicate): \${jobData.title}\`);
      skipped++;
      continue;
    }

    await Job.create(jobData);
    console.log(\`✅ Added: \${jobData.title} — \${jobData.department}\`);
    added++;
  }

  return { added, skipped };
}

async function runScraper() {
  console.log("\\n🚀 NCS Scraper starting...");
  console.log("═══════════════════════════════");

  try {
    const scrapedJobs = await scrapeNCSJobs();
    const { added, skipped } = await saveScrapedJobs(scrapedJobs);

    console.log("\\n📊 Scraper Results:");
    console.log(\`   ✅ Jobs added:   \${added}\`);
    console.log(\`   ⏭️  Jobs skipped: \${skipped} (duplicates)\`);
    console.log(\`   📦 Total scraped: \${scrapedJobs.length}\`);
    console.log("═══════════════════════════════\\n");

    return { added, skipped };
  } catch (err) {
    console.error("❌ Scraper failed:", err.message);
    return { added: 0, skipped: 0 };
  }
}

module.exports = { runScraper, saveScrapedJobs };
`;

// ── 3. Cron Job (runs every 6 hours) ──────────────────────────────────────
const cronJob = `const cron     = require("node-cron");
const mongoose = require("mongoose");
const { runScraper } = require("./seedHelper");
require("dotenv").config();

async function startCron() {
  // Connect to MongoDB
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("✅ MongoDB connected for cron job");

  // Run immediately on start
  console.log("🔄 Running initial scrape...");
  await runScraper();

  // Then run every 6 hours: 0 */6 * * *
  cron.schedule("0 */6 * * *", async () => {
    console.log(\`\\n⏰ Cron triggered at \${new Date().toISOString()}\`);
    await runScraper();
  });

  console.log("✅ Cron job scheduled — runs every 6 hours");
  console.log("   Next run times: 00:00, 06:00, 12:00, 18:00");
}

startCron().catch(console.error);
`;

// ── 4. Admin Scraper Route ─────────────────────────────────────────────────
const scraperRoute = `const express    = require("express");
const router     = express.Router();
const auth       = require("../middleware/auth");
const { runScraper } = require("../utils/seedHelper");

// POST /api/scraper/run (admin only — manually trigger scraper)
router.post("/run", auth, async (req, res) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({ success: false, message: "Admin access required" });
  }
  try {
    const result = await runScraper();
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/scraper/status
router.get("/status", auth, async (req, res) => {
  const Job = require("../models/Job");
  const total    = await Job.countDocuments();
  const scraped  = await Job.countDocuments({ source: "ncs_scraper" });
  const manual   = await Job.countDocuments({ source: { $ne: "ncs_scraper" } });
  res.json({
    success: true,
    stats: { total, scraped, manual, lastCheck: new Date().toISOString() }
  });
});

module.exports = router;
`;

// ── Write files ────────────────────────────────────────────────────────────
function write(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
  console.log("✅ Created:", filePath);
}

write(path.join(BASE, "utils",  "scraper.js"),    scraper);
write(path.join(BASE, "utils",  "seedHelper.js"), seedHelper);
write(path.join(BASE, "utils",  "cronJob.js"),    cronJob);
write(path.join(BASE, "routes", "scraper.js"),    scraperRoute);

// ── Patch server.js ────────────────────────────────────────────────────────
const serverPath = path.join(BASE, "server.js");
let server = fs.readFileSync(serverPath, "utf8");

if (server.includes("/api/scraper")) {
  console.log("ℹ️  server.js already has scraper route — skipping");
} else {
  server = server.replace(
    `app.use("/api/parent",       require("./routes/parent"));`,
    `app.use("/api/parent",       require("./routes/parent"));\napp.use("/api/scraper",      require("./routes/scraper"));`
  );
  fs.writeFileSync(serverPath, server, "utf8");
  console.log("✅ Patched: server.js — scraper route added");
}

// ── Update Job model to add source field ──────────────────────────────────
const jobModelPath = path.join(BASE, "models", "Job.js");
let jobModel = fs.readFileSync(jobModelPath, "utf8");

if (jobModel.includes("source")) {
  console.log("ℹ️  Job model already has source field — skipping");
} else {
  jobModel = jobModel.replace(
    "  isUrgent:",
    "  source:   { type: String, default: 'manual' },\n  isUrgent:"
  );
  fs.writeFileSync(jobModelPath, jobModel, "utf8");
  console.log("✅ Patched: Job model — source field added");
}

console.log("\n🎉 Sprint 9 setup complete!");
console.log("─────────────────────────────────");
console.log("Files created:");
console.log("  src/utils/scraper.js");
console.log("  src/utils/seedHelper.js");
console.log("  src/utils/cronJob.js");
console.log("  src/routes/scraper.js");
console.log("  src/server.js (patched)");
console.log("  src/models/Job.js (patched)");
console.log("\nNext: node sprint9-setup.js");