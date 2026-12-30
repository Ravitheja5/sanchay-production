const prisma = require("../config/db");

async function syncUser(req, res, next) {
  try {
    const { uid, email, phone_number, name, picture } = req.firebaseUser;
    const bodyName = typeof req.body?.name === "string" ? req.body.name.trim() : "";

    const user = await prisma.user.upsert({
      where: { firebaseUid: uid },
      update: {
        email: email || undefined,
        mobile: phone_number || undefined,
      },
      create: {
        firebaseUid: uid,
        email: email || `${uid}@sanchay.local`,
        mobile: phone_number || null,
        name: bodyName || name || "Sanchay Saver",
        avatarUrl: picture || null,
      },
      include: { bankAccount: true },
    });

    res.status(200).json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
}

module.exports = { syncUser };
