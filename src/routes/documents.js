const express = require("express");
const router  = express.Router();
const auth    = require("../middleware/auth");
const upload  = require("../config/multer");
const {
  uploadDocument,
  getMyDocuments,
  getDocumentById,
  verifyDocument,
  deleteDocument,
  getDocumentStats
} = require("../controllers/documentsController");

router.post  ("/upload",     auth, upload.single("file"), uploadDocument);
router.get   ("/stats",      auth, getDocumentStats);
router.get   ("/me",         auth, getMyDocuments);
router.get   ("/:id",        auth, getDocumentById);
router.put   ("/:id/verify", auth, verifyDocument);
router.delete("/:id",        auth, deleteDocument);

module.exports = router;
