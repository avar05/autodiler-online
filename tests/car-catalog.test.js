"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

describe("car-catalog: makes, models, transmissions, and VIN decoding", async () => {
  const mod = await import("../js/car-catalog.js");

  it("provides 50+ popular Russian-market brands and merges user DB makes", () => {
    const makes = mod.getMakeOptions(
      [{ cars: [{ make: "CustomBrand", model: "X1" }] }],
      [{ car: { make: "Toyota", model: "Camry" } }]
    );
    assert.ok(makes.length >= 50, "Expected at least 50 brands");
    assert.ok(makes.some((m) => m.value === "CustomBrand" && m.meta === "Из базы"));
    assert.ok(makes.some((m) => m.value === "Toyota"));
    assert.ok(makes.some((m) => m.value === "Chery"));
    assert.ok(makes.some((m) => m.value === "Geely"));
    assert.ok(makes.some((m) => m.value === "Haval"));
  });

  it("returns models for a chosen brand and merges user DB models", () => {
    const models = mod.getModelOptions(
      "Toyota",
      [{ cars: [{ make: "Toyota", model: "Caldina" }] }],
      []
    );
    assert.ok(models.some((m) => m.value === "Camry"));
    assert.ok(models.some((m) => m.value === "RAV4"));
    assert.ok(models.some((m) => m.value === "Caldina" && m.meta === "Из базы"));
  });

  it("returns crisp transmission model codes ONLY (no generic CVT/DSG/АКПП labels)", () => {
    for (const item of mod.TRANSMISSION_CATALOG) {
      assert.ok(!/\b(автомат|вариатор|механика|робот)\b/i.test(item.code), "Generic label in code: " + item.code);
      assert.ok(!item.code.includes("/"), "Grouped slash code not allowed: " + item.code);
    }
    const bmwX5 = mod.getTransmissionOptions("BMW", "X5", [], []);
    const topCodes = bmwX5.slice(0, 6).map((x) => x.value);
    assert.ok(topCodes.includes("8HP70"), "Expected 8HP70 for BMW X5");
    assert.ok(topCodes.includes("8HP45"), "Expected 8HP45 for BMW X5");

    const vwGolf = mod.getTransmissionOptions("Volkswagen", "Golf", [], []);
    assert.equal(vwGolf[0].value, "DQ200");
    assert.ok(vwGolf.slice(0, 4).map((x) => x.value).includes("DQ250"));

    const nissanJuke = mod.getTransmissionOptions("Nissan", "Juke", [], []);
    assert.equal(nissanJuke[0].value, "JF015E");
  });

  it("validates VIN length and forbidden characters (I, O, Q)", () => {
    assert.equal(mod.validateVin("XW7BF4FK20S123456").valid, true);
    assert.equal(mod.validateVin("xw7bf4fk20s123456").vin, "XW7BF4FK20S123456");
    assert.equal(mod.validateVin("SHORTVIN").valid, false);
    assert.equal(mod.validateVin("XW7BF4FK20S12345I").valid, false);
    assert.equal(mod.validateVin("XW7BF4FK20S12345O").valid, false);
    assert.equal(mod.validateVin("XW7BF4FK20S12345Q").valid, false);
  });

  it("decodes offline WMI + model year and suggests exact transmission codes", () => {
    // XW7 = Toyota Russia, K = 2019
    const toyota = mod.decodeVinOffline("XW7BF4FK2KS123456");
    assert.equal(toyota.valid, true);
    assert.equal(toyota.make, "Toyota");
    assert.equal(toyota.year, "2019");
    assert.ok(toyota.suggestedTransmissions.length > 0);
    assert.ok(toyota.suggestedTransmissions.includes("U660E"));

    // WBA = BMW, J = 2018
    const bmw = mod.decodeVinOffline("WBAKS4109J0123456");
    assert.equal(bmw.make, "BMW");
    assert.equal(bmw.year, "2018");
    assert.ok(bmw.suggestedTransmissions.includes("8HP45"));

    // LVV = Chery, P = 2023
    const chery = mod.decodeVinOffline("LVVDB21B3PD123456");
    assert.equal(chery.make, "Chery");
    assert.equal(chery.year, "2023");
    assert.ok(chery.suggestedTransmissions.includes("018CHA") || chery.suggestedTransmissions.includes("730DHB"));
  });

  it("decodes online via NHTSA vPIC response and falls back cleanly on network failure", async () => {
    const mockFetch = async () => ({
      ok: true,
      json: async () => ({
        Results: [{ Make: "BMW", Model: "X5", ModelYear: "2018", TransmissionStyle: "Automatic", TransmissionSpeeds: "8" }]
      })
    });
    const online = await mod.decodeVin("5UXKR0C59J0123456", mockFetch);
    assert.equal(online.valid, true);
    assert.equal(online.source, "nhtsa");
    assert.equal(online.make, "BMW");
    assert.equal(online.model, "X5");
    assert.equal(online.year, "2018");
    assert.ok(online.suggestedTransmissions.includes("8HP70"));
    assert.ok(online.suggestedTransmissions.includes("8HP45"));

    const failingFetch = async () => { throw new Error("network down"); };
    const fallback = await mod.decodeVin("5UXKR0C59J0123456", failingFetch);
    assert.equal(fallback.valid, true);
    assert.equal(fallback.source, "offline");
    assert.equal(fallback.make, "BMW");
    assert.equal(fallback.year, "2018");
  });

  it("provides year and Russian color options", () => {
    const years = mod.getYearOptions();
    assert.ok(years[0].value >= "2026");
    assert.equal(years[years.length - 1].value, "1985");
    const colors = mod.getColorOptions();
    assert.ok(colors.some((c) => c.value === "Белый"));
    assert.ok(colors.some((c) => c.value === "Чёрный"));
  });
});
