const fs = require("fs");
const path = require("path");

const BASE = path.join("C:\\Users\\Nithin Sai C H\\Desktop\\udyogsaarthi-backend", "src");

// ── 1. Cloudinary Config ───────────────────────────────────────────────────
const cloudinaryConfig = `const cloudinary = require("cloudinary").v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

module.exports = cloudinary;
`;

// ── 2. Multer (file receiver) ──────────────────────────────────────────────
const multerConfig = `const multer = require("multer");

// Store file in memory temporarily before sending to Cloudinary
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowed = [
    "image/jpeg",
    "image/png",
    "image/jpg",
    "application/pdf"
  ];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only JPEG, PNG and PDF files are allowed"), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB max
});

module.exports = upload;
`;

// ── 3. Updated Documents Controller ───────────────────────────────────────
const documentsController = `const Document  = require("../models/Document");
const cloudinary = require("../config/cloudinary");

// Helper — upload buffer to Cloudinary
async function uploadToCloudinary(buffer, mimetype, folder) {
  return new Promise((resolve, reject) => {
    const resourceType = mimetype === "application/pdf" ? "raw" : "image";
    const uploadStream = cloudinary.uploader.upload_stream(
      { folder, resource_type: resourceType },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    );
    uploadStream.end(buffer);
  });
}

// POST /api/documents/upload
exports.uploadDocument = async (req, res) => {
  try {
    const { type, expiryDate } = req.body;

    if (!type) {
      return res.status(400).json({ success: false, message: "type is required" });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, message: "No file uploaded" });
    }

    // Upload to Cloudinary
    const result = await uploadToCloudinary(
      req.file.buffer,
      req.file.mimetype,
      "udyogsaarthi/documents"
    );

    const doc = await Document.create({
      userId:     req.user.userId,
      type,
      url:        result.secure_url,
      storageRef: result.public_id,
      fileName:   req.file.originalname,
      fileSize:   req.file.size,
      mimeType:   req.file.mimetype,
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
    const docs = await Document.find({ userId: req.user.userId })
      .sort({ uploadedAt: -1 });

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

    if (doc.userId.toString() !== req.user.userId.toString() && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    res.json({ success: true, document: doc });
  } catch (err) {
    console.error("getDocumentById error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/documents/:id/verify (admin only)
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
    doc.verifiedBy      = req.user.userId;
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

    if (doc.userId.toString() !== req.user.userId.toString() && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    // Delete from Cloudinary too
    if (doc.storageRef) {
      const resourceType = doc.mimeType === "application/pdf" ? "raw" : "image";
      await cloudinary.uploader.destroy(doc.storageRef, { resource_type: resourceType });
    }

    await Document.findByIdAndDelete(req.params.id);

    res.json({ success: true, message: "Document deleted successfully" });
  } catch (err) {
    console.error("deleteDocument error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/documents/stats
exports.getDocumentStats = async (req, res) => {
  try {
    const docs = await Document.find({ userId: req.user.userId });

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

// ── 4. Updated Routes (with multer) ───────────────────────────────────────
const documentsRoutes = `const express = require("express");
const router  = express.Router();
const auth    = require("../middleware/auth");
const upload  = require("../config/multer");
const {
  uploadDocument,
  getMyDocuments,
  getDocumentById,
  verifyDocument,
  deleteDocument,
  getDocumentStats
} = require("../controllers/documentsController");

router.post  ("/upload",     auth, upload.single("file"), uploadDocument);
router.get   ("/stats",      auth, getDocumentStats);
router.get   ("/me",         auth, getMyDocuments);
router.get   ("/:id",        auth, getDocumentById);
router.put   ("/:id/verify", auth, verifyDocument);
router.delete("/:id",        auth, deleteDocument);

module.exports = router;
`;

// ── Write files ────────────────────────────────────────────────────────────
function write(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
  console.log("✅ Created:", filePath);
}

write(path.join(BASE, "config",      "cloudinary.js"),          cloudinaryConfig);
write(path.join(BASE, "config",      "multer.js"),              multerConfig);
write(path.join(BASE, "controllers", "documentsController.js"), documentsController);
write(path.join(BASE, "routes",      "documents.js"),           documentsRoutes);

console.log("\n🎉 Sprint 5 Part B setup complete!");
console.log("────────────────────────────────────");
console.log("Files created:");
console.log("  src/config/cloudinary.js");
console.log("  src/config/multer.js");
console.log("  src/controllers/documentsController.js (updated)");
console.log("  src/routes/documents.js (updated)");
console.log("\nNext: Check Window 1 — server should restart automatically.");