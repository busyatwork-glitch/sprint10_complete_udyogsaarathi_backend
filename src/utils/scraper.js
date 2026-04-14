const puppeteer = require("puppeteer");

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
        const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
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

    console.log(`📦 Found ${jobs.length} job listings on NCS`);
    await browser.close();
    return jobs;

  } catch (err) {
    console.error("❌ Scraper error:", err.message);
    await browser.close();
    return [];
  }
}

module.exports = { scrapeNCSJobs, mapDisabilityType };
