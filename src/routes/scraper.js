const express    = require("express");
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
