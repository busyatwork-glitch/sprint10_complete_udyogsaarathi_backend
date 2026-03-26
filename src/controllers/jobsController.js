const Job = require("../models/Job");

// Get all jobs with filters
exports.getJobs = async (req, res) => {
  try {
    const {
      search,
      pwdType,
      location,
      type,
      page  = 1,
      limit = 10,
    } = req.query;

    const filter = { isActive: true };

    if (search) {
      filter.$or = [
        { title:    { $regex: search, $options: "i" } },
        { dept:     { $regex: search, $options: "i" } },
        { location: { $regex: search, $options: "i" } },
      ];
    }

    if (pwdType)   filter.pwdTypes  = { $in: [pwdType] };
    if (location)  filter.location  = { $regex: location, $options: "i" };
    if (type)      filter.type      = { $regex: type,     $options: "i" };

    const skip  = (parseInt(page) - 1) * parseInt(limit);
    const total = await Job.countDocuments(filter);
    const jobs  = await Job.find(filter)
      .sort({ isUrgent: -1, isNew: -1, createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    res.status(200).json({
      jobs,
      pagination: {
        total,
        page:       parseInt(page),
        pages:      Math.ceil(total / parseInt(limit)),
        limit:      parseInt(limit),
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get single job by ID
exports.getJobById = async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    res.status(200).json({ job });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Create new job (admin only)
exports.createJob = async (req, res) => {
  try {
    const job = await Job.create(req.body);
    res.status(201).json({ message: "Job created", job });
  } catch (error) {
    res.status(500).json({ message: "Creation failed", error: error.message });
  }
};

// Update job (admin only)
exports.updateJob = async (req, res) => {
  try {
    const job = await Job.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    res.status(200).json({ message: "Job updated", job });
  } catch (error) {
    res.status(500).json({ message: "Update failed", error: error.message });
  }
};

// Delete job (admin only)
exports.deleteJob = async (req, res) => {
  try {
    const job = await Job.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    res.status(200).json({ message: "Job deleted" });
  } catch (error) {
    res.status(500).json({ message: "Delete failed", error: error.message });
  }
};
