// UdyogSaarthi - Sprint 3 Setup Script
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

log("\n🚀 Starting Sprint 3 Setup...\n", "cyan");

// Step 1: Job Model
writeFile("src/models/Job.js", `const mongoose = require("mongoose");

const jobSchema = new mongoose.Schema({
  title:         { type: String, required: true },
  dept:          { type: String, required: true },
  location:      { type: String, required: true },
  salary:        { type: String },
  type:          { type: String },
  pwdTypes:      [String],
  vacancies:     { type: Number, default: 0 },
  deadline:      { type: Date },
  isNew:         { type: Boolean, default: false },
  isUrgent:      { type: Boolean, default: false },
  description:   { type: String },
  qualification: { type: String },
  ageLimit:      { type: String },
  experience:    { type: String },
  accomm:        [String],
  source:        { type: String, default: "manual" },
  isActive:      { type: Boolean, default: true },
  createdAt:     { type: Date, default: Date.now },
});

module.exports = mongoose.model("Job", jobSchema);
`);

// Step 2: Jobs Controller
writeFile("src/controllers/jobsController.js", `const Job = require("../models/Job");

// Get all jobs with filters
exports.getJobs = async (req, res) => {
  try {
    const {
      search,
      pwdType,
      location,
      type,
      page  = 1,
      limit = 10,
    } = req.query;

    const filter = { isActive: true };

    if (search) {
      filter.$or = [
        { title:    { $regex: search, $options: "i" } },
        { dept:     { $regex: search, $options: "i" } },
        { location: { $regex: search, $options: "i" } },
      ];
    }

    if (pwdType)   filter.pwdTypes  = { $in: [pwdType] };
    if (location)  filter.location  = { $regex: location, $options: "i" };
    if (type)      filter.type      = { $regex: type,     $options: "i" };

    const skip  = (parseInt(page) - 1) * parseInt(limit);
    const total = await Job.countDocuments(filter);
    const jobs  = await Job.find(filter)
      .sort({ isUrgent: -1, isNew: -1, createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    res.status(200).json({
      jobs,
      pagination: {
        total,
        page:       parseInt(page),
        pages:      Math.ceil(total / parseInt(limit)),
        limit:      parseInt(limit),
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get single job by ID
exports.getJobById = async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    res.status(200).json({ job });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Create new job (admin only)
exports.createJob = async (req, res) => {
  try {
    const job = await Job.create(req.body);
    res.status(201).json({ message: "Job created", job });
  } catch (error) {
    res.status(500).json({ message: "Creation failed", error: error.message });
  }
};

// Update job (admin only)
exports.updateJob = async (req, res) => {
  try {
    const job = await Job.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    res.status(200).json({ message: "Job updated", job });
  } catch (error) {
    res.status(500).json({ message: "Update failed", error: error.message });
  }
};

// Delete job (admin only)
exports.deleteJob = async (req, res) => {
  try {
    const job = await Job.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    res.status(200).json({ message: "Job deleted" });
  } catch (error) {
    res.status(500).json({ message: "Delete failed", error: error.message });
  }
};
`);

// Step 3: Jobs Routes
writeFile("src/routes/jobs.js", `const express   = require("express");
const router    = express.Router();
const jobsCtrl  = require("../controllers/jobsController");
const auth      = require("../middleware/auth");

// Public routes
router.get("/",     jobsCtrl.getJobs);
router.get("/:id",  jobsCtrl.getJobById);

// Protected routes (admin only)
router.post("/",        auth, jobsCtrl.createJob);
router.put("/:id",      auth, jobsCtrl.updateJob);
router.delete("/:id",   auth, jobsCtrl.deleteJob);

module.exports = router;
`);

// Step 4: Seed Script
writeFile("src/utils/seedJobs.js", `const mongoose = require("mongoose");
const Job      = require("../models/Job");
require("dotenv").config();

const jobs = [
  {
    title: "Data Entry Operator",
    dept: "Ministry of Railways",
    location: "Delhi",
    salary: "25,500-81,100",
    type: "Central Govt",
    pwdTypes: ["Visual", "Hearing", "Locomotor"],
    vacancies: 150,
    deadline: new Date("2025-03-15"),
    isNew: true,
    isUrgent: false,
    description: "Responsible for data entry, record maintenance and report generation. Proficiency in MS Office required.",
    qualification: "10+2",
    ageLimit: "18-27 years",
    experience: "Fresher",
    accomm: ["Screen reader support", "Adjustable workstation", "Flexible timing"],
    source: "seed",
  },
  {
    title: "Postal Assistant",
    dept: "India Post",
    location: "Mumbai",
    salary: "25,500-81,100",
    type: "Central Govt",
    pwdTypes: ["Locomotor", "Hearing"],
    vacancies: 89,
    deadline: new Date("2025-03-20"),
    isNew: true,
    isUrgent: true,
    description: "Handle postal operations, customer service and mail sorting.",
    qualification: "10+2",
    ageLimit: "18-27 years",
    experience: "Fresher",
    accomm: ["Wheelchair accessible workspace", "Sign language interpreter"],
    source: "seed",
  },
  {
    title: "Junior Clerk",
    dept: "State Bank of India",
    location: "Chennai",
    salary: "17,900-47,920",
    type: "PSU Bank",
    pwdTypes: ["Visual", "Hearing", "Locomotor", "Intellectual"],
    vacancies: 200,
    deadline: new Date("2025-04-01"),
    isNew: false,
    isUrgent: false,
    description: "Banking operations, customer handling and account maintenance.",
    qualification: "Bachelor Degree",
    ageLimit: "20-28 years",
    experience: "Fresher",
    accomm: ["Screen magnification", "Braille keyboard", "Buddy system"],
    source: "seed",
  },
  {
    title: "Lower Division Clerk",
    dept: "SSC",
    location: "Bangalore",
    salary: "19,900-63,200",
    type: "Central Govt",
    pwdTypes: ["Visual", "Hearing", "Locomotor"],
    vacancies: 1312,
    deadline: new Date("2025-02-28"),
    isNew: false,
    isUrgent: true,
    description: "General clerical duties: file management, typing, data entry and office coordination.",
    qualification: "10+2",
    ageLimit: "18-27 years",
    experience: "Fresher",
    accomm: ["Braille materials", "Extra exam time", "Scribe facility"],
    source: "seed",
  },
  {
    title: "Multi Tasking Staff",
    dept: "Ministry of Defence",
    location: "Pune",
    salary: "18,000-56,900",
    type: "Central Govt",
    pwdTypes: ["Locomotor", "Hearing", "Visual"],
    vacancies: 425,
    deadline: new Date("2025-03-10"),
    isNew: false,
    isUrgent: false,
    description: "Support staff: file sorting, general office assistance.",
    qualification: "Matriculation",
    ageLimit: "18-25 years",
    experience: "Fresher",
    accomm: ["Physical accessibility", "Flexible duty allocation"],
    source: "seed",
  },
  {
    title: "Ticket Collector",
    dept: "Indian Railways",
    location: "Kolkata",
    salary: "21,700-69,100",
    type: "Central Govt",
    pwdTypes: ["Hearing", "Locomotor"],
    vacancies: 67,
    deadline: new Date("2025-04-15"),
    isNew: true,
    isUrgent: false,
    description: "Checking tickets, assisting passengers and maintaining station operations.",
    qualification: "10+2",
    ageLimit: "18-30 years",
    experience: "Fresher",
    accomm: ["Seating accommodation", "Communication aids"],
    source: "seed",
  },
  {
    title: "Assistant Section Officer",
    dept: "UPSC",
    location: "Delhi",
    salary: "44,900-1,42,400",
    type: "Central Govt",
    pwdTypes: ["Visual", "Hearing", "Locomotor"],
    vacancies: 30,
    deadline: new Date("2025-05-01"),
    isNew: true,
    isUrgent: false,
    description: "Policy formulation assistance, correspondence and administrative coordination.",
    qualification: "Bachelor Degree",
    ageLimit: "21-30 years",
    experience: "Fresher",
    accomm: ["Ergonomic workstation", "Screen reader", "Flexible hours"],
    source: "seed",
  },
  {
    title: "Income Tax Inspector",
    dept: "Income Tax Dept.",
    location: "Hyderabad",
    salary: "44,900-1,42,400",
    type: "Central Govt",
    pwdTypes: ["Visual", "Hearing", "Locomotor"],
    vacancies: 45,
    deadline: new Date("2025-04-20"),
    isNew: true,
    isUrgent: false,
    description: "Tax assessment, investigation and compliance duties under IT Act.",
    qualification: "Bachelor Degree",
    ageLimit: "18-27 years",
    experience: "Fresher",
    accomm: ["Accessible workstation", "Screen magnification"],
    source: "seed",
  },
  {
    title: "Stenographer Grade C",
    dept: "SSC",
    location: "Delhi",
    salary: "25,500-81,100",
    type: "Central Govt",
    pwdTypes: ["Visual", "Locomotor"],
    vacancies: 390,
    deadline: new Date("2025-03-30"),
    isNew: false,
    isUrgent: false,
    description: "Stenography, dictation transcription and secretarial assistance.",
    qualification: "10+2",
    ageLimit: "18-27 years",
    experience: "Fresher",
    accomm: ["Braille support", "Scribe facility", "Extra time"],
    source: "seed",
  },
  {
    title: "Junior Engineer Civil",
    dept: "CPWD",
    location: "Delhi",
    salary: "35,400-1,12,400",
    type: "Central Govt",
    pwdTypes: ["Hearing", "Locomotor"],
    vacancies: 22,
    deadline: new Date("2025-05-15"),
    isNew: true,
    isUrgent: false,
    description: "Site supervision, material testing and maintenance of government buildings.",
    qualification: "Diploma in Civil Engineering",
    ageLimit: "18-32 years",
    experience: "0-2 Years",
    accomm: ["Accessible site transport", "Communication assistance"],
    source: "seed",
  },
  {
    title: "Accounts Officer",
    dept: "Controller General of Accounts",
    location: "Mumbai",
    salary: "47,600-1,51,100",
    type: "Central Govt",
    pwdTypes: ["Visual", "Hearing", "Locomotor"],
    vacancies: 15,
    deadline: new Date("2025-04-30"),
    isNew: true,
    isUrgent: false,
    description: "Financial accounting, budget preparation and audit coordination.",
    qualification: "CA or CMA or MBA Finance",
    ageLimit: "21-35 years",
    experience: "0-3 Years",
    accomm: ["Screen reader compatible systems", "Flexible timing"],
    source: "seed",
  },
  {
    title: "Constable GD",
    dept: "CRPF",
    location: "Jaipur",
    salary: "21,700-69,100",
    type: "Central Paramilitary",
    pwdTypes: ["Hearing"],
    vacancies: 120,
    deadline: new Date("2025-03-25"),
    isNew: false,
    isUrgent: true,
    description: "General duty constable: law and order, patrolling duties.",
    qualification: "10+2 and Physical Standards",
    ageLimit: "18-23 years",
    experience: "Fresher",
    accomm: ["Sign language interpreter during training"],
    source: "seed",
  },
];

async function seedDatabase() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("✅ Connected to MongoDB");

    await Job.deleteMany({ source: "seed" });
    console.log("🗑️  Cleared existing seed jobs");

    const inserted = await Job.insertMany(jobs);
    console.log("✅ Inserted " + inserted.length + " jobs into MongoDB");

    await mongoose.disconnect();
    console.log("✅ Database seeding complete!");
    process.exit(0);
  } catch (error) {
    console.error("❌ Seeding failed:", error.message);
    process.exit(1);
  }
}

seedDatabase();
`);

// Step 5: Update server.js to include jobs routes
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
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", require("./routes/auth"));
app.use("/api/jobs", require("./routes/jobs"));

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
log("✅ Sprint 3 files created successfully!",    "green");
log("══════════════════════════════════════════", "cyan");
log("\n📋 NEXT: Run the seed script to load jobs into MongoDB\n", "yellow");