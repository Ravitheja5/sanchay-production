const express = require("express");
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

const router = express.Router();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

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

    const durationLabel = lockMonths === 6 ? "6 Months" : `${lockMonths / 12} Years`;
    const defaultName = count === 0 ? `${durationLabel} Hundi` : `${durationLabel} Hundi ${count + 1}`;
    const monthsMap = { "6mo": 6, "2yr": 24, "3yr": 36, "6yr": 72 };
    const lockMonths = monthsMap[plan.toLowerCase()] || 6;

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

module.exports = router;
