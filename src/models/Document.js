const mongoose = require("mongoose");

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
