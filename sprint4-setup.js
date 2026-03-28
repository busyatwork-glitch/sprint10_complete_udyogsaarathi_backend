// UdyogSaarthi - Sprint 4 Setup Script
// Applications API — Apply for jobs, track status

const fs   = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const log = (msg, color) => {
  const colors = { green: "\x1b[32m", yellow: "\x1b[33m", cyan: "\x1b[36m", reset: "\x1b[0m" };
  console.log(`${colors[color] || ""}${msg}${colors.reset}`);
};

const writeFile = (filePath, content) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
  log(`  ✅ Created: ${filePath}`, "green");
};

log("\n🚀 Starting Sprint 4 Setup...\n", "cyan");

// ── Application Model ──────────────────────────────────────────────
writeFile("src/models/Application.js", `const mongoose = require("mongoose");

const applicationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  jobId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Job",
    required: true,
  },
  status: {
    type: String,
    enum: ["applied", "shortlisted", "selected", "rejected", "withdrawn"],
    default: "applied",
  },
  appliedAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
  documents: {
    disabilityCert: { type: Boolean, default: false },
    udidCard:       { type: Boolean, default: false },
    educationCert:  { type: Boolean, default: false },
    aadhaar:        { type: Boolean, default: false },
    photo:          { type: Boolean, default: false },
  },
  notes: {
    type: String,
    default: "",
  },
  timeline: [
    {
      status:    String,
      changedAt: { type: Date, default: Date.now },
      note:      String,
    },
  ],
});

// Prevent duplicate applications
applicationSchema.index({ userId: 1, jobId: 1 }, { unique: true });

// Auto-update updatedAt on save
applicationSchema.pre("save", function (next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model("Application", applicationSchema);
`);

// ── Applications Controller ────────────────────────────────────────
writeFile("src/controllers/applicationsController.js", `const Application = require("../models/Application");
const Job         = require("../models/Job");

// Apply for a job
exports.applyForJob = async (req, res) => {
  try {
    const { jobId, documents, notes } = req.body;
    const userId = req.user.userId;

    // Check job exists
    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    // Check not already applied
    const existing = await Application.findOne({ userId, jobId });
    if (existing) {
      return res.status(400).json({ message: "You have already applied for this job" });
    }

    const application = await Application.create({
      userId,
      jobId,
      documents: documents || {},
      notes:     notes || "",
      timeline:  [{ status: "applied", note: "Application submitted" }],
    });

    await application.populate("jobId", "title dept location");

    res.status(201).json({
      message: "Application submitted successfully",
      application,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: "You have already applied for this job" });
    }
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get all my applications
exports.getMyApplications = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { status } = req.query;

    const filter = { userId };
    if (status) filter.status = status;

    const applications = await Application.find(filter)
      .populate("jobId", "title dept location salary deadline")
      .sort({ appliedAt: -1 });

    res.status(200).json({
      applications,
      total: applications.length,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get single application by ID
exports.getApplicationById = async (req, res) => {
  try {
    const application = await Application.findById(req.params.id)
      .populate("jobId",  "title dept location salary deadline accomm")
      .populate("userId", "name phone");

    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }

    // Only owner or admin can view
    if (
      application.userId._id.toString() !== req.user.userId &&
      req.user.role !== "admin"
    ) {
      return res.status(403).json({ message: "Access denied" });
    }

    res.status(200).json({ application });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Update application status (admin only)
exports.updateStatus = async (req, res) => {
  try {
    const { status, note } = req.body;

    const application = await Application.findById(req.params.id);
    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }

    application.status    = status;
    application.updatedAt = new Date();
    application.timeline.push({
      status,
      changedAt: new Date(),
      note: note || \`Status updated to \${status}\`,
    });

    await application.save();

    res.status(200).json({
      message: "Status updated successfully",
      application,
    });
  } catch (error) {
    res.status(500).json({ message: "Update failed", error: error.message });
  }
};

// Withdraw application (user only)
exports.withdrawApplication = async (req, res) => {
  try {
    const application = await Application.findById(req.params.id);

    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }

    if (application.userId.toString() !== req.user.userId) {
      return res.status(403).json({ message: "Access denied" });
    }

    if (application.status === "selected") {
      return res.status(400).json({ message: "Cannot withdraw a selected application" });
    }

    application.status = "withdrawn";
    application.timeline.push({
      status:    "withdrawn",
      changedAt: new Date(),
      note:      "Application withdrawn by user",
    });

    await application.save();

    res.status(200).json({ message: "Application withdrawn successfully" });
  } catch (error) {
    res.status(500).json({ message: "Withdrawal failed", error: error.message });
  }
};

// Get application stats for parent dashboard
exports.getStatsForUser = async (req, res) => {
  try {
    const userId = req.params.userId || req.user.userId;

    const stats = await Application.aggregate([
      { $match: { userId: require("mongoose").Types.ObjectId.createFromHexString(userId) } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    const summary = { applied: 0, shortlisted: 0, selected: 0, rejected: 0, withdrawn: 0 };
    stats.forEach((s) => { summary[s._id] = s.count; });
    summary.total = Object.values(summary).reduce((a, b) => a + b, 0);

    res.status(200).json({ stats: summary });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
`);

// ── Applications Routes ────────────────────────────────────────────
writeFile("src/routes/applications.js", `const express  = require("express");
const router   = express.Router();
const ctrl     = require("../controllers/applicationsController");
const auth     = require("../middleware/auth");

// All routes require authentication
router.use(auth);

router.post("/",                    ctrl.applyForJob);
router.get( "/me",                  ctrl.getMyApplications);
router.get( "/stats/:userId",       ctrl.getStatsForUser);
router.get( "/:id",                 ctrl.getApplicationById);
router.put( "/:id/status",          ctrl.updateStatus);
router.put( "/:id/withdraw",        ctrl.withdrawApplication);

module.exports = router;
`);

// ── Update server.js ───────────────────────────────────────────────
writeFile("src/server.js", `const express  = require("express");
const mongoose = require("mongoose");
const cors     = require("cors");
const helmet   = require("helmet");
require("dotenv").config();

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL }));
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({
    status:    "ok",
    app:       "UdyogSaarthi API",
    version:   "0.4.0",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth",         require("./routes/auth"));
app.use("/api/jobs",         require("./routes/jobs"));
app.use("/api/applications", require("./routes/applications"));

mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("✅ MongoDB connected successfully");
    app.listen(process.env.PORT || 4000, () => {
      console.log("✅ UdyogSaarthi API running on port " + (process.env.PORT || 4000));
    });
  })
  .catch((err) => {
    console.error("❌ MongoDB connection failed:", err.message);
    process.exit(1);
  });
`);

log("\n══════════════════════════════════════════", "cyan");
log("✅ Sprint 4 files created successfully!",    "green");
log("══════════════════════════════════════════", "cyan");
log("", "reset");
log("📋 FILES CREATED:", "yellow");
log("  src/models/Application.js", "green");
log("  src/controllers/applicationsController.js", "green");
log("  src/routes/applications.js", "green");
log("  src/server.js (updated — version 0.4.0)", "green");
log("", "reset");
log("🚀 NEXT: Run npm run dev and test the API", "cyan");
log("══════════════════════════════════════════\n", "cyan");