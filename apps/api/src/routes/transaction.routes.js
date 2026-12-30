const router = require("express").Router();
const { requireAuth } = require("../middlewares/auth.middleware");
const txController = require("../controllers/transaction.controller");

router.use(requireAuth);

router.get("/", txController.listTransactions);
router.post("/deposit", txController.createDeposit);

module.exports = router;
