const Course   = require("../models/Course");
const Progress = require("../models/Progress");

// GET /api/coaching
exports.getAllCourses = async (req, res) => {
  try {
    const filter = { isPublished: true };
    if (req.query.category) filter.category = req.query.category;

    const courses = await Course.find(filter)
      .select("title description category totalLessons thumbnail targetDisabilities")
      .sort({ createdAt: -1 });

    res.json({ success: true, count: courses.length, courses });
  } catch (err) {
    console.error("getAllCourses error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/coaching/:id
exports.getCourseById = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ success: false, message: "Course not found" });
    }

    // Get user progress for this course if logged in
    let progress = null;
    if (req.user) {
      progress = await Progress.findOne({
        userId:   req.user.userId,
        courseId: req.params.id
      });
    }

    res.json({ success: true, course, progress });
  } catch (err) {
    console.error("getCourseById error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/coaching (admin only)
exports.createCourse = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Admin access required" });
    }

    const course = await Course.create(req.body);
    res.status(201).json({ success: true, course });
  } catch (err) {
    console.error("createCourse error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/coaching/:id/progress
exports.updateProgress = async (req, res) => {
  try {
    const { lessonId } = req.body;
    if (!lessonId) {
      return res.status(400).json({ success: false, message: "lessonId is required" });
    }

    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ success: false, message: "Course not found" });
    }

    let progress = await Progress.findOne({
      userId:   req.user.userId,
      courseId: req.params.id
    });

    if (!progress) {
      progress = new Progress({
        userId:   req.user.userId,
        courseId: req.params.id
      });
    }

    // Add lesson if not already completed
    const alreadyDone = progress.completedLessons
      .map(id => id.toString())
      .includes(lessonId.toString());

    if (!alreadyDone) {
      progress.completedLessons.push(lessonId);
    }

    // Calculate percent
    const total = course.totalLessons || 1;
    progress.percentComplete  = Math.round((progress.completedLessons.length / total) * 100);
    progress.lastAccessedAt   = new Date();

    if (progress.percentComplete >= 100) {
      progress.completedAt = new Date();
    }

    await progress.save();

    res.json({ success: true, progress });
  } catch (err) {
    console.error("updateProgress error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/coaching/my-progress
exports.getMyProgress = async (req, res) => {
  try {
    const progressList = await Progress.find({ userId: req.user.userId });

    const populated = await Promise.all(
      progressList.map(async p => {
        const obj = p.toObject();
        await p.populate({ path: "courseId", select: "title category totalLessons thumbnail" });
        obj.course = p.courseId;
        return obj;
      })
    );

    res.json({ success: true, count: progressList.length, progress: populated });
  } catch (err) {
    console.error("getMyProgress error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};
