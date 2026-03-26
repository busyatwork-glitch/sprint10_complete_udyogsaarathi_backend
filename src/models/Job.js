const mongoose = require("mongoose");

const jobSchema = new mongoose.Schema({
  title:         { type: String, required: true },
  dept:          { type: String, required: true },
  location:      { type: String, required: true },
  salary:        { type: String },
  type:          { type: String },
  pwdTypes:      [String],
  vacancies:     { type: Number, default: 0 },
  deadline:      { type: Date },
  isNew:         { type: Boolean, default: false },
  isUrgent:      { type: Boolean, default: false },
  description:   { type: String },
  qualification: { type: String },
  ageLimit:      { type: String },
  experience:    { type: String },
  accomm:        [String],
  source:        { type: String, default: "manual" },
  isActive:      { type: Boolean, default: true },
  createdAt:     { type: Date, default: Date.now },
});

module.exports = mongoose.model("Job", jobSchema);
