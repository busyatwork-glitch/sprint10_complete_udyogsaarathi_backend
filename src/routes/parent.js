const express = require("express");
const router  = express.Router();
const auth    = require("../middleware/auth");
const {
  linkChild,
  getChildren,
  getChildActivity
} = require("../controllers/parentController");

router.post ("/link",                  auth, linkChild);
router.get  ("/children",              auth, getChildren);
router.get  ("/children/:id/activity", auth, getChildActivity);

module.exports = router;
