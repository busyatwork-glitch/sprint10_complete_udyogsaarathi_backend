const Application = require("../models/Application");
const Job         = require("../models/Job");
const mongoose    = require("mongoose");

exports.applyForJob = async (req, res) => {
  try {
    const { jobId, documents, notes } = req.body;
    const userId = req.user.userId;

    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    const existing = await Application.findOne({ userId, jobId });
    if (existing) {
      return res.status(400).json({ message: "You have already applied for this job" });
    }

    const application = await Application.create({
      userId,
      jobId,
      documents: documents || {},
      notes: notes || "",
      timeline: [{ status: "applied", note: "Application submitted" }],
    });

    await application.populate({ path: "jobId", select: "title dept location" });

    res.status(201).json({
      message: "Application submitted successfully",
      application,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: "Already applied for this job" });
    }
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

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

exports.getApplicationById = async (req, res) => {
  try {
    const application = await Application.findById(req.params.id)
      .populate("jobId", "title dept location salary deadline accomm")
      .populate("userId", "name phone");

    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }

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
      note: note || "Status updated to " + status,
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
      status: "withdrawn",
      changedAt: new Date(),
      note: "Application withdrawn by user",
    });

    await application.save();

    res.status(200).json({ message: "Application withdrawn successfully" });
  } catch (error) {
    res.status(500).json({ message: "Withdrawal failed", error: error.message });
  }
};

exports.getStatsForUser = async (req, res) => {
  try {
    const userId = req.params.userId || req.user.userId;
    const objectId = new mongoose.Types.ObjectId(userId);

    const stats = await Application.aggregate([
      { $match: { userId: objectId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    const summary = {
      applied: 0,
      shortlisted: 0,
      selected: 0,
      rejected: 0,
      withdrawn: 0,
    };

    stats.forEach((s) => {
      summary[s._id] = s.count;
    });

    summary.total = Object.values(summary).reduce((a, b) => a + b, 0);

    res.status(200).json({ stats: summary });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};