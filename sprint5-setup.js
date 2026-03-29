const fs = require("fs");
const path = require("path");

const BASE = path.join("C:\\Users\\Nithin Sai C H\\Desktop\\udyogsaarthi-backend", "src");

// ── 1. Document Model ──────────────────────────────────────────────────────
const documentModel = `const mongoose = require("mongoose");

const documentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },
  type: {
    type: String,
    enum: [
      "disability_certificate",
      "identity_proof",
      "address_proof",
      "education_certificate",
      "employment_certificate",
      "photograph",
      "other"
    ],
    required: true
  },
  fileName:   { type: String, required: true },
  fileSize:   { type: Number },
  mimeType:   { type: String },
  url:        { type: String, required: true },
  storageRef: { type: String },
  status: {
    type: String,
    enum: ["pending", "verified", "rejected", "expired"],
    default: "pending"
  },
  rejectionReason: { type: String },
  verifiedBy:  { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  verifiedAt:  { type: Date },
  expiryDate:  { type: Date },
  uploadedAt:  { type: Date, default: Date.now },
  updatedAt:   { type: Date, default: Date.now }
});

documentSchema.pre("save", function () {
  this.updatedAt = new Date();
});

documentSchema.index({ userId: 1, type: 1 });

module.exports = mongoose.model("Document", documentSchema);
`;

// ── 2. Documents Controller ────────────────────────────────────────────────
const documentsController = `const Document = require("../models/Document");

// POST /api/documents/upload
// For now: accepts a URL (we will add real file upload in Part B)
exports.uploadDocument = async (req, res) => {
  try {
    const { type, url, fileName, fileSize, mimeType, expiryDate } = req.body;

    if (!type || !url || !fileName) {
      return res.status(400).json({
        success: false,
        message: "type, url and fileName are required"
      });
    }

    const doc = await Document.create({
      userId:    req.user._id,
      type,
      url,
      fileName,
      fileSize:  fileSize  || 0,
      mimeType:  mimeType  || "application/octet-stream",
      expiryDate: expiryDate ? new Date(expiryDate) : undefined
    });

    res.status(201).json({ success: true, document: doc });
  } catch (err) {
    console.error("uploadDocument error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/documents/me
exports.getMyDocuments = async (req, res) => {
  try {
    const docs = await Document.find({ userId: req.user._id })
      .sort({ uploadedAt: -1 });

    // Check for expiring documents (within 30 days)
    const now = new Date();
    const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const docsWithAlerts = docs.map(d => {
      const obj = d.toObject();
      obj.expiryAlert = false;
      if (d.expiryDate && d.expiryDate <= thirtyDaysLater && d.status !== "expired") {
        obj.expiryAlert = true;
      }
      return obj;
    });

    res.json({ success: true, count: docs.length, documents: docsWithAlerts });
  } catch (err) {
    console.error("getMyDocuments error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/documents/:id
exports.getDocumentById = async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id);

    if (!doc) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }

    // Only owner or admin can view
    if (doc.userId.toString() !== req.user._id.toString() && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    res.json({ success: true, document: doc });
  } catch (err) {
    console.error("getDocumentById error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/documents/:id/verify  (admin only)
exports.verifyDocument = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Admin access required" });
    }

    const { status, rejectionReason } = req.body;

    if (!["verified", "rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "status must be 'verified' or 'rejected'"
      });
    }

    const doc = await Document.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }

    doc.status          = status;
    doc.verifiedBy      = req.user._id;
    doc.verifiedAt      = new Date();
    doc.rejectionReason = status === "rejected" ? rejectionReason : undefined;

    await doc.save();

    res.json({ success: true, document: doc });
  } catch (err) {
    console.error("verifyDocument error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/documents/:id
exports.deleteDocument = async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id);

    if (!doc) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }

    if (doc.userId.toString() !== req.user._id.toString() && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    await Document.findByIdAndDelete(req.params.id);

    res.json({ success: true, message: "Document deleted successfully" });
  } catch (err) {
    console.error("deleteDocument error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/documents/stats (summary for current user)
exports.getDocumentStats = async (req, res) => {
  try {
    const docs = await Document.find({ userId: req.user._id });

    const stats = {
      total:    docs.length,
      verified: docs.filter(d => d.status === "verified").length,
      pending:  docs.filter(d => d.status === "pending").length,
      rejected: docs.filter(d => d.status === "rejected").length,
      expired:  docs.filter(d => d.status === "expired").length,
      expiringSoon: docs.filter(d => {
        if (!d.expiryDate) return false;
        const diff = d.expiryDate - new Date();
        return diff > 0 && diff <= 30 * 24 * 60 * 60 * 1000;
      }).length
    };

    res.json({ success: true, stats });
  } catch (err) {
    console.error("getDocumentStats error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};
`;

// ── 3. Documents Routes ────────────────────────────────────────────────────
const documentsRoutes = `const express = require("express");
const router  = express.Router();
const auth    = require("../middleware/auth");
const {
  uploadDocument,
  getMyDocuments,
  getDocumentById,
  verifyDocument,
  deleteDocument,
  getDocumentStats
} = require("../controllers/documentsController");

router.post  ("/upload",        auth, uploadDocument);
router.get   ("/stats",         auth, getDocumentStats);
router.get   ("/me",            auth, getMyDocuments);
router.get   ("/:id",           auth, getDocumentById);
router.put   ("/:id/verify",    auth, verifyDocument);
router.delete("/:id",           auth, deleteDocument);

module.exports = router;
`;

// ── Write all files ────────────────────────────────────────────────────────
function write(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
  console.log("✅ Created:", filePath);
}

write(path.join(BASE, "models",      "Document.js"),             documentModel);
write(path.join(BASE, "controllers", "documentsController.js"),  documentsController);
write(path.join(BASE, "routes",      "documents.js"),            documentsRoutes);

// ── 4. Patch server.js to add documents route ──────────────────────────────
const serverPath = path.join(BASE, "server.js");
let server = fs.readFileSync(serverPath, "utf8");

if (server.includes("/api/documents")) {
  console.log("ℹ️  server.js already has documents route — skipping patch");
} else {
  // Add require line after applications require
  server = server.replace(
    `const applicationRoutes = require("./routes/applications");`,
    `const applicationRoutes = require("./routes/applications");\nconst documentRoutes    = require("./routes/documents");`
  );
  // Add use line after applications use
  server = server.replace(
    `app.use("/api/applications", applicationRoutes);`,
    `app.use("/api/applications", applicationRoutes);\napp.use("/api/documents",    documentRoutes);`
  );
  fs.writeFileSync(serverPath, server, "utf8");
  console.log("✅ Patched: server.js — documents route added");
}

console.log("\n🎉 Sprint 5 Part A setup complete!");
console.log("──────────────────────────────────");
console.log("Files created:");
console.log("  src/models/Document.js");
console.log("  src/controllers/documentsController.js");
console.log("  src/routes/documents.js");
console.log("  src/server.js (patched)");
console.log("\nNext: Check Window 1 — server should restart automatically.");