#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const parse = require("../lib/import/parse");

const ROOT = path.join(__dirname, "..");
const BATCH_SIZE = 400;

function printHelp() {
  console.log(`Импорт АвтоДилер → Cloud Firestore (идемпотентный)

Использование:
  node scripts/import-autodealer.js --dir /workspace/autodealer-export --dry-run
  node scripts/import-autodealer.js --uid <firebase-uid> --dir /workspace/autodealer-export --service-account ./sa.json

Параметры:
  --uid <firebase-uid>         UID пользователя Firebase (обязательно без --dry-run; запись в users/{uid}/...)
  --dir <path>                 Каталог с выгрузкой (по умолчанию /workspace/autodealer-export)
  --service-account <path>     JSON ключ сервисного аккаунта
  --dry-run                    Только разобрать файлы и показать сводку
  --include-undated            Импортировать заказ-наряды без дат, включая ЗН-5..ЗН-10
  --help                       Справка

Авторизация: GOOGLE_APPLICATION_CREDENTIALS, FIREBASE_SERVICE_ACCOUNT_JSON или --service-account.
Ожидаемые файлы:
  Клиенты от 2026-12-20.xlsx
  Номенклатура от 2026-12-20.xlsx
  Работы от 2026-12-20.xlsx
  Реестр заказ-нарядов.xlsx
  orders_6m.json
  warranty_template.txt (необязательно, иначе templates/warranty_template.txt)
`);
}

function parseArgs(argv) {
  const args = {
    uid: "",
    dir: "/workspace/autodealer-export",
    serviceAccount: "",
    dryRun: false,
    includeUndated: false,
    help: false
  };
  for (let i = 2; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--help" || token === "-h") args.help = true;
    else if (token === "--dry-run") args.dryRun = true;
    else if (token === "--include-undated") args.includeUndated = true;
    else if (token === "--uid") args.uid = String(argv[++i] || "").trim();
    else if (token === "--dir") args.dir = argv[++i];
    else if (token === "--service-account") args.serviceAccount = argv[++i];
    else throw new Error("Неизвестный параметр: " + token);
  }
  return args;
}

function findFile(dir, patterns) {
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir);
  for (const pattern of patterns) {
    const found = files.find((name) => pattern.test(name));
    if (found) return path.join(dir, found);
  }
  return null;
}

function readSheetRows(filePath) {
  const XLSX = require("xlsx");
  const workbook = XLSX.readFile(filePath, { cellDates: true });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: false });
  let headerRow = 0;
  if (matrix.length > 1) {
    const row0NonEmpty = (matrix[0] || []).filter((v) => String(v || "").trim() !== "").length;
    const row1NonEmpty = (matrix[1] || []).filter((v) => String(v || "").trim() !== "").length;
    if (row0NonEmpty <= 2 && row1NonEmpty >= 4) {
      headerRow = 1;
    }
  }
  return XLSX.utils.sheet_to_json(sheet, { defval: "", raw: false, range: headerRow });
}

function loadServiceAccount(args) {
  if (args.serviceAccount) {
    return JSON.parse(fs.readFileSync(args.serviceAccount, "utf8"));
  }
  const gacPath = String(process.env.GOOGLE_APPLICATION_CREDENTIALS || "").trim();
  if (gacPath && fs.existsSync(gacPath)) {
    return JSON.parse(fs.readFileSync(gacPath, "utf8"));
  }
  const raw = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  if (!raw) return null;
  return JSON.parse(raw);
}

function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

function validateUid(uid) {
  const value = String(uid || "").trim();
  if (!value) {
    throw new Error("Укажите --uid <firebase-uid> для записи в users/{uid}/...");
  }
  if (value.includes("/")) {
    throw new Error("Некорректный --uid: не должен содержать '/'");
  }
  return value;
}

async function writeCollection(db, uid, name, docs) {
  const { FieldValue } = require("firebase-admin/firestore");
  const colRef = db.collection("users").doc(uid).collection(name);
  let written = 0;
  for (const group of chunk(docs, BATCH_SIZE)) {
    const batch = db.batch();
    group.forEach((doc) => {
      const id = doc.id;
      const payload = Object.assign({}, doc);
      delete payload.id;
      delete payload.detailPayments;
      payload.updatedAt = FieldValue.serverTimestamp();
      batch.set(colRef.doc(id), payload, { merge: true });
    });
    await batch.commit();
    written += group.length;
  }
  return written;
}

function loadExport(dir, includeUndated) {
  const clientsFile = findFile(dir, [/^Клиенты.*\.xlsx$/i, /^clients.*\.xlsx$/i]);
  const partsFile = findFile(dir, [/^Номенклатура.*\.xlsx$/i, /^parts.*\.xlsx$/i]);
  const worksFile = findFile(dir, [/^Работы.*\.xlsx$/i, /^works.*\.xlsx$/i]);
  const ordersFile = findFile(dir, [/^Реестр заказ-нарядов.*\.xlsx$/i, /^orders.*\.xlsx$/i]);
  const detailsFile = findFile(dir, [/^orders_6m\.json$/i]);
  const warrantyFile = findFile(dir, [/^warranty_template\.txt$/i]) || path.join(ROOT, "templates", "warranty_template.txt");

  const missing = [];
  if (!clientsFile) missing.push("Клиенты *.xlsx");
  if (!partsFile) missing.push("Номенклатура *.xlsx");
  if (!worksFile) missing.push("Работы *.xlsx");
  if (!ordersFile) missing.push("Реестр заказ-нарядов.xlsx");
  if (missing.length) {
    const error = new Error("В каталоге " + dir + " не найдены файлы: " + missing.join(", "));
    error.missing = missing;
    throw error;
  }

  const clients = parse.parseClients(readSheetRows(clientsFile));
  const parts = parse.parseParts(readSheetRows(partsFile));
  const works = parse.parseWorks(readSheetRows(worksFile));
  const registry = parse.parseRegistryOrders(readSheetRows(ordersFile), { includeUndated });
  const details = detailsFile ? JSON.parse(fs.readFileSync(detailsFile, "utf8")) : [];
  const orders = parse.linkOrdersToClients(parse.enrichOrders(registry, details), clients);
  const payments = parse.derivePayments(orders);
  const employees = parse.defaultEmployees();
  const warranty = parse.warrantySettings(fs.readFileSync(warrantyFile, "utf8"));

  return {
    files: { clientsFile, partsFile, worksFile, ordersFile, detailsFile, warrantyFile },
    clients,
    parts,
    works,
    orders,
    payments,
    employees,
    warranty
  };
}

async function main() {
  const args = parseArgs(process.argv);
  if (args.help) {
    printHelp();
    return;
  }
  const data = loadExport(args.dir, args.includeUndated);
  const summary = {
    clients: data.clients.length,
    parts: data.parts.length,
    works: data.works.length,
    workOrders: data.orders.length,
    payments: data.payments.length,
    employees: data.employees.length,
    warrantyChars: data.warranty.text.length,
    files: data.files
  };
  console.log(JSON.stringify(summary, null, 2));
  if (args.dryRun) {
    console.log("Dry-run: запись в Firestore не выполнялась.");
    return;
  }

  const uid = validateUid(args.uid);
  const serviceAccount = loadServiceAccount(args);
  if (!serviceAccount) {
    throw new Error("Нужен GOOGLE_APPLICATION_CREDENTIALS, FIREBASE_SERVICE_ACCOUNT_JSON или --service-account <path>.");
  }
  if (serviceAccount.private_key) {
    serviceAccount.private_key = String(serviceAccount.private_key).replace(/\\n/g, "\n");
  }

  const { initializeApp, cert, getApps } = require("firebase-admin/app");
  const { getFirestore } = require("firebase-admin/firestore");
  if (!getApps().length) {
    initializeApp({
      credential: cert({
        projectId: serviceAccount.project_id,
        clientEmail: serviceAccount.client_email,
        privateKey: serviceAccount.private_key
      }),
      projectId: serviceAccount.project_id
    });
  }
  const db = getFirestore();
  const userRoot = db.collection("users").doc(uid);
  const written = {
    clients: await writeCollection(db, uid, "clients", data.clients),
    partsCatalog: await writeCollection(db, uid, "partsCatalog", data.parts),
    worksCatalog: await writeCollection(db, uid, "worksCatalog", data.works),
    workOrders: await writeCollection(db, uid, "workOrders", data.orders),
    payments: await writeCollection(db, uid, "payments", data.payments),
    employees: await writeCollection(db, uid, "employees", data.employees)
  };
  await userRoot.collection("settings").doc("warranty").set(Object.assign({}, data.warranty, { id: "warranty" }), { merge: true });
  await userRoot.collection("settings").doc("app").set({
    enterprises: ["ИП Исаев Магомед Исаевич", "Akpp-one"],
    posts: [{ id: "post-1", name: "Пост 1 — Слесарные работы" }],
    nextOrderSeq: Math.max(0, ...data.orders.map((order) => Number(String(order.number).replace(/\D/g, "")) || 0)) + 1,
    updatedAt: new Date().toISOString()
  }, { merge: true });
  console.log("Записано в users/" + uid + ":", written);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
  });
}

module.exports = { parseArgs, validateUid, loadExport, findFile, readSheetRows };
