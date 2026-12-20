"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const parse = require("../lib/import/parse");

describe("import parser", () => {
  it("parses clients with Автомобиль[n] columns", () => {
    const clients = parse.parseClients([
      {
        "Идентификатор": "15",
        "Наименование": "Тестовый клиент",
        "Тип": "Физ. лицо",
        "Телефон[1]": "+7 900 000-00-00",
        "Email[1]": "test@example.local",
        "ИНН": "",
        "Скидка": "5",
        "Автомобиль[1].Марка": "Toyota",
        "Автомобиль[1].Модель": "Camry",
        "Автомобиль[1].Госномер": "A000AA00",
        "Автомобиль[1].VIN": "JTTEST00000000001",
        "Автомобиль[1].Год выпуска": "2018",
        "Автомобиль[1].Цвет": "белый",
        "Автомобиль[2].Марка": "Kia",
        "Автомобиль[2].Модель": "Rio",
        "Автомобиль[2].Госномер": "B000BB00",
        "Автомобиль[2].VIN": "Z94TEST0000000002"
      }
    ]);
    assert.equal(clients.length, 1);
    assert.equal(clients[0].id, "ad_client_15");
    assert.equal(clients[0].cars.length, 2);
    assert.equal(clients[0].cars[0].make, "Toyota");
    assert.equal(clients[0].cars[1].plate, "B000BB00");
    assert.equal(clients[0].discount, 5);
  });

  it("parses parts and works catalogs", () => {
    const parts = parse.parseParts([
      {
        "Идентификатор": "77",
        "Наименование": "Фильтр АКПП",
        "Оригинальный номер": "35330-TEST",
        "Номер производителя": "FT-1",
        "Штрихкод": "123",
        "Производитель": "TestBrand",
        "Группа": "АКПП",
        "Цена закупки": "1000",
        "Цена продажи": "1800",
        "Приход": "4",
        "Расход": "1",
        "Остаток": "3",
        "Мин. остаток": "1"
      }
    ]);
    const works = parse.parseWorks([
      { "Идентификатор": "3", "Наименование": "Замена масла АКПП", "Группа": "АКПП", "Цена": "2500", "Нормочасы": "1.5" }
    ]);
    assert.equal(parts[0].id, "ad_part_77");
    assert.equal(parts[0].stock, 3);
    assert.equal(parts[0].salePrice, 1800);
    assert.equal(works[0].id, "ad_work_3");
    assert.equal(works[0].normHours, 1.5);
  });

  it("skips undated ЗН-5..ЗН-10 unless requested and enriches from JSON", () => {
    const registry = parse.parseRegistryOrders([
      { "Номер": "ЗН-5", "Клиент": "Черновик без даты", "Сумма": "0" },
      { "Номер": "ЗН-144", "Дата": "20.06.2026", "Клиент": "Тестовый клиент", "Сумма": "10000", "Оплачено": "4000", "Статус": "Проведен" }
    ]);
    assert.deepEqual(registry.map((item) => item.number), ["ЗН-144"]);

    const withUndated = parse.parseRegistryOrders([
      { "Номер": "ЗН-5", "Клиент": "Черновик без даты", "Сумма": "0" }
    ], { includeUndated: true });
    assert.equal(withUndated[0].id, "ad_order_ЗН-5");

    const enriched = parse.enrichOrders(registry, {
      orders: [
        {
          number: "ЗН-144",
          acceptedAt: "2026-06-20",
          client: { name: "Тестовый клиент", phone: "+79000000000" },
          car: { make: "Toyota", model: "Camry", plate: "A000AA00", vin: "JTTEST00000000001" },
          works: [{ name: "Ремонт АКПП", qty: 1, price: 8000 }],
          parts: [{ name: "Фильтр АКПП", qty: 1, price: 2000, sku: "35330-TEST" }],
          payments: [{ amount: 4000, date: "2026-06-21" }]
        }
      ]
    });
    assert.equal(enriched[0].works.length, 1);
    assert.equal(enriched[0].parts[0].sku, "35330-TEST");
    assert.equal(enriched[0].car.vin, "JTTEST00000000001");
    const payments = parse.derivePayments(enriched);
    assert.equal(payments[0].id, "ad_pay_ЗН-144_1");
    assert.equal(payments[0].amount, 4000);
  });

  it("builds default employees and warranty settings", () => {
    const employees = parse.defaultEmployees();
    assert.equal(employees.length, 4);
    assert.equal(employees[0].fullName, "Исаев Вахид Д");
    const warranty = parse.warrantySettings("Гарантия 6 МЕС");
    assert.equal(warranty.months, 6);
    assert.equal(warranty.rubberMonths, 2);
    assert.match(warranty.text, /Гарантия 6 МЕС/);
  });
});

describe("import CLI arguments", () => {
  const cli = require("../scripts/import-autodealer");

  it("parses --uid flag and validates non-empty uid without slashes", () => {
    const parsed = cli.parseArgs(["node", "scripts/import-autodealer.js", "--uid", "user123", "--dir", "/tmp/data"]);
    assert.equal(parsed.uid, "user123");
    assert.equal(parsed.dir, "/tmp/data");
    assert.equal(cli.validateUid("user123"), "user123");
    assert.throws(() => cli.validateUid(""), /--uid/);
    assert.throws(() => cli.validateUid("a/b"), /--uid/);
  });
});
