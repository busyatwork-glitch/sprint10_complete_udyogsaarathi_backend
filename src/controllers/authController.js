const admin = require("../config/firebase");
const jwt   = require("jsonwebtoken");
const User  = require("../models/User");

exports.verifyOTP = async (req, res) => {
  try {
    const { idToken, phone, role } = req.body;
    const decoded = await admin.auth().verifyIdToken(idToken);
    if (!decoded.phone_number) {
      return res.status(400).json({ message: "Invalid token" });
    }
    let user = await User.findOne({ phone });
    if (!user) {
      user = await User.create({ phone, role: role || "jobseeker" });
    }
    const token = jwt.sign(
      { userId: user._id, phone: user.phone, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );
    res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id:                user._id,
        phone:             user.phone,
        role:              user.role,
        isProfileComplete: user.isProfileComplete,
      },
    });
  } catch (error) {
    console.error("OTP verification error:", error);
    res.status(500).json({ message: "Verification failed", error: error.message });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select("-__v");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.status(200).json({ user });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { name, dob, gender, state,
            disabilityType, disabilityPercentage, udidNumber } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user.userId,
      {
        name, dob, gender, state,
        disabilityType, disabilityPercentage, udidNumber,
        isProfileComplete: true,
      },
      { new: true, runValidators: true }
    ).select("-__v");
    res.status(200).json({ message: "Profile updated", user });
  } catch (error) {
    res.status(500).json({ message: "Update failed", error: error.message });
  }
};
