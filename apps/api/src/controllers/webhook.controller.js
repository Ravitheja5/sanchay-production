const prisma = require("../config/db");
const env = require("../config/env");

async function handleSuperProfile(req, res, next) {
  try {
    // Optional shared secret check
    const secret = req.headers["x-webhook-secret"];
    if (env.superProfileWebhookSecret && secret !== env.superProfileWebhookSecret) {
      return res.status(401).json({ success: false, message: "Invalid webhook secret" });
    }

    const rawEmail = req.body?.customer_email || req.body?.email;
    const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
    const orderId = req.body?.order_id || req.body?.payment_id || null;

    if (!email) {
      return res.status(400).json({ success: false, message: "Missing customer email" });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(202).json({
        success: true,
        message: "Webhook received; user not synced in DB yet.",
      });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { isPaid: true, superProfileOrderId: orderId ? String(orderId) : user.superProfileOrderId },
    });

    res.status(200).json({ success: true, message: "User marked as paid" });
  } catch (err) {
    next(err);
  }
}

module.exports = { handleSuperProfile };
