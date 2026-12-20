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
import { COLLECTIONS, DEFAULT_EMPLOYEES, DEFAULT_POSTS, DEFAULT_WARRANTY_TEXT } from "./defaults.js";

let db = null;
const unsubscribers = [];

export function initDb(firestore) {
  db = firestore;
}

export function getDb() {
  return db;
}

export function stopDb() {
  while (unsubscribers.length) {
    const stop = unsubscribers.pop();
    try { stop(); } catch (e) { /* already closed */ }
  }
}

function requireDb() {
  if (!db) throw new Error("Firestore ещё не инициализирован");
  return db;
}

export function listenCollection(name, onData, onError) {
  const q = query(collection(requireDb(), name));
  const stop = onSnapshot(q, (snap) => {
    const rows = snap.docs.map((item) => Object.assign({ id: item.id }, item.data()));
    onData(rows);
  }, onError);
  unsubscribers.push(stop);
  return stop;
}

export function listenDoc(collectionName, id, onData, onError) {
  const stop = onSnapshot(doc(requireDb(), collectionName, id), (snap) => {
    onData(snap.exists() ? Object.assign({ id: snap.id }, snap.data()) : null);
  }, onError);
  unsubscribers.push(stop);
  return stop;
}

export async function saveDoc(collectionName, id, data) {
  const payload = Object.assign({}, data, { updatedAt: serverTimestamp() });
  delete payload.id;
  await setDoc(doc(requireDb(), collectionName, id), payload, { merge: true });
  return id;
}

export async function removeDoc(collectionName, id) {
  await deleteDoc(doc(requireDb(), collectionName, id));
}

export async function loadPage(collectionName, options) {
  const opts = options || {};
  const pageSize = opts.pageSize || 50;
  const clauses = [collection(requireDb(), collectionName), orderBy(opts.orderBy || "name"), limit(pageSize)];
  if (opts.cursor) clauses.push(startAfter(opts.cursor));
  const snap = await getDocs(query(...clauses));
  return {
    rows: snap.docs.map((item) => Object.assign({ id: item.id }, item.data())),
    cursor: snap.docs.length ? snap.docs[snap.docs.length - 1] : null,
    done: snap.docs.length < pageSize
  };
}

export async function ensureSeedData() {
  const firestore = requireDb();
  const warrantyRef = doc(firestore, "settings", "warranty");
  const warrantySnap = await getDoc(warrantyRef);
  if (!warrantySnap.exists()) {
    await setDoc(warrantyRef, {
      text: DEFAULT_WARRANTY_TEXT,
      months: 6,
      rubberMonths: 2,
      updatedAt: serverTimestamp()
    });
  }
  const appRef = doc(firestore, "settings", "app");
  const appSnap = await getDoc(appRef);
  if (!appSnap.exists()) {
    await setDoc(appRef, {
      enterprises: ["ИП Исаев Магомед Исаевич", "Akpp-one"],
      posts: DEFAULT_POSTS,
      nextOrderSeq: 1,
      updatedAt: serverTimestamp()
    });
  }
  const employeesSnap = await getDocs(query(collection(firestore, "employees"), limit(1)));
  if (employeesSnap.empty) {
    for (const employee of DEFAULT_EMPLOYEES) {
      await saveDoc("employees", employee.id, employee);
    }
  }
}

export function newId(prefix) {
  return prefix + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
}

export { COLLECTIONS };
