const { initializeApp, getApps, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const rawKey = process.env.FIREBASE_PRIVATE_KEY || '';

// Safely clean wrapping quotes and handle both \n and \\n from Render env vars
const privateKey = rawKey
  .trim()
  .replace(/^["']|["']$/g, '')
  .replace(/\\\\n/g, '\n')
  .replace(/\\n/g, '\n');

let firebaseApp = null;

if (projectId && clientEmail && privateKey) {
  firebaseApp = getApps().length
    ? getApps()[0]
    : initializeApp({
        credential: cert({ projectId, clientEmail, privateKey }),
      });
  console.log('Firebase Admin initialized');
} else {
  console.warn('Firebase Admin credentials missing — auth verification disabled');
}

const adminAuth = firebaseApp ? getAuth(firebaseApp) : null;

module.exports = { firebaseApp, adminAuth };
