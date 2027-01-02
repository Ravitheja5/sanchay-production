const { z } = require("zod");
const prisma = require("../config/db");

// Amounts leave the server only once the Hundi has matured (the host may preview)
function isHost(req) {
  const hostEmail = (process.env.HOST_EMAIL || "").toLowerCase();
  const { email, email_verified } = req.firebaseUser || {};
  return Boolean(hostEmail && email_verified && (email || "").toLowerCase() === hostEmail);
}

function seal(tx, maturityDate, host) {
  const sealed = !host && new Date(maturityDate).getTime() > Date.now();
  return sealed ? { ...tx, amount: null } : tx;
}

const depositSchema = z.object({
  hundiId: z.string().min(1),
  amount: z.number().min(100, "Minimum deposit amount is Rs. 100"),
  note: z.string().max(180).optional(),
  referenceId: z.string().max(100).optional(),
});

async function listTransactions(req, res, next) {
  try {
    if (!req.user) {
      return res.status(404).json({ success: false, message: "User not synced yet" });
    }

    const where = { userId: req.user.id };
    if (req.query.hundiId) where.hundiId = String(req.query.hundiId);

    const transactions = await prisma.transaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { hundi: { select: { title: true, status: true, maturityDate: true } } },
    });

    const host = isHost(req);
    res.status(200).json({ success: true, data: transactions.map((tx) => seal(tx, tx.hundi.maturityDate, host)) });
  } catch (err) {
    next(err);
  }
}

async function createDeposit(req, res, next) {
  try {
    if (!req.user) {
      return res.status(404).json({ success: false, message: "User not synced yet" });
    }

    const parsed = depositSchema.parse(req.body);
    const hundi = await prisma.hundi.findFirst({
      where: { id: parsed.hundiId, userId: req.user.id },
    });
    if (!hundi) {
      return res.status(404).json({ success: false, message: "Hundi not found" });
    }

    const tx = await prisma.transaction.create({
      data: {
        userId: req.user.id,
        hundiId: parsed.hundiId,
        type: "DEPOSIT",
        amount: parsed.amount,
        note: parsed.note || null,
        referenceId: parsed.referenceId || null,
      },
    });

    res.status(201).json({ success: true, data: seal(tx, hundi.maturityDate, isHost(req)) });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ success: false, message: err.errors[0]?.message || "Invalid deposit", errors: err.errors });
    }
    next(err);
  }
}

module.exports = { listTransactions, createDeposit };
