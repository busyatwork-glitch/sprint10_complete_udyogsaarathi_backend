const mongoose = require("mongoose");

const lessonSchema = new mongoose.Schema({
  title:       { type: String, required: true },
  description: { type: String },
  duration:    { type: Number }, // minutes
  videoUrl:    { type: String },
  order:       { type: Number, required: true }
});

const courseSchema = new mongoose.Schema({
  title:       { type: String, required: true },
  description: { type: String },
  category: {
    type: String,
    enum: ["interview_prep", "resume_writing", "govt_exam", "computer_skills", "life_skills", "other"],
    required: true
  },
  targetDisabilities: [{ type: String }],
  lessons:     [lessonSchema],
  totalLessons:{ type: Number, default: 0 },
  thumbnail:   { type: String },
  isPublished: { type: Boolean, default: false },
  createdAt:   { type: Date, default: Date.now },
  updatedAt:   { type: Date, default: Date.now }
});

courseSchema.pre("save", function () {
  this.updatedAt  = new Date();
  this.totalLessons = this.lessons.length;
});

module.exports = mongoose.model("Course", courseSchema);
