const fs = require("fs");
const path = require("path");

const BASE = path.join("C:\\Users\\Nithin Sai C H\\Desktop\\udyogsaarthi-backend", "src");

// ── 1. WhatsApp Bot Controller ─────────────────────────────────────────────
const whatsappController = `const twilio = require("twilio");
const Job    = require("../models/Job");

const client = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// Format a job into a WhatsApp message
function formatJob(job, index) {
  return \`*\${index}. \${job.title}*
🏛️ \${job.dept}
📍 \${job.location}
👥 \${job.vacancies} vacancies
♿ \${(job.pwdTypes || []).join(", ")}
⏰ Deadline: \${job.deadline ? new Date(job.deadline).toLocaleDateString("en-IN") : "Open"}
\`;
}

// Send WhatsApp message helper
async function sendWhatsApp(to, message) {
  await client.messages.create({
    from: process.env.TWILIO_WHATSAPP_NUMBER,
    to:   \`whatsapp:\${to}\`,
    body: message
  });
}

// POST /api/whatsapp/webhook
// This is called by Twilio every time a user sends a message
exports.handleIncoming = async (req, res) => {
  try {
    const body   = (req.body.Body || "").trim().toLowerCase();
    const from   = (req.body.From || "").replace("whatsapp:", "");

    console.log(\`📱 WhatsApp message from \${from}: "\${body}"\`);

    let reply = "";

    // ── GREETING ──────────────────────────────────────────────────────────
    if (["hi", "hello", "hey", "start", "menu"].includes(body)) {
      reply = \`🙏 *Welcome to UdyogSaarthi!*
उद्योग सारथी — Employment Guide for PwDs

I can help you find government jobs reserved for Persons with Disabilities under RPwD Act 2016.

*Send any of these:*
📋 *jobs* — Latest PwD job openings
🏙️ *delhi* / *mumbai* / *bangalore* — Jobs by city
♿ *visual* / *hearing* / *locomotor* — Jobs by disability
ℹ️ *help* — How to use this bot

_Powered by UdyogSaarthi 🇮🇳_\`;
    }

    // ── ALL JOBS ───────────────────────────────────────────────────────────
    else if (["jobs", "job", "all jobs", "latest"].includes(body)) {
      const jobs = await Job.find().sort({ createdAt: -1 }).limit(5);
      if (jobs.length === 0) {
        reply = "No jobs available right now. Please check back later.";
      } else {
        reply = \`📋 *Latest \${jobs.length} PwD Government Jobs:*\n\n\`;
        jobs.forEach((j, i) => { reply += formatJob(j, i + 1) + "\\n"; });
        reply += "_Reply with city or disability type to filter jobs_";
      }
    }

    // ── JOBS BY CITY ───────────────────────────────────────────────────────
    else if (["delhi", "mumbai", "bangalore", "chennai", "hyderabad", "kolkata", "pune", "jaipur"].includes(body)) {
      const city = body.charAt(0).toUpperCase() + body.slice(1);
      const jobs = await Job.find({ location: new RegExp(city, "i") }).limit(5);
      if (jobs.length === 0) {
        reply = \`No jobs found in \${city} right now. Try another city or send *jobs* for all listings.\`;
      } else {
        reply = \`📍 *PwD Jobs in \${city}:*\n\n\`;
        jobs.forEach((j, i) => { reply += formatJob(j, i + 1) + "\\n"; });
      }
    }

    // ── JOBS BY DISABILITY ─────────────────────────────────────────────────
    else if (["visual", "blind", "vision"].includes(body)) {
      const jobs = await Job.find({ pwdTypes: "Visual" }).limit(5);
      reply = \`👁️ *Jobs for Visually Impaired:*\n\n\`;
      jobs.forEach((j, i) => { reply += formatJob(j, i + 1) + "\\n"; });
    }
    else if (["hearing", "deaf"].includes(body)) {
      const jobs = await Job.find({ pwdTypes: "Hearing" }).limit(5);
      reply = \`👂 *Jobs for Hearing Impaired:*\n\n\`;
      jobs.forEach((j, i) => { reply += formatJob(j, i + 1) + "\\n"; });
    }
    else if (["locomotor", "physical", "ortho"].includes(body)) {
      const jobs = await Job.find({ pwdTypes: "Locomotor" }).limit(5);
      reply = \`🦽 *Jobs for Locomotor Disability:*\n\n\`;
      jobs.forEach((j, i) => { reply += formatJob(j, i + 1) + "\\n"; });
    }
    else if (["intellectual", "idd", "autism"].includes(body)) {
      const jobs = await Job.find({ pwdTypes: "Intellectual" }).limit(5);
      reply = \`🧠 *Jobs for Intellectual Disability:*\n\n\`;
      jobs.forEach((j, i) => { reply += formatJob(j, i + 1) + "\\n"; });
    }

    // ── HELP ───────────────────────────────────────────────────────────────
    else if (["help", "?", "how"].includes(body)) {
      reply = \`ℹ️ *How to use UdyogSaarthi Bot:*

Send these keywords:
- *jobs* → All latest PwD jobs
- *delhi* → Jobs in Delhi
- *mumbai* → Jobs in Mumbai
- *visual* → Jobs for visually impaired
- *hearing* → Jobs for hearing impaired
- *locomotor* → Jobs for physical disability
- *intellectual* → Jobs for intellectual disability

*Your Rights:*
✅ 4% reservation in all govt jobs
✅ 10 year age relaxation
✅ Fee exemption in most exams
✅ Scribe facility in written exams

_UdyogSaarthi — RPwD Act 2016 🇮🇳_\`;
    }

    // ── DEFAULT ────────────────────────────────────────────────────────────
    else {
      reply = \`I did not understand that. 

Send *menu* to see what I can do for you.
Send *jobs* to see latest PwD job openings.\`;
    }

    // Send reply via Twilio
    await sendWhatsApp(from, reply);

    // Twilio expects a 200 response
    res.status(200).send("<Response></Response>");

  } catch (err) {
    console.error("WhatsApp webhook error:", err.message);
    res.status(500).send("<Response></Response>");
  }
};

// POST /api/whatsapp/send-alert (admin — send job alert to a number)
exports.sendJobAlert = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Admin access required" });
    }

    const { phone } = req.body;
    if (!phone) {
      return res.status(400).json({ success: false, message: "phone is required" });
    }

    const jobs = await Job.find({ isNew: true }).limit(3);
    let message = \`🆕 *New PwD Job Alerts from UdyogSaarthi!*\n\n\`;
    jobs.forEach((j, i) => { message += formatJob(j, i + 1) + "\\n"; });
    message += \`_Reply *jobs* for more listings_\`;

    await sendWhatsApp(phone, message);

    res.json({ success: true, message: \`Alert sent to \${phone}\` });
  } catch (err) {
    console.error("sendJobAlert error:", err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};
`;

// ── 2. WhatsApp Routes ─────────────────────────────────────────────────────
const whatsappRoutes = `const express = require("express");
const router  = express.Router();
const auth    = require("../middleware/auth");
const { handleIncoming, sendJobAlert } = require("../controllers/whatsappController");

// Twilio calls this when user sends a WhatsApp message
router.post("/webhook", handleIncoming);

// Admin sends job alert to a phone number
router.post("/send-alert", auth, sendJobAlert);

module.exports = router;
`;

// ── Write files ────────────────────────────────────────────────────────────
function write(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
  console.log("✅ Created:", filePath);
}

write(path.join(BASE, "controllers", "whatsappController.js"), whatsappController);
write(path.join(BASE, "routes",      "whatsapp.js"),           whatsappRoutes);

// ── Patch server.js ────────────────────────────────────────────────────────
const serverPath = path.join(BASE, "server.js");
let server = fs.readFileSync(serverPath, "utf8");

if (server.includes("/api/whatsapp")) {
  console.log("ℹ️  server.js already has whatsapp route — skipping");
} else {
  server = server.replace(
    `app.use("/api/ai",           require("./routes/ai"));`,
    `app.use("/api/ai",           require("./routes/ai"));\napp.use("/api/whatsapp",     require("./routes/whatsapp"));`
  );
  fs.writeFileSync(serverPath, server, "utf8");
  console.log("✅ Patched: server.js — whatsapp route added");
}

console.log("\n🎉 Sprint 10 Part B setup complete!");
console.log("──────────────────────────────────────");
console.log("Files created:");
console.log("  src/controllers/whatsappController.js");
console.log("  src/routes/whatsapp.js");
console.log("  src/server.js (patched)");
console.log("\nNext: Set up Twilio webhook URL");