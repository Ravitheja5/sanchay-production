const express = require("express");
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

    const { email, plan = "1yr" } = req.body;
    if (!email) {
      return res.status(400).json({ error: "Buyer email is required" });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const { data: user, error: userError } = await supabase
      .from("users")
      .select("id, email")
      .ilike("email", normalizedEmail)
      .single();

    if (userError || !user) {
      return res
        .status(404)
        .json({ error: "User not found for email: " + normalizedEmail });
    }

    const { count, error: countError } = await supabase
      .from("hundis")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id);

    if (countError) throw countError;
    if (count >= 6) {
      return res.status(400).json({ error: "Max 6 Hundis limit reached" });
    }

    const defaultName = `H${(count || 0) + 1}`;
    const monthsMap = { "6mo": 6, "1yr": 12, "2yr": 24, "3yr": 36, "6yr": 72 };
    const lockMonths = monthsMap[plan.toLowerCase()] || 12;

    const maturityDate = new Date();
    maturityDate.setMonth(maturityDate.getMonth() + lockMonths);

    const { data: newHundi, error: insertError } = await supabase
      .from("hundis")
      .insert([
        {
          user_id: user.id,
          goal_name: defaultName,
          lock_months: lockMonths,
          maturity_date: maturityDate.toISOString(),
          is_paid: true,
          status: "active",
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
