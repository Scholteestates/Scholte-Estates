/**
 * Feed reading without private data: synthetic Kyero v3 properties.
 * Run with `npm run test:listings`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalise, readFeed } from "../lib/feed.mts";

const property = (ref: string, features: string[], pool = "0") => `
  <property>
    <id>${ref}</id><date>2026-12-01 10:00:00</date><ref>${ref}</ref><price>165000</price>
    <type>Apartment</type><town>Torrevieja</town><province>Alicante</province>
    <beds>2</beds><baths>2</baths><pool>${pool}</pool>
    <surface_area><built>75</built></surface_area>
    <features>${features.map((f) => `<feature>${f}</feature>`).join("")}</features>
    <images></images>
  </property>`;
const feed = (...props: string[]) => readFeed(`<?xml version="1.0" encoding="UTF-8"?><root><kyero><feed_version>3</feed_version></kyero>${props.join("")}</root>`);

test("MLS Costa feature names: communal pool, lift, terrace and furnished are read; duplicates collapse", () => {
  const f = feed(property("MLSC1", ["Swimming pool", "Pool-Communal", "Lift", "Elevator/Lift", "Terrace", "Furnished", "Home appliances", "Intercom", "A/C Air Conditioning", "Storage"]));
  const s = normalise(f.properties[0], f.format, "test", "2026-12-10T00:00:00Z", "mlscosta");
  assert.equal(s.pool, "communal");
  assert.deepEqual(s.untranslatedFeatures, []);
  assert.deepEqual(
    s.features.map((x) => x.en),
    ["Communal pool", "Lift", "Terrace", "Furnished", "Appliances", "Intercom", "Air conditioning", "Storage"],
  );
  assert.equal(s.features.find((x) => x.en === "Lift")?.es, "Ascensor");
});

test("a pool of unstated type stays a feature and never becomes communal or private", () => {
  const f = feed(property("MLSC2", ["Swimming pool"]), property("MLSC3", ["Pool-Private", "Swimming pool"]));
  const [generic, privatePool] = f.properties.map((p) => normalise(p, f.format, "test", "2026-12-10T00:00:00Z", "mlscosta"));
  assert.equal(generic.pool, "none");
  assert.deepEqual(generic.features.map((x) => x.en), ["Swimming pool"]);
  assert.equal(privatePool.pool, "private");
  assert.deepEqual(privatePool.features.map((x) => x.en), ["Private pool"]);
});
