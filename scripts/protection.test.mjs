import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { webcrypto } from "node:crypto";
import { runInNewContext } from "node:vm";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const secret = (await readFile(resolve(root, ".local/clave.txt"), "utf8")).replace(/\r?\n$/, "").normalize("NFC");
const script = await readFile(resolve(root, "docs/carta-cifrada.js"), "utf8");
const pack = JSON.parse(script.slice(script.indexOf("window.CARTA_CIFRADA=") + "window.CARTA_CIFRADA=".length).trim().replace(/;$/, ""));
async function decrypt(password, ciphertext = pack.ciphertext) {
  const material = await webcrypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  const key = await webcrypto.subtle.deriveKey({ name: "PBKDF2", salt: Buffer.from(pack.salt, "base64"), iterations: pack.iterations, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  const plaintext = await webcrypto.subtle.decrypt({ name: "AES-GCM", iv: Buffer.from(pack.iv, "base64") }, key, Buffer.from(ciphertext, "base64"));
  return JSON.parse(new TextDecoder().decode(plaintext));
}
test("La contraseña elegida descifra las seis cartas usando la API del navegador", async () => {
  const content = await decrypt(secret);
  for (const name of ["Abuela", "Chiqui", "Manuel", "Ana", "Emma", "Liam"]) assert.ok(content.html.includes(`\"nombre\":\"${name}\"`));
  assert.ok(content.html.includes("rotateY(180deg)"));
  assert.ok(content.html.includes("window.parent.NavidadAudio"));
});
test("Una contraseña incorrecta no devuelve contenido", async () => {
  await assert.rejects(() => decrypt("Esta no es la palabra magica"));
});
test("Modificar la carta cifrada invalida la autenticación", async () => {
  const bytes = Buffer.from(pack.ciphertext, "base64");
  bytes[10] ^= 1;
  await assert.rejects(() => decrypt(secret, bytes.toString("base64")));
});
async function allFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) files.push(...await allFiles(path)); else files.push(path);
  }
  return files;
}
test("La publicación no contiene la contraseña, los nombres ni las fotos originales", async () => {
  for (const file of await allFiles(resolve(root, "docs"))) {
    const text = (await readFile(file)).toString("utf8");
    assert.ok(!text.includes(secret), "La contraseña no debe publicarse");
    if (/\.(html|js|css)$/.test(file)) {
      assert.ok(!text.includes('"nombre":"Abuela"'));
      assert.ok(!text.includes('"nombre":"Chiqui"'));
    }
  }
  const files = await allFiles(resolve(root, "docs"));
  assert.ok(!files.some(path => path.includes("/privado/") || path.includes("/.local/")));
});
test("Git excluye los datos privados y el archivo de la contraseña", async () => {
  const ignored = await readFile(resolve(root, ".gitignore"), "utf8");
  assert.ok(ignored.split(/\r?\n/).includes("privado/"));
  assert.ok(ignored.split(/\r?\n/).includes(".local/"));
});

test("La presentación de Papá Noel va dentro de la carta cifrada y no en archivos públicos", async () => {
  const content = await decrypt(secret);
  assert.ok(content.html.includes('id="intro"') && content.html.includes("Emma"));
  for (const file of await allFiles(resolve(root, "docs"))) {
    if (/\.(html|js|css)$/.test(file) && !file.endsWith("carta-cifrada.js")) {
      const text = (await readFile(file)).toString("utf8");
      assert.ok(!text.includes("Los renos dicen"), "El guion no debe publicarse sin cifrar");
    }
  }
});

test("Todas las frases tienen un audio dentro del contenido cifrado", async () => {
  const { html } = await decrypt(secret);
  const match = html.match(/window\.NAVIDAD=(.*?);<\/script>/s);
  assert.ok(match, "El mapa debe contener su configuración descifrada");
  const config = JSON.parse(match[1]);
  const lines = config.intro.guion.filter(step => step.dice);
  assert.equal(lines.length, 13);
  for (const line of lines) assert.match(config.narraciones[line.dice], /^data:audio\//);
  const files = await allFiles(resolve(root, "docs"));
  assert.ok(!files.some(file => /santa-\d+\.(mp3|wav)$/.test(file)));
});

test("El guion familiar no está escrito en el código público de la animación", async () => {
  const source = await readFile(resolve(root, "src/intro.js"), "utf8");
  assert.ok(!source.includes("Los renos dicen"));
  assert.ok(!source.includes("la niña más bonita"));
});

const flushAudio = () => new Promise(resolve => setImmediate(resolve));
async function musicFixture(deferStart = false) {
  const events = new Map();
  const elements = new Map();
  let releaseStart;
  const gate = deferStart ? new Promise(resolve => { releaseStart = resolve; }) : Promise.resolve();
  let player;
  class Music {
    constructor() { player = this; this.playing = false; }
    async start() { await gate; this.playing = true; }
    stop() { this.playing = false; }
    chime() {}
  }
  for (const id of ["music-toggle", "music-label", "audio-hint"]) {
    elements.set(id, { textContent: "", hidden: false, attributes: {}, handlers: {},
      setAttribute(name, value) { this.attributes[name] = value; },
      addEventListener(name, handler) { this.handlers[name] = handler; }
    });
  }
  const document = { hidden: false,
    getElementById: id => elements.get(id),
    addEventListener: (name, handler) => events.set(name, handler)
  };
  const window = { MagicalMusic: Music, ENTRADA: { musica: "test.mp3" } };
  runInNewContext(await readFile(resolve(root, "public/audio-control.js"), "utf8"), { window, document });
  await flushAudio();
  return { api: window.NavidadAudio, player, document, events, elements, releaseStart };
}
test("La música permanece pausada durante la intro incluso al pulsar teclas o volver a la pestaña", async () => {
  const f = await musicFixture();
  assert.equal(f.player.playing, true);
  f.api.pauseForIntro();
  f.events.get("keydown")({ target: { closest: () => false } });
  f.events.get("visibilitychange")();
  await flushAudio();
  assert.equal(f.player.playing, false);
  assert.equal(f.elements.get("music-label").textContent, "En pausa");
  f.api.resumeAfterIntro();
  await flushAudio();
  assert.equal(f.player.playing, true);
});
test("Silenciar la música durante la intro se respeta al regresar al mapa", async () => {
  const f = await musicFixture();
  f.api.pauseForIntro();
  f.elements.get("music-toggle").handlers.click();
  f.api.resumeAfterIntro();
  await flushAudio();
  assert.equal(f.player.playing, false);
  assert.equal(f.elements.get("music-label").textContent, "Silencio");
});
test("Un inicio de música pendiente no puede volver a sonar después de empezar la intro", async () => {
  const f = await musicFixture(true);
  f.api.pauseForIntro();
  f.releaseStart();
  await flushAudio();
  assert.equal(f.player.playing, false);
});

async function welcomeFixture(scene = "intro") {
  const elements = new Map();
  const events = new Map();
  let focused = "";
  function element(id) {
    if (!elements.has(id)) {
      const handlers = new Map();
      elements.set(id, {
        hidden: id === "map" || id === "welcome-letter", inert: id === "map", open: false,
        style: {}, attributes: {}, textContent: "",
        addEventListener(name, fn) { handlers.set(name, fn); },
        setAttribute(name, value) { this.attributes[name] = value; },
        removeAttribute(name) { delete this.attributes[name]; },
        focus() { focused = id; },
        showModal() { this.open = true; },
        close() { this.open = false; handlers.get("close")?.(); },
        click() { handlers.get("click")?.({ target: this }); }
      });
    }
    return elements.get(id);
  }
  const document = {
    body: { dataset: { scene }, style: { overflow: "" } },
    getElementById: element,
    addEventListener(name, fn) { events.set(name, fn); }
  };
  const window = {
    NAVIDAD: { personas: [], titulo: "Navidad", mensaje: "Una carta para la familia" },
    parent: { NavidadAudio: { playing: false } },
    matchMedia: () => ({ matches: true }), addEventListener() {}, scrollTo() {}
  };
  runInNewContext(await readFile(resolve(root, "src/app.js"), "utf8"), { window, document });
  return { document, element, events, get focused() { return focused; } };
}
test("El mapa queda oculto hasta terminar la intro y abrir la carta de bienvenida", async () => {
  const { html } = await decrypt(secret);
  assert.match(html, /<body class="intro-activa" data-scene="intro">/);
  assert.match(html, /<main[^>]*id="map"[^>]*hidden inert aria-hidden="true"/);
  const f = await welcomeFixture();
  assert.equal(f.element("map").hidden, true);
  assert.equal(f.element("welcome-letter").hidden, true);
  f.events.get("navidad:intro-terminada")();
  assert.equal(f.element("welcome-letter").hidden, false);
  assert.equal(f.element("map").hidden, true);
  assert.equal(f.focused, "welcome-open");
  f.element("welcome-open").click();
  assert.equal(f.element("letter-dialog").open, true);
  assert.equal(f.element("map").hidden, true);
  f.element("letter-continue").click();
  assert.equal(f.element("map").hidden, false);
  assert.equal(f.element("map").inert, false);
  assert.equal(f.element("welcome-letter").hidden, true);
  assert.equal(f.document.body.dataset.scene, "map");
  f.element("open-letter").click();
  f.element("close-letter").click();
  assert.equal(f.element("map").hidden, false);
  assert.equal(f.focused, "open-letter");
});
test("Si se omite la animación por movimiento reducido, la bienvenida sigue disponible", async () => {
  const f = await welcomeFixture("letter");
  assert.equal(f.element("welcome-letter").hidden, false);
  assert.equal(f.element("map").hidden, true);
  f.element("welcome-open").click();
  f.element("letter-dialog").close();
  assert.equal(f.document.body.style.overflow, "");
  assert.equal(f.element("map").hidden, false);
});
