const { z } = require("zod");
const prisma = require("../config/db");

const updateProfileSchema = z.object({
  name: z.string().min(2).max(60).optional(),
  avatarUrl: z.string().url().nullable().optional(),
  biometricEnabled: z.boolean().optional(),
});

const bankSchema = z.object({
  accountHolder: z.string().min(2).max(100),
  accountNumber: z.string().min(8).max(20),
  ifscCode: z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/i, "Invalid IFSC code"),
  bankName: z.string().min(2).max(100),
});

async function getProfile(req, res, next) {
  try {
    if (!req.user) {
      return res.status(404).json({ success: false, message: "User not synced yet" });
    }
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { bankAccount: true },
    });
    res.status(200).json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    if (!req.user) {
      return res.status(404).json({ success: false, message: "User not synced yet" });
    }
    const parsed = updateProfileSchema.parse(req.body);
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: parsed,
      include: { bankAccount: true },
    });
    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, message: "Invalid input", errors: err.errors });
    }
    next(err);
  }
}

async function upsertBankAccount(req, res, next) {
  try {
    if (!req.user) {
      return res.status(404).json({ success: false, message: "User not synced yet" });
    }
    const parsed = bankSchema.parse(req.body);
    const bankAccount = await prisma.bankAccount.upsert({
      where: { userId: req.user.id },
      update: { ...parsed, ifscCode: parsed.ifscCode.toUpperCase() },
      create: {
        userId: req.user.id,
        ...parsed,
        ifscCode: parsed.ifscCode.toUpperCase(),
      },
    });
    res.status(200).json({ success: true, data: bankAccount });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, message: "Invalid bank details", errors: err.errors });
    }
    next(err);
  }
}

async function deleteAccount(req, res, next) {
  try {
    if (!req.user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const forceDelete = req.query.force === "true";
    const activeHundisCount = await prisma.hundi.count({
      where: {
        userId: req.user.id,
        status: { in: ["SEALED", "COOLING_OFF", "MATURED"] },
      },
    });

    if (activeHundisCount > 0 && !forceDelete) {
      return res.status(409).json({
        success: false,
        code: "ACTIVE_HUNDIS_EXIST",
        message:
          "Please withdraw your active Hundis through Sanchay first before deleting your account. If you need help, contact support@sanchays.com.",
      });
    }

    await prisma.user.delete({ where: { id: req.user.id } });
    res.status(200).json({
      success: true,
      message:
        "Your Sanchay account and app data have been deleted. Any regulated fund-house holdings in your name remain safe.",
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getProfile, updateProfile, upsertBankAccount, deleteAccount };
