import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { webcrypto } from "node:crypto";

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
