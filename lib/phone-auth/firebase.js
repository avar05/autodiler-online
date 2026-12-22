"use strict";

const DEFAULT_FIREBASE_WEB_API_KEY = "AIzaSyAXY8vIjbsAblB-2FbhxEaQVpys4pTOBnU";
const SYNTHETIC_PHONE_EMAIL_DOMAIN = "@phone.avtomaster.local";

let firebaseApp = null;
let authClient = null;
let firestoreClient = null;
let testImpl = null;

function isSyntheticPhoneEmail(email) {
  return typeof email === "string" && email.trim().toLowerCase().endsWith(SYNTHETIC_PHONE_EMAIL_DOMAIN);
}

function syntheticPhoneEmail(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return null;
  return "p" + digits + SYNTHETIC_PHONE_EMAIL_DOMAIN;
}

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

function getFirebaseApp() {
  if (firebaseApp) return firebaseApp;
  const serviceAccount = parseServiceAccount();
  if (!serviceAccount) {
    const error = new Error("Firebase Admin is not configured");
    error.statusCode = 503;
    error.publicMessage = "Сервер входа ещё не подключён к Firebase.";
    throw error;
  }
  const { initializeApp, getApps, cert } = require("firebase-admin/app");
  firebaseApp = getApps()[0] || initializeApp({
    credential: cert({
      projectId: serviceAccount.project_id,
      clientEmail: serviceAccount.client_email,
      privateKey: serviceAccount.private_key
    }),
    projectId: serviceAccount.project_id
  });
  return firebaseApp;
}

function getAuthClient() {
  if (authClient) return authClient;
  const { getAuth } = require("firebase-admin/auth");
  authClient = getAuth(getFirebaseApp());
  return authClient;
}

function getFirestoreClient() {
  if (testImpl && testImpl.firestore) return testImpl.firestore;
  if (firestoreClient) return firestoreClient;
  const { getFirestore } = require("firebase-admin/firestore");
  firestoreClient = getFirestore(getFirebaseApp());
  return firestoreClient;
}

function getFieldValue() {
  if (testImpl && testImpl.FieldValue) return testImpl.FieldValue;
  const { FieldValue } = require("firebase-admin/firestore");
  return FieldValue;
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

async function getUserByPhoneNumber(phone) {
  if (testImpl && typeof testImpl.getUserByPhoneNumber === "function") {
    return testImpl.getUserByPhoneNumber(phone);
  }
  const auth = getAuthClient();
  return auth.getUserByPhoneNumber(phone);
}

async function createCustomToken(uid) {
  if (testImpl && typeof testImpl.createCustomToken === "function") {
    return testImpl.createCustomToken(uid);
  }
  const auth = getAuthClient();
  return auth.createCustomToken(uid);
}

async function verifyPasswordWithIdentityToolkit(email, password) {
  if (testImpl && typeof testImpl.verifyPassword === "function") {
    return testImpl.verifyPassword(email, password);
  }
  const apiKey = String(process.env.FIREBASE_WEB_API_KEY || DEFAULT_FIREBASE_WEB_API_KEY).trim();
  const url = "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + encodeURIComponent(apiKey);
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      password,
      returnSecureToken: true
    })
  });
  let data = {};
  try {
    data = await response.json();
  } catch (e) {
    data = {};
  }
  return {
    ok: response.ok,
    status: response.status,
    localId: data && data.localId ? String(data.localId) : "",
    errorMessage: data && data.error && data.error.message ? String(data.error.message) : ""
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
  SYNTHETIC_PHONE_EMAIL_DOMAIN,
  isSyntheticPhoneEmail,
  syntheticPhoneEmail,
  parseServiceAccount,
  isFirebaseAdminConfigured,
  getFirebaseApp,
  getFirestoreClient,
  getFieldValue,
  firebaseErrorCode,
  findOrCreatePhoneUser,
  getUserByPhoneNumber,
  createCustomToken,
  verifyPasswordWithIdentityToolkit,
  verifyIdToken,
  getUserByUid,
  updateUserByUid,
  setFirebaseTestImpl
};
