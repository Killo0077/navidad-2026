import { readFile, writeFile, mkdir, cp, rm } from "node:fs/promises";
import { resolve, dirname, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createContext, runInContext } from "node:vm";
import { randomBytes, pbkdf2Sync, createCipheriv } from "node:crypto";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(root, "src");
const publicRoot = resolve(root, "public");
const privateRoot = resolve(root, "privado");
const output = resolve(root, "docs");
const iterations = 600000;
const types = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml", ".avif": "image/avif", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg" };

async function inlineFile(path) {
  if (!path) return "";
  if (/^data:(image|audio)\//i.test(path)) return path;
  if (/^(https?:|\/|\\)/i.test(path)) throw new Error("Usa fotos locales dentro de privado/assets/images/.");
  const type = types[extname(path).toLowerCase()];
  if (!type) throw new Error(`Formato no compatible: ${path}`);
  let bytes;
  for (const base of [privateRoot, publicRoot]) {
    const absolute = resolve(base, path);
    if (!absolute.startsWith(base + sep)) throw new Error("La foto debe estar dentro de assets/.");
    try { bytes = await readFile(absolute); break; }
    catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  if (!bytes) throw new Error(`No se encuentra la foto: ${path}`);
  return `data:${type};base64,${bytes.toString("base64")}`;
}

try {
  const password = (await readFile(resolve(root, ".local/clave.txt"), "utf8")).replace(/\r?\n$/, "").normalize("NFC");
  if (!password) throw new Error("Escribe tu contraseña en .local/clave.txt.");
  const context = createContext({ window: {} });
  runInContext(await readFile(resolve(privateRoot, "contenido.js"), "utf8"), context, { timeout: 1000 });
  const config = JSON.parse(JSON.stringify(context.window.NAVIDAD));
  if (!Array.isArray(config.personas) || !config.personas.length) throw new Error("Añade las personas en privado/contenido.js.");
  for (const person of config.personas) {
    person.fotoPortada = await inlineFile(person.fotoPortada);
    for (const gift of person.regalos || []) gift.foto = await inlineFile(gift.foto);
  }
  config.musica = await inlineFile(config.musica);
  config.intro = { guion: JSON.parse(await readFile(resolve(privateRoot, "guion-santa.json"), "utf8")) };
  const narration = JSON.parse(await readFile(resolve(privateRoot, "narracion.json"), "utf8"));
  config.narraciones = {};
  for (const line of narration.lineas) config.narraciones[line.texto] = await inlineFile(line.archivo);
  for (const step of config.intro.guion) {
    if (step.dice && !config.narraciones[step.dice]) throw new Error("Falta audio para una frase del guion. Genera de nuevo la narración antes de publicar.");
  }
  const css = await readFile(resolve(source, "styles.css"), "utf8");
  const app = await readFile(resolve(source, "app.js"), "utf8");
  const introCss = await readFile(resolve(source, "intro.css"), "utf8");
  const introJs = await readFile(resolve(source, "intro.js"), "utf8");
  const safeConfig = JSON.stringify(config).replaceAll("<", "\\u003c");
  let html = await readFile(resolve(source, "index.html"), "utf8");
  html = html.replace('<link rel="stylesheet" href="styles.css">', `<style>${css}</style>`);
  for (const marca of ['<link rel="stylesheet" href="intro.css">', '<script src="intro.js"></script>']) if (!html.includes(marca)) throw new Error(`Falta en src/index.html: ${marca}`);
  html = html.replace('<link rel="stylesheet" href="intro.css">', () => `<style>${introCss}</style>`);
  html = html.replace('<script src="intro.js"></script>', () => `<script>${introJs.replaceAll("</script", "<\\/script")}</script>`);
  html = html.replace('<script defer src="contenido.js"></script>', `<script>window.NAVIDAD=${safeConfig};</script>`);
  html = html.replace('<script defer src="app.js"></script>', `<script>document.addEventListener("DOMContentLoaded", () => {\n${app}\n});</script>`);
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = pbkdf2Sync(password, salt, iterations, 32, "sha256");
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify({ html }), "utf8"), cipher.final(), cipher.getAuthTag()]);
  const payload = { version: 1, algorithm: "AES-GCM", iterations, salt: salt.toString("base64"), iv: iv.toString("base64"), ciphertext: encrypted.toString("base64") };
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  await cp(publicRoot, output, { recursive: true });
  await writeFile(resolve(output, "carta-cifrada.js"), `// Carta cifrada. La contraseña no está incluida.\nwindow.CARTA_CIFRADA=${JSON.stringify(payload)};\n`);
  await writeFile(resolve(output, ".nojekyll"), "");
  console.log(`Página preparada en docs/. ${config.personas.length} cartas cifradas. Contraseña y fotos originales conservadas solo en local.`);
} catch (error) {
  console.error(error.code === "ENOENT" ? "Faltan archivos locales: comprueba los archivos privados del proyecto, el guion, el índice de narración y los MP3." : error.message);
  process.exitCode = 1;
}
