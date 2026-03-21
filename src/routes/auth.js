const express        = require("express");
const router         = express.Router();
const authCtrl       = require("../controllers/authController");
const authMiddleware = require("../middleware/auth");

router.post("/verify-otp",     authCtrl.verifyOTP);
router.get( "/me",             authMiddleware, authCtrl.getMe);
router.put( "/update-profile", authMiddleware, authCtrl.updateProfile);

module.exports = router;
