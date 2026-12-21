// Arranque: los dos modos exigen HTTPS salvo cuando PUBLIC_URL y HOST son ambos locales (src/https.js).
import test from "node:test";
import assert from "node:assert/strict";
import { validarHttps } from "../src/https.js";

for (const modo of ["discord", "privado"]) {
  test(`${modo}: https en host no local arranca`, () => {
    assert.doesNotThrow(() => validarHttps(new URL("https://mesa.example.com"), "0.0.0.0", modo));
  });

  test(`${modo}: http en localhost con HOST localhost arranca`, () => {
    assert.doesNotThrow(() => validarHttps(new URL("http://localhost:3000"), "localhost", modo));
    assert.doesNotThrow(() => validarHttps(new URL("http://127.0.0.1:3000"), "127.0.0.1", modo));
  });

  test(`${modo}: http en localhost con HOST 0.0.0.0 lanza error`, () => {
    assert.throws(() => validarHttps(new URL("http://localhost:3000"), "0.0.0.0", modo), (e) => e.message.includes(`Modo ${modo}`) && e.message.includes("http://localhost:3000/"));
  });

  test(`${modo}: http en host remoto lanza error`, () => {
    assert.throws(() => validarHttps(new URL("http://example.com"), "127.0.0.1", modo), (e) => e.message.includes(`Modo ${modo}`) && e.message.includes("http://example.com/"));
  });

  test(`${modo}: [::1] en PUBLIC_URL y en HOST arranca`, () => {
    assert.doesNotThrow(() => validarHttps(new URL("http://[::1]:3000"), "[::1]", modo));
    assert.doesNotThrow(() => validarHttps(new URL("http://[::1]:3000"), "::1", modo));
  });
}
