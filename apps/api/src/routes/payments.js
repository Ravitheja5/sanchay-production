const express = require("express");
const crypto = require("crypto");
const Razorpay = require("razorpay");
const { createClient } = require("@supabase/supabase-js");

const router = express.Router();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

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

// Keep existing SuperProfile webhook intact (bug fixed: lockMonths declared before use)
router.post("/superprofile-webhook", async (req, res) => {
  try {
    const secret = req.headers["x-webhook-secret"];
    if (!secret || secret !== process.env.PABBLY_WEBHOOK_SECRET) {
      return res.status(401).json({ error: "Unauthorized webhook request" });
    }

    const { email, plan = "6mo" } = req.body;
    if (!email) {
      return res.status(400).json({ error: "Buyer email is required" });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const { data: user, error: userError } = await supabase
      .from("User")
      .select("id, email")
      .ilike("email", normalizedEmail)
      .single();

    if (userError || !user) {
      return res
        .status(404)
        .json({ error: "User not found for email: " + normalizedEmail });
    }

    const { count, error: countError } = await supabase
      .from("Hundi")
      .select("*", { count: "exact", head: true })
      .eq("userId", user.id);

    if (countError) throw countError;
    if (count >= 6) {
      return res.status(400).json({ error: "Max 6 Hundis limit reached" });
    }

    const monthsMap = { "6mo": 6, "2yr": 24, "3yr": 36, "6yr": 72 };
    const lockMonths = monthsMap[plan.toLowerCase()] || 6;
    const durationLabel = lockMonths === 6 ? "6 Months" : `${lockMonths / 12} Years`;
    const defaultName = count === 0 ? `${durationLabel} Hundi` : `${durationLabel} Hundi ${count + 1}`;

    const now = new Date();
    const maturityDate = new Date(now);
    maturityDate.setMonth(maturityDate.getMonth() + lockMonths);

    const { data: newHundi, error: insertError } = await supabase
      .from("Hundi")
      .insert([
        {
          id: crypto.randomUUID(),
          userId: user.id,
          title: defaultName,
          lockMonths: lockMonths,
          maturityDate: maturityDate.toISOString(),
          updatedAt: now.toISOString(),
        },
      ])
      .select()
      .single();

    if (insertError) throw insertError;

    return res.status(200).json({
      success: true,
      message: `${defaultName} created automatically`,
      hundi: newHundi,
    });
  } catch (err) {
    console.error("SuperProfile Webhook Error:", err);
    return res.status(500).json({ error: err.message });
  }
});

// Razorpay Step 1: Create Order
router.post("/create-order", async (req, res) => {
  try {
    const { lockMonths = 6 } = req.body;
    const months = Number(lockMonths);
    const amount = PRICE_MAP_PAISE[months];

    if (!amount) {
      return res.status(400).json({ success: false, message: "Invalid plan duration" });
    }

    const order = await razorpay.orders.create({
      amount,
      currency: "INR",
      receipt: `sanchay_${Date.now()}`,
      notes: { lockMonths: String(months) },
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
    return res.status(500).json({ success: false, message: (err.error && err.error.description) || err.message || "Could not create order" });
  }
});

// Razorpay Step 2: Verify Signature + Unlock isPaid + Create Hundi
router.post("/verify", async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      email,
      title,
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !email) {
      return res.status(400).json({ success: false, message: "Missing payment verification fields" });
    }

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ success: false, message: "Invalid payment signature" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const { data: user, error: userError } = await supabase
      .from("User")
      .select("id, email")
      .ilike("email", normalizedEmail)
      .single();

    if (userError || !user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const { count, error: countError } = await supabase
      .from("Hundi")
      .select("*", { count: "exact", head: true })
      .eq("userId", user.id);

    if (countError) throw countError;
    if (count >= 6) {
      return res.status(400).json({ success: false, message: "Maximum 6 Hundis limit reached" });
    }

    // The plan comes from the paid Razorpay order, never from the browser
    const order = await razorpay.orders.fetch(razorpay_order_id);
    const months = Number(order.notes && order.notes.lockMonths);
    if (!PRICE_MAP_PAISE[months]) {
      return res.status(400).json({ success: false, message: "Invalid plan on payment order" });
    }

    // Mark user as paid
    await supabase.from("User").update({ isPaid: true }).eq("id", user.id);

    const durationLabel = months === 6 ? "6 Months" : months === 12 ? "1 Year" : `${months / 12} Years`;
    const defaultName = count === 0 ? `${durationLabel} Hundi` : `${durationLabel} Hundi ${count + 1}`;
    const finalTitle = (title && title.trim().length >= 2) ? title.trim() : defaultName;

    const now = new Date();
    const maturityDate = new Date(now);
    maturityDate.setMonth(maturityDate.getMonth() + months);

    const { data: newHundi, error: insertError } = await supabase
      .from("Hundi")
      .insert([
        {
          id: crypto.randomUUID(),
          userId: user.id,
          title: finalTitle,
          lockMonths: months,
          maturityDate: maturityDate.toISOString(),
          updatedAt: now.toISOString(),
        },
      ])
      .select()
      .single();

    if (insertError) throw insertError;

    return res.status(200).json({
      success: true,
      message: `"${finalTitle}" unlocked & created!`,
      hundi: newHundi,
    });
  } catch (err) {
    console.error("Razorpay Verify Error:", err);
    return res.status(500).json({ success: false, message: err.message || "Verification failed" });
  }
});

module.exports = router;
