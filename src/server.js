const express  = require("express");
const mongoose = require("mongoose");
const cors     = require("cors");
const helmet   = require("helmet");
require("dotenv").config();

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/health", (req, res) => {
  res.json({
    status:    "ok",
    app:       "UdyogSaarthi API",
    version:   "0.4.0",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth",         require("./routes/auth"));
app.use("/api/jobs",         require("./routes/jobs"));
app.use("/api/applications", require("./routes/applications"));
app.use("/api/documents",    require("./routes/documents"));
app.use("/api/coaching",     require("./routes/coaching"));
app.use("/api/parent",       require("./routes/parent"));
app.use("/api/scraper",      require("./routes/scraper"));
app.use("/api/ai",           require("./routes/ai"));
app.use("/api/whatsapp",     require("./routes/whatsapp"));

mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("✅ MongoDB connected successfully");
    app.listen(process.env.PORT || 4000, () => {
      console.log("✅ UdyogSaarthi API running on port " + (process.env.PORT || 4000));
    });
  })
  .catch((err) => {
    console.error("❌ MongoDB connection failed:", err.message);
    process.exit(1);
  });
