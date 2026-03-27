/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║  UdyogSaarthi — Sprint 4 Installer                             ║
 * ║  Creates: Applications API (apply, track, status machine)       ║
 * ║                                                                 ║
 * ║  HOW TO RUN:                                                    ║
 * ║  1. cd "C:\Users\Nithin Sai C H\Desktop\udyogsaarthi-backend"  ║
 * ║  2. node sprint4-setup.js                                       ║
 * ║                                                                 ║
 * ║  PREREQUISITE: Sprints 1, 2, 3 must be complete.               ║
 * ╚══════════════════════════════════════════════════════════════════╝
 */

const fs   = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const c = {
  green:  (s) => `\x1b[32m${s}\x1b[0m`,
  blue:   (s) => `\x1b[34m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  red:    (s) => `\x1b[31m${s}\x1b[0m`,
  bold:   (s) => `\x1b[1m${s}\x1b[0m`,
  cyan:   (s) => `\x1b[36m${s}\x1b[0m`,
};

const log  = (msg) => console.log(`${c.green("✅")} ${msg}`);
const info = (msg) => console.log(`${c.blue("ℹ️ ")} ${msg}`);
const warn = (msg) => console.log(`${c.yellow("⚠️ ")} ${msg}`);
const head = (msg) => console.log(`\n${c.bold(c.cyan(msg))}`);

function write(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
  log(`Created: ${c.yellow(filePath)}`);
}

// ── Pre-flight checks ─────────────────────────────────────────────
const required = ["server.js", "models/Job.js", "middleware/authMiddleware.js"];
required.forEach((f) => {
  if (!fs.existsSync(f)) {
    console.log(`\n${c.red("❌  Missing:")} ${f}`);
    console.log("   Please run sprint1, sprint2, sprint3 installers first.\n");
    process.exit(1);
  }
});

console.log(c.bold(c.cyan("\n📋  UdyogSaarthi — Sprint 4: Applications API\n")));

// ── 1. models/Application.js ──────────────────────────────────────
head("STEP 1 — Creating models/Application.js");
write("models/Application.js", `const mongoose = require("mongoose");

const documentSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["disability_certificate","udid_card","identity_proof","address_proof",
             "educational_certificate","experience_certificate","photograph","other"],
      required: true,
    },
    name: { type: String, required: true },
    url:  { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status:    { type: String, required: true },
    changedAt: { type: Date, default: Date.now },
    changedBy: { type: String, default: "system" },
    note:      { type: String, default: "" },
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    jobId:  { type: mongoose.Schema.Types.ObjectId, ref: "Job",  required: true, index: true },

    applicantSnapshot: {
      name:              String,
      email:             String,
      phone:             String,
      disabilityType:    String,
      disabilityPercent: Number,
      udidNumber:        String,
    },

    status: {
      type:    String,
      enum:    ["draft","submitted","under_review","shortlisted","rejected","withdrawn","selected"],
      default: "submitted",
      index:   true,
    },
    statusHistory: [statusHistorySchema],

    coverLetter:  { type: String, maxlength: 2000, default: "" },
    documents:    [documentSchema],

    rpwdCategory: {
      type: String,
      enum: ["LD","VI","HH","MD","ASD","ID","MH","OTHER"],
    },
    appliedUnderQuota: { type: Boolean, default: true },

    recruiterNotes:   { type: String, default: "", select: false },
    interviewDate:    { type: Date },
    interviewMode:    { type: String, enum: ["in_person","video","telephonic"] },
    interviewLocation:{ type: String },

    submittedAt:  { type: Date },
    withdrawnAt:  { type: Date },
  },
  {
    timestamps: true,
    toJSON:     { virtuals: true },
    toObject:   { virtuals: true },
  }
);

// One application per user per job
applicationSchema.index({ userId: 1, jobId: 1 }, { unique: true });

applicationSchema.virtual("daysSinceSubmission").get(function () {
  if (!this.submittedAt) return null;
  return Math.floor((Date.now() - this.submittedAt) / 86400000);
});

applicationSchema.pre("save", function (next) {
  if (this.isModified("status")) {
    this.statusHistory.push({ status: this.status, changedAt: new Date() });
    if (this.status === "submitted" && !this.submittedAt) this.submittedAt = new Date();
    if (this.status === "withdrawn") this.withdrawnAt = new Date();
  }
  next();
});

module.exports = mongoose.model("Application", applicationSchema);
`);

// ── 2. controllers/applicationController.js ──────────────────────
head("STEP 2 — Creating controllers/applicationController.js");
write("controllers/applicationController.js", `const Application = require("../models/Application");
const Job          = require("../models/Job");

const paginate = (query = {}) => {
  const page  = Math.max(1, parseInt(query.page)  || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit) || 10));
  const skip  = (page - 1) * limit;
  return { page, limit, skip };
};

// ── POST /api/applications ────────────────────────────────────────
exports.createApplication = async (req, res) => {
  try {
    const userId = req.user._id;
    const { jobId, coverLetter, rpwdCategory, documents } = req.body;

    const job = await Job.findById(jobId);
    if (!job)
      return res.status(404).json({ success: false, message: "Job not found." });
    if (!job.rpwdQuota || job.rpwdSeats === 0)
      return res.status(400).json({ success: false, message: "This job has no RPwD quota seats." });

    const existing = await Application.findOne({ userId, jobId });
    if (existing)
      return res.status(409).json({ success: false, message: "You have already applied for this job.", applicationId: existing._id });

    const applicantSnapshot = {
      name:              req.user.name  || "",
      email:             req.user.email || "",
      phone:             req.user.phone || "",
      disabilityType:    req.user.disabilityType    || "",
      disabilityPercent: req.user.disabilityPercent || null,
      udidNumber:        req.user.udidNumber        || "",
    };

    const application = await Application.create({
      userId, jobId, applicantSnapshot,
      coverLetter: coverLetter || "",
      rpwdCategory: rpwdCategory || "OTHER",
      documents: documents || [],
      status: "submitted",
    });

    await application.populate("jobId", "title department ministry location");

    res.status(201).json({
      success: true,
      message: "Application submitted under RPwD quota.",
      data: application,
    });
  } catch (err) {
    if (err.code === 11000)
      return res.status(409).json({ success: false, message: "You have already applied for this job." });
    console.error("[createApplication]", err);
    res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
};

// ── GET /api/applications ─────────────────────────────────────────
exports.getMyApplications = async (req, res) => {
  try {
    const userId = req.user._id;
    const { page, limit, skip } = paginate(req.query);
    const filter = { userId };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.jobId)  filter.jobId  = req.query.jobId;

    const [applications, total, statusCounts] = await Promise.all([
      Application.find(filter)
        .populate("jobId", "title department ministry location closingDate salary")
        .sort({ createdAt: -1 }).skip(skip).limit(limit).lean({ virtuals: true }),
      Application.countDocuments(filter),
      Application.aggregate([
        { $match: { userId: req.user._id } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);

    const summary = statusCounts.reduce((acc, cur) => { acc[cur._id] = cur.count; return acc; }, {});

    res.json({
      success: true, data: applications, summary,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit),
                    hasNext: page * limit < total, hasPrev: page > 1 },
    });
  } catch (err) {
    console.error("[getMyApplications]", err);
    res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
};

// ── GET /api/applications/:id ─────────────────────────────────────
exports.getApplicationById = async (req, res) => {
  try {
    const application = await Application.findOne({ _id: req.params.id, userId: req.user._id }).populate("jobId");
    if (!application)
      return res.status(404).json({ success: false, message: "Application not found." });
    res.json({ success: true, data: application });
  } catch (err) {
    res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
};

// ── GET /api/applications/:id/track ──────────────────────────────
exports.getStatusTracker = async (req, res) => {
  try {
    const application = await Application.findOne(
      { _id: req.params.id, userId: req.user._id },
      "status statusHistory submittedAt interviewDate interviewMode interviewLocation jobId"
    ).populate("jobId", "title department ministry");
    if (!application)
      return res.status(404).json({ success: false, message: "Application not found." });
    res.json({ success: true, data: application });
  } catch (err) {
    res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
};

// ── PATCH /api/applications/:id ───────────────────────────────────
exports.updateApplication = async (req, res) => {
  try {
    const application = await Application.findOne({ _id: req.params.id, userId: req.user._id });
    if (!application)
      return res.status(404).json({ success: false, message: "Application not found." });
    if (!["draft","submitted"].includes(application.status))
      return res.status(400).json({ success: false, message: \`Cannot edit an application with status "\${application.status}".\` });
    ["coverLetter","documents","rpwdCategory"].forEach(f => {
      if (req.body[f] !== undefined) application[f] = req.body[f];
    });
    await application.save();
    res.json({ success: true, message: "Application updated.", data: application });
  } catch (err) {
    res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
};

// ── PATCH /api/applications/:id/withdraw ──────────────────────────
exports.withdrawApplication = async (req, res) => {
  try {
    const application = await Application.findOne({ _id: req.params.id, userId: req.user._id });
    if (!application)
      return res.status(404).json({ success: false, message: "Application not found." });
    if (["withdrawn","selected","rejected"].includes(application.status))
      return res.status(400).json({ success: false, message: \`Cannot withdraw an application that is "\${application.status}".\` });
    application.status = "withdrawn";
    await application.save();
    res.json({ success: true, message: "Application withdrawn.", data: { _id: application._id, status: application.status } });
  } catch (err) {
    res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
};

// ── DELETE /api/applications/:id ──────────────────────────────────
exports.deleteApplication = async (req, res) => {
  try {
    const application = await Application.findOne({ _id: req.params.id, userId: req.user._id });
    if (!application)
      return res.status(404).json({ success: false, message: "Application not found." });
    if (application.status !== "draft")
      return res.status(400).json({ success: false, message: "Only draft applications can be deleted." });
    await application.deleteOne();
    res.json({ success: true, message: "Draft application deleted." });
  } catch (err) {
    res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
};

// ── ADMIN: GET /api/admin/applications ───────────────────────────
exports.getAllApplications = async (req, res) => {
  try {
    const { page, limit, skip } = paginate(req.query);
    const filter = {};
    if (req.query.status)       filter.status       = req.query.status;
    if (req.query.jobId)        filter.jobId         = req.query.jobId;
    if (req.query.rpwdCategory) filter.rpwdCategory  = req.query.rpwdCategory;

    const [applications, total] = await Promise.all([
      Application.find(filter)
        .populate("userId", "name email phone disabilityType udidNumber")
        .populate("jobId",  "title department ministry")
        .sort({ submittedAt: -1 }).skip(skip).limit(limit),
      Application.countDocuments(filter),
    ]);

    res.json({ success: true, data: applications,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (err) {
    res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
};

// ── ADMIN: PATCH /api/admin/applications/:id/status ───────────────
exports.updateApplicationStatus = async (req, res) => {
  try {
    const { status, note, interviewDate, interviewMode, interviewLocation } = req.body;
    const validTransitions = {
      submitted:    ["under_review","rejected"],
      under_review: ["shortlisted","rejected"],
      shortlisted:  ["selected","rejected"],
      selected: [], rejected: [], withdrawn: [], draft: ["submitted"],
    };
    const application = await Application.findById(req.params.id);
    if (!application)
      return res.status(404).json({ success: false, message: "Application not found." });
    const allowed = validTransitions[application.status] || [];
    if (!allowed.includes(status))
      return res.status(400).json({ success: false,
        message: \`Cannot move "\${application.status}" → "\${status}". Allowed: [\${allowed.join(", ")}]\` });
    application.status = status;
    if (note && application.statusHistory.length)
      application.statusHistory[application.statusHistory.length - 1].note = note;
    if (interviewDate)     application.interviewDate     = new Date(interviewDate);
    if (interviewMode)     application.interviewMode     = interviewMode;
    if (interviewLocation) application.interviewLocation = interviewLocation;
    await application.save();
    res.json({ success: true, message: \`Status updated to "\${status}".\`,
      data: { _id: application._id, status: application.status, statusHistory: application.statusHistory } });
  } catch (err) {
    res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
};
`);

// ── 3. routes/applicationRoutes.js ───────────────────────────────
head("STEP 3 — Creating routes/applicationRoutes.js");
write("routes/applicationRoutes.js", `const express = require("express");
const router  = express.Router();
const ctrl    = require("../controllers/applicationController");
const { verifyToken } = require("../middleware/authMiddleware");

router.use(verifyToken);

router.post(  "/",              ctrl.createApplication);
router.get(   "/",              ctrl.getMyApplications);
router.get(   "/:id",           ctrl.getApplicationById);
router.get(   "/:id/track",     ctrl.getStatusTracker);
router.patch( "/:id",           ctrl.updateApplication);
router.patch( "/:id/withdraw",  ctrl.withdrawApplication);
router.delete("/:id",           ctrl.deleteApplication);

module.exports = router;
`);

// ── 4. routes/adminApplicationRoutes.js ──────────────────────────
head("STEP 4 — Creating routes/adminApplicationRoutes.js");
write("routes/adminApplicationRoutes.js", `const express = require("express");
const router  = express.Router();
const { getAllApplications, updateApplicationStatus } = require("../controllers/applicationController");
const { verifyToken }  = require("../middleware/authMiddleware");
const { requireAdmin } = require("../middleware/roleMiddleware");

router.use(verifyToken, requireAdmin);

router.get(  "/",           getAllApplications);
router.patch("/:id/status", updateApplicationStatus);

module.exports = router;
`);

// ── 5. scripts/seedApplications.js ───────────────────────────────
head("STEP 5 — Creating scripts/seedApplications.js");
write("scripts/seedApplications.js", `require("dotenv").config();
const mongoose    = require("mongoose");
const Application = require("../models/Application");
const User        = require("../models/User");
const Job         = require("../models/Job");

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("✅  Connected to MongoDB");

    const users = await User.find().limit(5);
    const jobs  = await Job.find().limit(12);

    if (!users.length || !jobs.length) {
      console.error("❌  No users or jobs found. Seed those first.");
      process.exit(1);
    }

    await Application.deleteMany({});
    console.log("🗑️   Cleared existing applications");

    const STATUSES = ["submitted","under_review","shortlisted","rejected","withdrawn"];
    const CATEGORIES = ["LD","VI","HH","MD","ASD"];
    const apps = [];
    const seen = new Set();

    for (let i = 0; i < 20; i++) {
      const user = users[i % users.length];
      const job  = jobs[i % jobs.length];
      const key  = \`\${user._id}-\${job._id}\`;
      if (seen.has(key)) continue;
      seen.add(key);

      apps.push({
        userId: user._id, jobId: job._id,
        applicantSnapshot: {
          name: user.name || "Test User", email: user.email || "test@test.com",
          phone: user.phone || "9876543210",
          disabilityType: "Locomotor", disabilityPercent: 45,
          udidNumber: \`UDID\${100000 + i}\`,
        },
        coverLetter: \`Applying under 4% RPwD reservation. UDID and disability certificate enclosed.\`,
        rpwdCategory: CATEGORIES[i % CATEGORIES.length],
        status: STATUSES[i % STATUSES.length],
        submittedAt: new Date(Date.now() - i * 3 * 86400000),
        documents: [
          { type: "disability_certificate", name: "cert.pdf", url: "/uploads/cert.pdf" },
          { type: "udid_card",              name: "udid.pdf", url: "/uploads/udid.pdf" },
        ],
      });
    }

    const inserted = await Application.insertMany(apps);
    console.log(\`✅  Seeded \${inserted.length} applications\`);

    const summary = await Application.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]);
    console.log("\\n📊  Status breakdown:");
    summary.forEach(s => console.log(\`   \${s._id}: \${s.count}\`));
    process.exit(0);
  } catch (err) {
    console.error("❌  Seed failed:", err.message);
    process.exit(1);
  }
}

seed();
`);

// ── 6. Patch server.js ────────────────────────────────────────────
head("STEP 6 — Updating server.js with application routes");
let serverContent = fs.readFileSync("server.js", "utf8");
if (!serverContent.includes("applicationRoutes")) {
  serverContent = serverContent.replace(
    `app.use("/api/jobs", jobRoutes);`,
    `app.use("/api/jobs", jobRoutes);\nconst applicationRoutes      = require("./routes/applicationRoutes");\nconst adminApplicationRoutes = require("./routes/adminApplicationRoutes");\napp.use("/api/applications",       applicationRoutes);\napp.use("/api/admin/applications", adminApplicationRoutes);`
  );
  fs.writeFileSync("server.js", serverContent, "utf8");
  log("server.js updated with application routes");
} else {
  warn("server.js already has application routes — skipping");
}

// ── Final message ─────────────────────────────────────────────────
console.log(`
${c.bold(c.cyan("════════════════════════════════════════════════════"))}
${c.bold(c.green("  ✅  Sprint 4 setup complete!"))}
${c.bold(c.cyan("════════════════════════════════════════════════════"))}

${c.bold("Files created:")}
  📄 models/Application.js
  📄 controllers/applicationController.js
  📄 routes/applicationRoutes.js
  📄 routes/adminApplicationRoutes.js
  📄 scripts/seedApplications.js
  📄 server.js (updated)

${c.bold("Seed sample applications:")}
  ${c.cyan("node scripts/seedApplications.js")}

${c.bold("Test these endpoints (replace <TOKEN> and <ID>):")}

  ${c.cyan("Apply for a job:")}
  curl -X POST http://localhost:4000/api/applications \\
    -H "Authorization: Bearer <TOKEN>" \\
    -H "Content-Type: application/json" \\
    -d '{"jobId":"<JOB_ID>","coverLetter":"Applying under RPwD quota.","rpwdCategory":"LD"}'

  ${c.cyan("My applications:")}
  curl http://localhost:4000/api/applications \\
    -H "Authorization: Bearer <TOKEN>"

  ${c.cyan("Track status:")}
  curl http://localhost:4000/api/applications/<APP_ID>/track \\
    -H "Authorization: Bearer <TOKEN>"

  ${c.cyan("Withdraw:")}
  curl -X PATCH http://localhost:4000/api/applications/<APP_ID>/withdraw \\
    -H "Authorization: Bearer <TOKEN>"

${c.bold("Verification checklist:")}
  [ ] npm run dev starts without errors
  [ ] POST /api/applications creates an application
  [ ] GET /api/applications returns list with summary counts
  [ ] PATCH /api/applications/:id/withdraw changes status
  [ ] Duplicate application returns 409 Conflict
  [ ] GET /api/applications/:id/track returns statusHistory array

${c.bold("All 4 sprints complete! 🎉")}
Your UdyogSaarthi backend is ready.
Next: Sprint 5 — Dashboard Stats + Notifications API
`);