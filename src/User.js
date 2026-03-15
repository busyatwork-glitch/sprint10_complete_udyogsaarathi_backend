const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  phone: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  role: {
    type: String,
    enum: ['jobseeker', 'parent', 'admin'],
    default: 'jobseeker'
  },
  name: {
    type: String,
    trim: true
  },
  dob: Date,
  gender: {
    type: String,
    enum: ['male', 'female', 'other']
  },
  state: String,
  disabilityType: [String],
  disabilityPercentage: Number,
  udidNumber: String,
  linkedChildren: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  isProfileComplete: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('User', userSchema);