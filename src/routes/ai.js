const express = require("express");
const router  = express.Router();
const auth    = require("../middleware/auth");
const {
  getRecommendations,
  simplifyJob,
  aiHealth
} = require("../controllers/aiController");

router.get("/recommendations", auth, getRecommendations);
router.get("/simplify/:jobId",  auth, simplifyJob);
router.get("/health",                 aiHealth);

module.exports = router;
