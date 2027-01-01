const express = require("express");
const crypto = require("crypto");
const Razorpay = require("razorpay");
const prisma = require("../config/db");
const { requireAuth } = require("../middlewares/auth.middleware");

const router = express.Router();

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// Server-side source of truth for pricing (in paise)
const PRICE_MAP_PAISE = {
  6: 19900,    // Rs. 199
  12: 29900,   // Rs. 299
  24: 49900,   // Rs. 499
  36: 69900,   // Rs. 699
  48: 84900,   // Rs. 849
  60: 99900,   // Rs. 999
  72: 109900,  // Rs. 1,099
};
const MAX_HUNDIS = 6;

function durationLabel(months) {
  if (months === 6) return "6 Months";
  return months === 12 ? "1 Year" : `${months / 12} Years`;
}

function signatureMatches(secret, payload, signature) {
  if (!secret || typeof signature !== "string") return false;
  const expected = Buffer.from(crypto.createHmac("sha256", secret).update(payload).digest("hex"));
  const given = Buffer.from(signature);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

async function findFulfilled(orderId) {
  const payment = await prisma.payment.findUnique({ where: { orderId } });
  if (!payment) return null;
  const hundi = payment.hundiId
    ? await prisma.hundi.findUnique({ where: { id: payment.hundiId } })
    : null;
  return { hundi };
}

// Creates the Hundi for a paid order exactly once. Used by /verify and /webhook.
async function fulfillOrder(order, paymentId) {
  const notes = order.notes || {};
  const months = Number(notes.lockMonths);
  const userId = notes.userId;
  if (!PRICE_MAP_PAISE[months] || !userId) return { invalid: true };

  const done = await findFulfilled(order.id);
  if (done) return done;

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { invalid: true };

  try {
    return await prisma.$transaction(async (tx) => {
      // The unique orderId and paymentId stop a second Hundi for the same payment
      const payment = await tx.payment.create({
        data: { orderId: order.id, paymentId, userId, lockMonths: months, amount: Number(order.amount) },
      });

      const count = await tx.hundi.count({ where: { userId } });
      // Keep the payment on record (hundiId empty) so it can be refunded
      if (count >= MAX_HUNDIS) return { hundi: null };

      const defaultName = `${durationLabel(months)} Hundi${count ? ` ${count + 1}` : ""}`;
      const maturityDate = new Date();
      maturityDate.setMonth(maturityDate.getMonth() + months);

      const hundi = await tx.hundi.create({
        data: { userId, title: notes.title || defaultName, lockMonths: months, maturityDate },
      });
      await tx.payment.update({ where: { id: payment.id }, data: { hundiId: hundi.id } });
      await tx.user.update({ where: { id: userId }, data: { isPaid: true } });
      return { hundi };
    });
  } catch (err) {
    // /verify and /webhook arrived together: the other one created it
    if (err.code === "P2002") {
      const other = await findFulfilled(order.id);
      if (other) return other;
    }
    throw err;
  }
}

// Razorpay Step 1: Create Order
router.post("/create-order", requireAuth, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(404).json({ success: false, message: "Please sign in again" });
    }

    const months = Number(req.body.lockMonths);
    const amount = PRICE_MAP_PAISE[months];
    if (!amount) {
      return res.status(400).json({ success: false, message: "Invalid plan duration" });
    }

    const count = await prisma.hundi.count({ where: { userId: req.user.id } });
    if (count >= MAX_HUNDIS) {
      return res.status(400).json({ success: false, message: "Maximum 6 Hundis limit reached" });
    }

    const notes = { lockMonths: String(months), userId: req.user.id };
    const title = typeof req.body.title === "string" ? req.body.title.trim().slice(0, 60) : "";
    if (title.length >= 2) notes.title = title;

    const order = await razorpay.orders.create({
      amount,
      currency: "INR",
      receipt: `sanchay_${Date.now()}`,
      notes,
    });

    return res.status(200).json({
      success: true,
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) {
    console.error("Razorpay Create Order Error:", err);
    return res.status(500).json({ success: false, message: (err.error && err.error.description) || "Could not create order" });
  }
});

// Razorpay Step 2: Verify Signature + Create Hundi
router.post("/verify", requireAuth, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(404).json({ success: false, message: "Please sign in again" });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, message: "Missing payment verification fields" });
    }

    const payload = `${razorpay_order_id}|${razorpay_payment_id}`;
    if (!signatureMatches(process.env.RAZORPAY_KEY_SECRET, payload, razorpay_signature)) {
      return res.status(400).json({ success: false, message: "Invalid payment signature" });
    }

    const order = await razorpay.orders.fetch(razorpay_order_id);
    if (!order.notes || order.notes.userId !== req.user.id) {
      return res.status(403).json({ success: false, message: "This payment belongs to another account" });
    }

    const result = await fulfillOrder(order, razorpay_payment_id);
    if (result.invalid) {
      return res.status(400).json({ success: false, message: "Invalid payment order" });
    }
    if (!result.hundi) {
      return res.status(409).json({ success: false, message: "Hundi not created. Contact support@sanchays.com" });
    }

    return res.status(200).json({
      success: true,
      message: `"${result.hundi.title}" unlocked & created!`,
      hundi: result.hundi,
    });
  } catch (err) {
    console.error("Razorpay Verify Error:", err);
    return res.status(500).json({ success: false, message: "Verification failed. Contact support@sanchays.com" });
  }
});

// Razorpay webhook: creates the Hundi even if the buyer closed the browser
router.post("/webhook", async (req, res) => {
  try {
    const signature = req.headers["x-razorpay-signature"];
    if (!req.rawBody || !signatureMatches(process.env.RAZORPAY_WEBHOOK_SECRET, req.rawBody, signature)) {
      return res.status(401).json({ success: false, message: "Invalid webhook signature" });
    }

    if (req.body.event === "order.paid") {
      const order = req.body.payload.order.entity;
      const payment = req.body.payload.payment.entity;
      const result = await fulfillOrder(order, payment.id);
      if (result.invalid) console.warn("Webhook ignored order:", order.id);
    }

    return res.status(200).json({ success: true });
  } catch (err) {
    // A 500 makes Razorpay send the event again later
    console.error("Razorpay Webhook Error:", err);
    return res.status(500).json({ success: false });
  }
});

module.exports = router;
