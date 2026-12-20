"use strict";

let authClient = null;
let testImpl = null;

function parseServiceAccount() {
  const raw = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && parsed.private_key) {
      parsed.private_key = String(parsed.private_key).replace(/\\n/g, "\n");
    }
    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) return null;
    return parsed;
  } catch (e) {
    return null;
  }
}

function isFirebaseAdminConfigured() {
  return !!parseServiceAccount();
}

function getAuthClient() {
  if (authClient) return authClient;
  const serviceAccount = parseServiceAccount();
  if (!serviceAccount) {
    const error = new Error("Firebase Admin is not configured");
    error.statusCode = 503;
    error.publicMessage = "Сервер входа ещё не подключён к Firebase.";
    throw error;
  }
  const { initializeApp, getApps, cert } = require("firebase-admin/app");
  const { getAuth } = require("firebase-admin/auth");
  const app = getApps()[0] || initializeApp({
    credential: cert({
      projectId: serviceAccount.project_id,
      clientEmail: serviceAccount.client_email,
      privateKey: serviceAccount.private_key
    }),
    projectId: serviceAccount.project_id
  });
  authClient = getAuth(app);
  return authClient;
}

function setFirebaseTestImpl(impl) {
  testImpl = impl;
}

function firebaseErrorCode(error) {
  return (error && (error.code || (error.errorInfo && error.errorInfo.code))) || "";
}

function isUserNotFound(error) {
  return firebaseErrorCode(error) === "auth/user-not-found";
}

async function findOrCreatePhoneUser(phone, displayName) {
  if (testImpl && typeof testImpl.findOrCreatePhoneUser === "function") {
    return testImpl.findOrCreatePhoneUser(phone, displayName);
  }
  const auth = getAuthClient();
  let user;
  try {
    user = await auth.getUserByPhoneNumber(phone);
  } catch (error) {
    if (isUserNotFound(error)) {
      const createPayload = { phoneNumber: phone };
      if (displayName) createPayload.displayName = String(displayName).trim().slice(0, 80);
      user = await auth.createUser(createPayload);
    } else {
      throw error;
    }
  }
  if (displayName && !user.displayName) {
    user = await auth.updateUser(user.uid, {
      displayName: String(displayName).trim().slice(0, 80)
    });
  }
  const customToken = await auth.createCustomToken(user.uid);
  return {
    customToken,
    uid: user.uid,
    phone: user.phoneNumber || phone
  };
}

async function verifyIdToken(idToken) {
  if (testImpl && typeof testImpl.verifyIdToken === "function") {
    return testImpl.verifyIdToken(idToken);
  }
  const auth = getAuthClient();
  return auth.verifyIdToken(idToken);
}

async function getUserByUid(uid) {
  if (testImpl && typeof testImpl.getUserByUid === "function") {
    return testImpl.getUserByUid(uid);
  }
  const auth = getAuthClient();
  return auth.getUser(uid);
}

async function updateUserByUid(uid, payload) {
  if (testImpl && typeof testImpl.updateUserByUid === "function") {
    return testImpl.updateUserByUid(uid, payload);
  }
  const auth = getAuthClient();
  return auth.updateUser(uid, payload);
}

module.exports = {
  parseServiceAccount,
  isFirebaseAdminConfigured,
  firebaseErrorCode,
  findOrCreatePhoneUser,
  verifyIdToken,
  getUserByUid,
  updateUserByUid,
  setFirebaseTestImpl
};
