// UdyogSaarthi - Sprint 2 Setup Script (Node.js version)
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

log("\n🚀 Starting Sprint 2 Setup...\n", "cyan");

// Step 1: Install packages
log("📦 Installing packages...", "yellow");
execSync("npm install firebase-admin jsonwebtoken bcryptjs", { stdio: "inherit" });

// Step 2: Firebase config
writeFile("src/config/firebase.js", `const admin = require("firebase-admin");
require("dotenv").config();

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId:   process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey:  process.env.FIREBASE_PRIVATE_KEY
        ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\\\n/g, "\\n")
        : undefined,
    }),
  });
}

module.exports = admin;
`);

// Step 3: Auth middleware
writeFile("src/middleware/auth.js", `const jwt = require("jsonwebtoken");

module.exports = (req, res, next) => {
  try {
    const token = req.headers.authorization
      ? req.headers.authorization.split(" ")[1]
      : null;
    if (!token) {
      return res.status(401).json({ message: "No token provided" });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid token" });
  }
};
`);

// Step 4: Auth controller
writeFile("src/controllers/authController.js", `const admin = require("../config/firebase");
const jwt   = require("jsonwebtoken");
const User  = require("../models/User");

exports.verifyOTP = async (req, res) => {
  try {
    const { idToken, phone, role } = req.body;
    const decoded = await admin.auth().verifyIdToken(idToken);
    if (!decoded.phone_number) {
      return res.status(400).json({ message: "Invalid token" });
    }
    let user = await User.findOne({ phone });
    if (!user) {
      user = await User.create({ phone, role: role || "jobseeker" });
    }
    const token = jwt.sign(
      { userId: user._id, phone: user.phone, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );
    res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id:                user._id,
        phone:             user.phone,
        role:              user.role,
        isProfileComplete: user.isProfileComplete,
      },
    });
  } catch (error) {
    console.error("OTP verification error:", error);
    res.status(500).json({ message: "Verification failed", error: error.message });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select("-__v");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.status(200).json({ user });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { name, dob, gender, state,
            disabilityType, disabilityPercentage, udidNumber } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user.userId,
      {
        name, dob, gender, state,
        disabilityType, disabilityPercentage, udidNumber,
        isProfileComplete: true,
      },
      { new: true, runValidators: true }
    ).select("-__v");
    res.status(200).json({ message: "Profile updated", user });
  } catch (error) {
    res.status(500).json({ message: "Update failed", error: error.message });
  }
};
`);

// Step 5: Auth routes
writeFile("src/routes/auth.js", `const express        = require("express");
const router         = express.Router();
const authCtrl       = require("../controllers/authController");
const authMiddleware = require("../middleware/auth");

router.post("/verify-otp",     authCtrl.verifyOTP);
router.get( "/me",             authMiddleware, authCtrl.getMe);
router.put( "/update-profile", authMiddleware, authCtrl.updateProfile);

module.exports = router;
`);

// Step 6: Update server.js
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
log("✅ Sprint 2 files created successfully!",    "green");
log("══════════════════════════════════════════", "cyan");
log("\n📋 NEXT: Set up Firebase (I will guide you)\n", "yellow");