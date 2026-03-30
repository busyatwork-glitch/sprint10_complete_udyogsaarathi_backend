const mongoose = require("mongoose");

const progressSchema = new mongoose.Schema({
  userId:           { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  courseId:         { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true },
  completedLessons: [{ type: mongoose.Schema.Types.ObjectId }],
  percentComplete:  { type: Number, default: 0 },
  startedAt:        { type: Date, default: Date.now },
  completedAt:      { type: Date },
  lastAccessedAt:   { type: Date, default: Date.now },
  updatedAt:        { type: Date, default: Date.now }
});

progressSchema.pre("save", function () {
  this.updatedAt = new Date();
});

progressSchema.index({ userId: 1, courseId: 1 }, { unique: true });

module.exports = mongoose.model("Progress", progressSchema);
