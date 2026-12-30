const router = require("express").Router();

router.use("/auth", require("./auth.routes"));
router.use("/users", require("./user.routes"));
router.use("/hundis", require("./hundi.routes"));
router.use("/transactions", require("./transaction.routes"));
router.use("/webhooks", require("./webhook.routes"));

module.exports = router;
