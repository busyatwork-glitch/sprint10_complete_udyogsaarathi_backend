const mongoose = require("mongoose");

const parentLinkSchema = new mongoose.Schema({
  parentId:  { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  childId:   { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  relation:  { type: String, enum: ["parent", "guardian", "sibling", "caregiver"], default: "parent" },
  isActive:  { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

parentLinkSchema.index({ parentId: 1, childId: 1 }, { unique: true });

module.exports = mongoose.model("ParentLink", parentLinkSchema);
