"use strict";

const {
  isFirebaseAdminConfigured,
  getFirestoreClient,
  getFieldValue,
  getUserByPhoneNumber
} = require("../phone-auth/firebase");

const DEFAULT_POSTS = [{ id: "post-1", name: "Пост 1" }];

let storeTestImpl = null;

function setLeadsStoreTestImpl(impl) {
  storeTestImpl = impl;
}

async function saveTelegramUserLink({ telegramUserId, phone, uid, username, firstName, lastName }) {
  if (storeTestImpl && typeof storeTestImpl.saveTelegramUserLink === "function") {
    return storeTestImpl.saveTelegramUserLink({ telegramUserId, phone, uid, username, firstName, lastName });
  }
  if (!isFirebaseAdminConfigured()) return null;

  let resolvedUid = uid || "";
  if (!resolvedUid && phone) {
    try {
      const user = await getUserByPhoneNumber(phone);
      if (user && user.uid) resolvedUid = user.uid;
    } catch (e) {
      // User may not have completed web sign-in yet; store phone and resolve later
    }
  }

  const db = getFirestoreClient();
  const FieldValue = getFieldValue();
  const docId = String(telegramUserId);
  const payload = {
    telegramUserId: Number(telegramUserId),
    phone: phone || "",
    uid: resolvedUid,
    username: username || "",
    firstName: firstName || "",
    lastName: lastName || "",
    updatedAt: FieldValue.serverTimestamp()
  };
  await db.collection("telegramUsers").doc(docId).set(payload, { merge: true });
  return payload;
}

async function resolveUidForTelegramUser(telegramUserId) {
  if (storeTestImpl && typeof storeTestImpl.resolveUidForTelegramUser === "function") {
    return storeTestImpl.resolveUidForTelegramUser(telegramUserId);
  }
  if (!isFirebaseAdminConfigured()) return null;

  const db = getFirestoreClient();
  const ref = db.collection("telegramUsers").doc(String(telegramUserId));
  const snap = await ref.get();
  if (!snap.exists) return null;

  const data = snap.data() || {};
  if (data.uid) {
    return { uid: String(data.uid), phone: String(data.phone || "") };
  }
  if (data.phone) {
    try {
      const user = await getUserByPhoneNumber(data.phone);
      if (user && user.uid) {
        const FieldValue = getFieldValue();
        await ref.set({ uid: user.uid, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
        return { uid: String(user.uid), phone: String(data.phone) };
      }
    } catch (e) {
      return null;
    }
  }
  return null;
}

async function bindGroupChat({ chatId, chatTitle, uid, boundByTelegramId }) {
  if (storeTestImpl && typeof storeTestImpl.bindGroupChat === "function") {
    return storeTestImpl.bindGroupChat({ chatId, chatTitle, uid, boundByTelegramId });
  }
  const db = getFirestoreClient();
  const FieldValue = getFieldValue();
  const key = String(chatId);
  const nowIso = new Date().toISOString();

  await Promise.all([
    db.collection("telegramLeadChats").doc(key).set({
      chatId: Number(chatId),
      chatTitle: String(chatTitle || ""),
      uid: String(uid),
      boundByTelegramId: Number(boundByTelegramId),
      updatedAt: FieldValue.serverTimestamp()
    }),
    db.collection("users").doc(String(uid)).collection("settings").doc("telegramLeads").set(
      {
        chats: {
          [key]: {
            chatId: Number(chatId),
            chatTitle: String(chatTitle || ""),
            boundByTelegramId: Number(boundByTelegramId),
            updatedAt: nowIso
          }
        },
        updatedAt: FieldValue.serverTimestamp()
      },
      { merge: true }
    )
  ]);

  return { chatId: Number(chatId), chatTitle: String(chatTitle || ""), uid: String(uid) };
}

async function unbindGroupChat({ chatId, uid }) {
  if (storeTestImpl && typeof storeTestImpl.unbindGroupChat === "function") {
    return storeTestImpl.unbindGroupChat({ chatId, uid });
  }
  const db = getFirestoreClient();
  const FieldValue = getFieldValue();
  const key = String(chatId);

  const ops = [db.collection("telegramLeadChats").doc(key).delete()];
  if (uid) {
    ops.push(
      db.collection("users").doc(String(uid)).collection("settings").doc("telegramLeads").set(
        {
          chats: { [key]: FieldValue.delete() },
          updatedAt: FieldValue.serverTimestamp()
        },
        { merge: true }
      )
    );
  }
  await Promise.all(ops);
  return { ok: true };
}

async function getBoundChat(chatId) {
  if (storeTestImpl && typeof storeTestImpl.getBoundChat === "function") {
    return storeTestImpl.getBoundChat(chatId);
  }
  if (!isFirebaseAdminConfigured()) return null;

  const db = getFirestoreClient();
  const snap = await db.collection("telegramLeadChats").doc(String(chatId)).get();
  if (!snap.exists) return null;
  const data = snap.data() || {};
  if (!data.uid) return null;
  return {
    chatId: Number(chatId),
    uid: String(data.uid),
    chatTitle: String(data.chatTitle || ""),
    boundByTelegramId: Number(data.boundByTelegramId || 0)
  };
}

function appointmentDocId(chatId, messageId) {
  return "tg_" + Math.abs(Number(chatId)) + "_" + Number(messageId);
}

async function upsertTelegramAppointment({ uid, chatId, messageId, replyToMessageId, parsed }) {
  if (storeTestImpl && typeof storeTestImpl.upsertTelegramAppointment === "function") {
    return storeTestImpl.upsertTelegramAppointment({ uid, chatId, messageId, replyToMessageId, parsed });
  }
  const db = getFirestoreClient();
  const FieldValue = getFieldValue();
  const userRef = db.collection("users").doc(String(uid));
  const docId = appointmentDocId(chatId, messageId);
  const apptCol = userRef.collection("appointments");

  const [settingsSnap, existingSnap, sameSlotSnap, clientSnap] = await Promise.all([
    userRef.collection("settings").doc("app").get(),
    apptCol.doc(docId).get(),
    apptCol.where("date", "==", parsed.date).where("time", "==", parsed.time).get(),
    parsed.phone
      ? userRef.collection("clients").where("phone", "==", parsed.phone).limit(1).get()
      : Promise.resolve(null)
  ]);

  const settingsData = settingsSnap.exists ? settingsSnap.data() : null;
  const posts =
    settingsData && Array.isArray(settingsData.posts) && settingsData.posts.length
      ? settingsData.posts
      : DEFAULT_POSTS;

  const existingData = existingSnap.exists ? existingSnap.data() : null;
  let chosenPost = null;

  if (
    existingData &&
    existingData.date === parsed.date &&
    existingData.time === parsed.time &&
    existingData.postId
  ) {
    chosenPost = posts.find((p) => p.id === existingData.postId) || null;
  }

  if (!chosenPost) {
    const busyPosts = new Set();
    sameSlotSnap.forEach((doc) => {
      if (doc.id === docId) return;
      const d = doc.data();
      if (d && d.postId) busyPosts.add(d.postId);
    });
    chosenPost = posts.find((p) => !busyPosts.has(p.id)) || posts[0] || DEFAULT_POSTS[0];
  }

  const clientId =
    clientSnap && !clientSnap.empty ? String(clientSnap.docs[0].id) : "";

  const appointment = {
    date: parsed.date,
    time: parsed.time,
    postId: chosenPost.id,
    clientId,
    clientName: parsed.clientName,
    phone: parsed.phone || "",
    carMake: parsed.carMake || "",
    carModel: parsed.carModel || "",
    carPlate: parsed.carPlate || "",
    carTransmission: parsed.carTransmission || "",
    carLabel: parsed.carLabel || "",
    master: parsed.master || "",
    comment: parsed.comment || "",
    source: "telegram",
    telegramChatId: Number(chatId),
    telegramMessageId: Number(messageId),
    telegramReplyToMessageId: replyToMessageId ? Number(replyToMessageId) : null,
    updatedAt: FieldValue.serverTimestamp()
  };

  await apptCol.doc(docId).set(appointment, { merge: true });

  return {
    docId,
    postId: chosenPost.id,
    postName: chosenPost.name || chosenPost.id,
    appointment
  };
}

module.exports = {
  DEFAULT_POSTS,
  appointmentDocId,
  setLeadsStoreTestImpl,
  saveTelegramUserLink,
  resolveUidForTelegramUser,
  bindGroupChat,
  unbindGroupChat,
  getBoundChat,
  upsertTelegramAppointment
};
