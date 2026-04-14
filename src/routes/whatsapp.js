const express = require("express");
const router  = express.Router();
const auth    = require("../middleware/auth");
const { handleIncoming, sendJobAlert } = require("../controllers/whatsappController");

// Twilio calls this when user sends a WhatsApp message
router.post("/webhook", handleIncoming);

// Admin sends job alert to a phone number
router.post("/send-alert", auth, sendJobAlert);

module.exports = router;
