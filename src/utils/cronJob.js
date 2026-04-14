const cron     = require("node-cron");
const mongoose = require("mongoose");
const { runScraper } = require("./seedHelper");
require("dotenv").config();

async function startCron() {
  // Connect to MongoDB
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("✅ MongoDB connected for cron job");

  // Run immediately on start
  console.log("🔄 Running initial scrape...");
  await runScraper();

  // Then run every 6 hours: 0 */6 * * *
  cron.schedule("0 */6 * * *", async () => {
    console.log(`\n⏰ Cron triggered at ${new Date().toISOString()}`);
    await runScraper();
  });

  console.log("✅ Cron job scheduled — runs every 6 hours");
  console.log("   Next run times: 00:00, 06:00, 12:00, 18:00");
}

startCron().catch(console.error);
