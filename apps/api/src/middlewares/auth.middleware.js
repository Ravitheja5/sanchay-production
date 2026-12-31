const admin = require("../config/firebase");
const prisma = require("../config/db");

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, message: "Missing Bearer token" });
    }

    const token = authHeader.split(" ")[1];
    if (!admin.apps.length) {
      return res.status(503).json({
        success: false,
        message: "Firebase Admin is not configured on the server",
      });
    }

    const decoded = await admin.auth().verifyIdToken(token);
    req.firebaseUser = decoded;

    // Attach DB user if already synced
    const dbUser = await prisma.user.findUnique({
      where: { firebaseUid: decoded.uid },
    });
    if (dbUser) req.user = dbUser;

    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token", debug: err.message,
    });
  }
}

module.exports = { requireAuth };
