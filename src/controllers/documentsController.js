const Document = require("../models/Document");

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
      userId:    req.user.userId,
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
    const docs = await Document.find({ userId: req.user.userId })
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
    if (doc.userId.toString() !== req.user.userId.toString() && req.user.role !== "admin") {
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
