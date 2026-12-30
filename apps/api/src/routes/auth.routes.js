const router = require("express").Router();
const { requireAuth } = require("../middlewares/auth.middleware");
const authController = require("../controllers/auth.controller");

// Sync Firebase user into PostgreSQL after login
router.post("/sync", requireAuth, authController.syncUser);

module.exports = router;
