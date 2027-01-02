const { z } = require("zod");
const prisma = require("../config/db");

const createHundiSchema = z.object({
  title: z.string().min(2).max(60),
  goalAmount: z.number().positive().optional(),
  lockMonths: z.number().int().min(1).max(72).default(6),
});

async function listHundis(req, res, next) {
  try {
    if (!req.user) {
      return res.status(404).json({ success: false, message: "User not synced yet" });
    }

    const hundis = await prisma.hundi.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { transactions: true } },
      },
    });

    res.status(200).json({ success: true, data: hundis });
  } catch (err) {
    next(err);
  }
}

async function createHundi(req, res, next) {
  try {
    if (!req.user) {
      return res.status(404).json({ success: false, message: "User not synced yet" });
    }
    // Buyers get Hundis only through payment. Only the host can create one free.
    const hostEmail = (process.env.HOST_EMAIL || "").toLowerCase();
    const { email, email_verified } = req.firebaseUser;
    if (!hostEmail || !email_verified || (email || "").toLowerCase() !== hostEmail) {
      return res.status(402).json({
        success: false,
        message: "Payment required to create a Hundi.",
      });
    }

    const existingCount = await prisma.hundi.count({
      where: { userId: req.user.id },
    });

    if (existingCount >= 6) {
      return res.status(400).json({
        success: false,
        message: "Maximum 6 Hundis limit reached.",
      });
    }

    const parsed = createHundiSchema.parse(req.body);
    const maturityDate = new Date();
    maturityDate.setMonth(maturityDate.getMonth() + parsed.lockMonths);

    const hundi = await prisma.hundi.create({
      data: {
        userId: req.user.id,
        title: parsed.title,
        goalAmount: parsed.goalAmount,
        lockMonths: parsed.lockMonths,
        maturityDate,
        status: "SEALED",
      },
    });

    res.status(201).json({ success: true, data: hundi });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, message: "Invalid Hundi data", errors: err.errors });
    }
    next(err);
  }
}

async function startBreakGlass(req, res, next) {
  try {
    if (!req.user) {
      return res.status(404).json({ success: false, message: "User not synced yet" });
    }

    const hundi = await prisma.hundi.findFirst({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (!hundi) {
      return res.status(404).json({ success: false, message: "Hundi not found" });
    }
    if (hundi.status !== "SEALED") {
      return res.status(400).json({ success: false, message: `Cannot start break-glass when status is ${hundi.status}` });
    }

    const updated = await prisma.hundi.update({
      where: { id: hundi.id },
      data: {
        status: "COOLING_OFF",
        breakGlassStartedAt: new Date(),
      },
    });

    res.status(200).json({
      success: true,
      message: "72-hour Break-Glass cooling-off period started.",
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

async function cancelBreakGlass(req, res, next) {
  try {
    if (!req.user) {
      return res.status(404).json({ success: false, message: "User not synced yet" });
    }

    const hundi = await prisma.hundi.findFirst({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (!hundi) {
      return res.status(404).json({ success: false, message: "Hundi not found" });
    }

    if (hundi.status !== "COOLING_OFF") {
      return res.status(400).json({ success: false, message: "This Hundi is not cooling off" });
    }

    const updated = await prisma.hundi.update({
      where: { id: hundi.id },
      data: {
        status: "SEALED",
        breakGlassStartedAt: null,
      },
    });

    res.status(200).json({
      success: true,
      message: "Break-Glass cancelled. Your Hundi is sealed again!",
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

async function renameHundi(req, res, next) {
  try {
    if (!req.user) {
      return res.status(404).json({ success: false, message: "User not synced yet" });
    }
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    if (title.length < 2 || title.length > 60) {
      return res.status(400).json({ success: false, message: "Name must be 2 to 60 characters" });
    }
    const hundi = await prisma.hundi.findFirst({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (!hundi) {
      return res.status(404).json({ success: false, message: "Hundi not found" });
    }
    const updated = await prisma.hundi.update({ where: { id: hundi.id }, data: { title } });
    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

module.exports = { renameHundi, listHundis, createHundi, startBreakGlass, cancelBreakGlass };
