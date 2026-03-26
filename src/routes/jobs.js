const express   = require("express");
const router    = express.Router();
const jobsCtrl  = require("../controllers/jobsController");
const auth      = require("../middleware/auth");

// Public routes
router.get("/",     jobsCtrl.getJobs);
router.get("/:id",  jobsCtrl.getJobById);

// Protected routes (admin only)
router.post("/",        auth, jobsCtrl.createJob);
router.put("/:id",      auth, jobsCtrl.updateJob);
router.delete("/:id",   auth, jobsCtrl.deleteJob);

module.exports = router;
