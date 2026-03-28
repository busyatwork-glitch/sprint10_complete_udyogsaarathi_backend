const express  = require("express");
const router   = express.Router();
const ctrl     = require("../controllers/applicationsController");
const auth     = require("../middleware/auth");

// All routes require authentication
router.use(auth);

router.post("/",                    ctrl.applyForJob);
router.get( "/me",                  ctrl.getMyApplications);
router.get( "/stats/:userId",       ctrl.getStatsForUser);
router.get( "/:id",                 ctrl.getApplicationById);
router.put( "/:id/status",          ctrl.updateStatus);
router.put( "/:id/withdraw",        ctrl.withdrawApplication);

module.exports = router;
