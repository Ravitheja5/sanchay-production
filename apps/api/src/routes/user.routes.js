const router = require("express").Router();
const { requireAuth } = require("../middlewares/auth.middleware");
const userController = require("../controllers/user.controller");

router.use(requireAuth);

router.get("/me", userController.getProfile);
router.patch("/me", userController.updateProfile);
router.put("/bank-account", userController.upsertBankAccount);
router.delete("/me", userController.deleteAccount);

module.exports = router;
