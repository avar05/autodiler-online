import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  startAfter,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { COLLECTIONS, DEFAULT_POSTS, DEFAULT_WARRANTY_TEXT } from "./defaults.js?v=20261220-2320";

let db = null;
let currentUid = null;
const unsubscribers = [];

export function initDb(firestore, uid) {
  stopDb();
  if (!firestore) throw new Error("Firestore не передан");
  if (!uid || typeof uid !== "string") throw new Error("Не указан UID пользователя для Firestore");
  db = firestore;
  currentUid = uid;
}

export function getDb() {
  return db;
}

export function getCurrentUid() {
  return currentUid;
}

export function stopDb() {
  while (unsubscribers.length) {
    const stop = unsubscribers.pop();
    try { stop(); } catch (e) { /* already closed */ }
  }
  currentUid = null;
}

function requireContext() {
  if (!db || !currentUid) {
    throw new Error("Firestore не инициализирован для текущего пользователя");
  }
  return { firestore: db, uid: currentUid };
}

function userCollection(name) {
  const { firestore, uid } = requireContext();
  return collection(firestore, "users", uid, name);
}

function userDoc(collectionName, id) {
  const { firestore, uid } = requireContext();
  return doc(firestore, "users", uid, collectionName, id);
}

export function listenCollection(name, onData, onError) {
  const q = query(userCollection(name));
  const stop = onSnapshot(q, (snap) => {
    const rows = snap.docs.map((item) => Object.assign({ id: item.id }, item.data()));
    onData(rows);
  }, onError);
  unsubscribers.push(stop);
  return stop;
}

export function listenDoc(collectionName, id, onData, onError) {
  const stop = onSnapshot(userDoc(collectionName, id), (snap) => {
    onData(snap.exists() ? Object.assign({ id: snap.id }, snap.data()) : null);
  }, onError);
  unsubscribers.push(stop);
  return stop;
}

export async function saveDoc(collectionName, id, data) {
  const payload = Object.assign({}, data, { updatedAt: serverTimestamp() });
  delete payload.id;
  await setDoc(userDoc(collectionName, id), payload, { merge: true });
  return id;
}

export async function removeDoc(collectionName, id) {
  await deleteDoc(userDoc(collectionName, id));
}

export async function loadPage(collectionName, options) {
  const opts = options || {};
  const pageSize = opts.pageSize || 50;
  const clauses = [userCollection(collectionName), orderBy(opts.orderBy || "name"), limit(pageSize)];
  if (opts.cursor) clauses.push(startAfter(opts.cursor));
  const snap = await getDocs(query(...clauses));
  return {
    rows: snap.docs.map((item) => Object.assign({ id: item.id }, item.data())),
    cursor: snap.docs.length ? snap.docs[snap.docs.length - 1] : null,
    done: snap.docs.length < pageSize
  };
}

export async function ensureSeedData() {
  const warrantyRef = userDoc("settings", "warranty");
  const warrantySnap = await getDoc(warrantyRef);
  if (!warrantySnap.exists()) {
    await setDoc(warrantyRef, {
      text: DEFAULT_WARRANTY_TEXT,
      months: 6,
      rubberMonths: 2,
      updatedAt: serverTimestamp()
    });
  }
  const appRef = userDoc("settings", "app");
  const appSnap = await getDoc(appRef);
  if (!appSnap.exists()) {
    await setDoc(appRef, {
      enterprises: ["Основная организация"],
      posts: DEFAULT_POSTS,
      nextOrderSeq: 1,
      updatedAt: serverTimestamp()
    });
  }
}

export function newId(prefix) {
  return prefix + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
}

export { COLLECTIONS };
