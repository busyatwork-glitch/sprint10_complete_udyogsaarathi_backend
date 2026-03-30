const fs = require("fs");
const path = require("path");

const BASE = path.join("C:\\Users\\Nithin Sai C H\\Desktop\\udyogsaarthi-backend", "src");

// ── 1. Course Model ────────────────────────────────────────────────────────
const courseModel = `const mongoose = require("mongoose");

const lessonSchema = new mongoose.Schema({
  title:       { type: String, required: true },
  description: { type: String },
  duration:    { type: Number }, // minutes
  videoUrl:    { type: String },
  order:       { type: Number, required: true }
});

const courseSchema = new mongoose.Schema({
  title:       { type: String, required: true },
  description: { type: String },
  category: {
    type: String,
    enum: ["interview_prep", "resume_writing", "govt_exam", "computer_skills", "life_skills", "other"],
    required: true
  },
  targetDisabilities: [{ type: String }],
  lessons:     [lessonSchema],
  totalLessons:{ type: Number, default: 0 },
  thumbnail:   { type: String },
  isPublished: { type: Boolean, default: false },
  createdAt:   { type: Date, default: Date.now },
  updatedAt:   { type: Date, default: Date.now }
});

courseSchema.pre("save", function () {
  this.updatedAt  = new Date();
  this.totalLessons = this.lessons.length;
});

module.exports = mongoose.model("Course", courseSchema);
`;

// ── 2. Progress Model ──────────────────────────────────────────────────────
const progressModel = `const mongoose = require("mongoose");

const progressSchema = new mongoose.Schema({
  userId:           { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  courseId:         { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true },
  completedLessons: [{ type: mongoose.Schema.Types.ObjectId }],
  percentComplete:  { type: Number, default: 0 },
  startedAt:        { type: Date, default: Date.now },
  completedAt:      { type: Date },
  lastAccessedAt:   { type: Date, default: Date.now },
  updatedAt:        { type: Date, default: Date.now }
});

progressSchema.pre("save", function () {
  this.updatedAt = new Date();
});

progressSchema.index({ userId: 1, courseId: 1 }, { unique: true });

module.exports = mongoose.model("Progress", progressSchema);
`;

// ── 3. Parent-Child Link Model ─────────────────────────────────────────────
const parentLinkModel = `const mongoose = require("mongoose");

const parentLinkSchema = new mongoose.Schema({
  parentId:  { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  childId:   { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  relation:  { type: String, enum: ["parent", "guardian", "sibling", "caregiver"], default: "parent" },
  isActive:  { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

parentLinkSchema.index({ parentId: 1, childId: 1 }, { unique: true });

module.exports = mongoose.model("ParentLink", parentLinkSchema);
`;

// ── 4. Coaching Controller ─────────────────────────────────────────────────
const coachingController = `const Course   = require("../models/Course");
const Progress = require("../models/Progress");

// GET /api/coaching
exports.getAllCourses = async (req, res) => {
  try {
    const filter = { isPublished: true };
    if (req.query.category) filter.category = req.query.category;

    const courses = await Course.find(filter)
      .select("title description category totalLessons thumbnail targetDisabilities")
      .sort({ createdAt: -1 });

    res.json({ success: true, count: courses.length, courses });
  } catch (err) {
    console.error("getAllCourses error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/coaching/:id
exports.getCourseById = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ success: false, message: "Course not found" });
    }

    // Get user progress for this course if logged in
    let progress = null;
    if (req.user) {
      progress = await Progress.findOne({
        userId:   req.user.userId,
        courseId: req.params.id
      });
    }

    res.json({ success: true, course, progress });
  } catch (err) {
    console.error("getCourseById error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/coaching (admin only)
exports.createCourse = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Admin access required" });
    }

    const course = await Course.create(req.body);
    res.status(201).json({ success: true, course });
  } catch (err) {
    console.error("createCourse error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/coaching/:id/progress
exports.updateProgress = async (req, res) => {
  try {
    const { lessonId } = req.body;
    if (!lessonId) {
      return res.status(400).json({ success: false, message: "lessonId is required" });
    }

    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ success: false, message: "Course not found" });
    }

    let progress = await Progress.findOne({
      userId:   req.user.userId,
      courseId: req.params.id
    });

    if (!progress) {
      progress = new Progress({
        userId:   req.user.userId,
        courseId: req.params.id
      });
    }

    // Add lesson if not already completed
    const alreadyDone = progress.completedLessons
      .map(id => id.toString())
      .includes(lessonId.toString());

    if (!alreadyDone) {
      progress.completedLessons.push(lessonId);
    }

    // Calculate percent
    const total = course.totalLessons || 1;
    progress.percentComplete  = Math.round((progress.completedLessons.length / total) * 100);
    progress.lastAccessedAt   = new Date();

    if (progress.percentComplete >= 100) {
      progress.completedAt = new Date();
    }

    await progress.save();

    res.json({ success: true, progress });
  } catch (err) {
    console.error("updateProgress error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/coaching/my-progress
exports.getMyProgress = async (req, res) => {
  try {
    const progressList = await Progress.find({ userId: req.user.userId });

    const populated = await Promise.all(
      progressList.map(async p => {
        const obj = p.toObject();
        await p.populate({ path: "courseId", select: "title category totalLessons thumbnail" });
        obj.course = p.courseId;
        return obj;
      })
    );

    res.json({ success: true, count: progressList.length, progress: populated });
  } catch (err) {
    console.error("getMyProgress error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};
`;

// ── 5. Parent Controller ───────────────────────────────────────────────────
const parentController = `const ParentLink  = require("../models/ParentLink");
const User        = require("../models/User");
const Application = require("../models/Application");
const Document    = require("../models/Document");

// POST /api/parent/link
exports.linkChild = async (req, res) => {
  try {
    const { childPhone, relation } = req.body;
    if (!childPhone) {
      return res.status(400).json({ success: false, message: "childPhone is required" });
    }

    const child = await User.findOne({ phone: childPhone });
    if (!child) {
      return res.status(404).json({ success: false, message: "No user found with that phone number" });
    }

    if (child._id.toString() === req.user.userId.toString()) {
      return res.status(400).json({ success: false, message: "Cannot link yourself" });
    }

    const existing = await ParentLink.findOne({
      parentId: req.user.userId,
      childId:  child._id
    });

    if (existing) {
      return res.status(409).json({ success: false, message: "Already linked to this child" });
    }

    const link = await ParentLink.create({
      parentId: req.user.userId,
      childId:  child._id,
      relation: relation || "parent"
    });

    res.status(201).json({ success: true, link });
  } catch (err) {
    console.error("linkChild error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/parent/children
exports.getChildren = async (req, res) => {
  try {
    const links = await ParentLink.find({
      parentId: req.user.userId,
      isActive: true
    });

    const children = await Promise.all(
      links.map(async link => {
        await link.populate({ path: "childId", select: "name phone role disabilityType" });
        return {
          relation: link.relation,
          child:    link.childId
        };
      })
    );

    res.json({ success: true, count: children.length, children });
  } catch (err) {
    console.error("getChildren error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/parent/children/:id/activity
exports.getChildActivity = async (req, res) => {
  try {
    const childId = req.params.id;

    // Verify this parent is linked to this child
    const link = await ParentLink.findOne({
      parentId: req.user.userId,
      childId,
      isActive: true
    });

    if (!link) {
      return res.status(403).json({ success: false, message: "You are not linked to this child" });
    }

    // Get child's applications and documents
    const [applications, documents] = await Promise.all([
      Application.find({ userId: childId })
        .populate({ path: "jobId", select: "title department location" })
        .sort({ appliedAt: -1 })
        .limit(10),
      Document.find({ userId: childId })
        .select("type fileName status expiryDate uploadedAt")
        .sort({ uploadedAt: -1 })
    ]);

    res.json({
      success: true,
      activity: {
        applications,
        documents,
        summary: {
          totalApplications: applications.length,
          totalDocuments:    documents.length,
          pendingDocs:       documents.filter(d => d.status === "pending").length
        }
      }
    });
  } catch (err) {
    console.error("getChildActivity error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};
`;

// ── 6. Coaching Routes ─────────────────────────────────────────────────────
const coachingRoutes = `const express = require("express");
const router  = express.Router();
const auth    = require("../middleware/auth");
const {
  getAllCourses,
  getCourseById,
  createCourse,
  updateProgress,
  getMyProgress
} = require("../controllers/coachingController");

router.get  ("/",              getAllCourses);
router.get  ("/my-progress",   auth, getMyProgress);
router.get  ("/:id",           getCourseById);
router.post ("/",              auth, createCourse);
router.post ("/:id/progress",  auth, updateProgress);

module.exports = router;
`;

// ── 7. Parent Routes ───────────────────────────────────────────────────────
const parentRoutes = `const express = require("express");
const router  = express.Router();
const auth    = require("../middleware/auth");
const {
  linkChild,
  getChildren,
  getChildActivity
} = require("../controllers/parentController");

router.post ("/link",                  auth, linkChild);
router.get  ("/children",              auth, getChildren);
router.get  ("/children/:id/activity", auth, getChildActivity);

module.exports = router;
`;

// ── Write files ────────────────────────────────────────────────────────────
function write(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
  console.log("✅ Created:", filePath);
}

write(path.join(BASE, "models",      "Course.js"),           courseModel);
write(path.join(BASE, "models",      "Progress.js"),         progressModel);
write(path.join(BASE, "models",      "ParentLink.js"),       parentLinkModel);
write(path.join(BASE, "controllers", "coachingController.js"), coachingController);
write(path.join(BASE, "controllers", "parentController.js"), parentController);
write(path.join(BASE, "routes",      "coaching.js"),         coachingRoutes);
write(path.join(BASE, "routes",      "parent.js"),           parentRoutes);

// ── Patch server.js ────────────────────────────────────────────────────────
const serverPath = path.join(BASE, "server.js");
let server = fs.readFileSync(serverPath, "utf8");

if (server.includes("/api/coaching")) {
  console.log("ℹ️  server.js already has coaching routes — skipping patch");
} else {
  server = server.replace(
    `app.use("/api/documents",    require("./routes/documents"));`,
    `app.use("/api/documents",    require("./routes/documents"));\napp.use("/api/coaching",     require("./routes/coaching"));\napp.use("/api/parent",       require("./routes/parent"));`
  );
  fs.writeFileSync(serverPath, server, "utf8");
  console.log("✅ Patched: server.js — coaching + parent routes added");
}

console.log("\n🎉 Sprint 6 setup complete!");
console.log("─────────────────────────────────");
console.log("Files created:");
console.log("  src/models/Course.js");
console.log("  src/models/Progress.js");
console.log("  src/models/ParentLink.js");
console.log("  src/controllers/coachingController.js");
console.log("  src/controllers/parentController.js");
console.log("  src/routes/coaching.js");
console.log("  src/routes/parent.js");
console.log("  src/server.js (patched)");
console.log("\nNext: Check Window 1 — server should restart automatically.");