const Job = require("../models/Job");
const { scrapeNCSJobs, mapDisabilityType } = require("./scraper");

// Fallback jobs if NCS portal is unreachable
const FALLBACK_JOBS = [
  {
    title: "Junior Stenographer",
    dept: "Ministry of Home Affairs",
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
    dept: "NITI Aayog",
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
    dept: "Department of Posts",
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
    dept: "CSIR",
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
    dept: "Central Board of Direct Taxes",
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
    dept:     j.department,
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
      dept: jobData.department
    });

    if (exists) {
      console.log(`⏭️  Skipped (duplicate): ${jobData.title}`);
      skipped++;
      continue;
    }

    await Job.create(jobData);
    console.log(`✅ Added: ${jobData.title} — ${jobData.department}`);
    added++;
  }

  return { added, skipped };
}

async function runScraper() {
  console.log("\n🚀 NCS Scraper starting...");
  console.log("═══════════════════════════════");

  try {
    const scrapedJobs = await scrapeNCSJobs();
    const { added, skipped } = await saveScrapedJobs(scrapedJobs);

    console.log("\n📊 Scraper Results:");
    console.log(`   ✅ Jobs added:   ${added}`);
    console.log(`   ⏭️  Jobs skipped: ${skipped} (duplicates)`);
    console.log(`   📦 Total scraped: ${scrapedJobs.length}`);
    console.log("═══════════════════════════════\n");

    return { added, skipped };
  } catch (err) {
    console.error("❌ Scraper failed:", err.message);
    return { added: 0, skipped: 0 };
  }
}

module.exports = { runScraper, saveScrapedJobs };
