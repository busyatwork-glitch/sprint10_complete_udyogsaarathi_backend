const Job = require("../models/Job");
const { getJobRecommendations, simplifyJobDescription, checkOllamaHealth } = require("../services/aiService");

// GET /api/ai/recommendations
exports.getRecommendations = async (req, res) => {
  try {
    const { disabilityType, location, qualification } = req.query;

    // Get all published jobs
    const jobs = await Job.find().limit(20);
    if (jobs.length === 0) {
      return res.json({ success: true, jobs: [], message: "No jobs available" });
    }

    const userProfile = {
      disabilityType: disabilityType || req.user?.disabilityType || "Locomotor",
      location:       location       || "Any",
      qualification:  qualification  || "Any"
    };

    console.log("🤖 Getting AI recommendations for:", userProfile);

    // Get ranked job IDs from AI
    const rankedIds = await getJobRecommendations(userProfile, jobs);

    // Sort jobs by AI ranking
    const jobMap = {};
    jobs.forEach(j => { jobMap[j._id.toString()] = j; });

    const rankedJobs = [];
    rankedIds.forEach(id => {
      if (jobMap[id]) rankedJobs.push(jobMap[id]);
    });

    // Add any jobs not in ranked list at the end
    jobs.forEach(j => {
      if (!rankedIds.includes(j._id.toString())) rankedJobs.push(j);
    });

    res.json({
      success: true,
      count:   rankedJobs.length,
      profile: userProfile,
      jobs:    rankedJobs
    });
  } catch (err) {
    console.error("getRecommendations error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/ai/simplify/:jobId
exports.simplifyJob = async (req, res) => {
  try {
    const job = await Job.findById(req.params.jobId);
    if (!job) {
      return res.status(404).json({ success: false, message: "Job not found" });
    }

    const { disabilityType } = req.query;
    const simplified = await simplifyJobDescription(
      job.title,
      job.description,
      disabilityType || "Intellectual"
    );

    res.json({
      success: true,
      original:   job.description,
      simplified,
      jobTitle:   job.title
    });
  } catch (err) {
    console.error("simplifyJob error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/ai/health
exports.aiHealth = async (req, res) => {
  try {
    const health = await checkOllamaHealth();
    res.json({
      success: true,
      ollama:  health.running ? "online" : "offline",
      models:  health.models,
      model_in_use: "llama3:instruct"
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
