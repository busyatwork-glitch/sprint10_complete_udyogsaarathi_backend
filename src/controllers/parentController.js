const ParentLink  = require("../models/ParentLink");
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
