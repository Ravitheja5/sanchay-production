const router = require("express").Router();
const { requireAuth } = require("../middlewares/auth.middleware");
const hundiController = require("../controllers/hundi.controller");

router.use(requireAuth);

router.get("/", hundiController.listHundis);
router.post("/", hundiController.createHundi);
router.patch("/:id", hundiController.renameHundi);
router.post("/:id/break-glass", hundiController.startBreakGlass);
router.post("/:id/cancel-break-glass", hundiController.cancelBreakGlass);

module.exports = router;
