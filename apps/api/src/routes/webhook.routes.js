const router = require("express").Router();
const webhookController = require("../controllers/webhook.controller");

// SuperProfile payment success webhook (no Firebase auth header)
router.post("/superprofile", webhookController.handleSuperProfile);

module.exports = router;
