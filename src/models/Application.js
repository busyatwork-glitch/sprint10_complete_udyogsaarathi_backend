const mongoose = require("mongoose");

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
applicationSchema.pre("save", function () {
  this.updatedAt = new Date();
});

module.exports = mongoose.model("Application", applicationSchema);
