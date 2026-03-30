const express = require("express");
const router  = express.Router();
const auth    = require("../middleware/auth");
const {
  getAllCourses,
  getCourseById,
  createCourse,
  updateProgress,
  getMyProgress
} = require("../controllers/coachingController");

router.get  ("/",              getAllCourses);
router.get  ("/my-progress",   auth, getMyProgress);
router.get  ("/:id",           getCourseById);
router.post ("/",              auth, createCourse);
router.post ("/:id/progress",  auth, updateProgress);

module.exports = router;
