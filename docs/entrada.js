(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const settings = window.ENTRADA || {};
  for (const [id, key] of [["gate-date", "fecha"], ["gate-title", "titulo"], ["gate-message", "mensaje"], ["gate-hint", "pista"], ["gate-signature", "firma"]]) {
    if (settings[key]) $(id).textContent = settings[key];
  }
  const input = $("magic-password");
  const feedback = $("password-feedback");
  const submit = $("unlock");
  const frame = $("map-frame");
  let unlocking = false;
  let unlockedHtml = "";
  const fromBase64 = value => Uint8Array.from(atob(value), character => character.charCodeAt(0));
  $("show-password").addEventListener("click", () => {
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    $("show-password").textContent = show ? "Ocultar" : "Mostrar";
    $("show-password").setAttribute("aria-pressed", String(show));
  });
  $("password-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (unlocking) return;
    window.NavidadVoz?.preparar();
    if (!window.crypto?.subtle) {
      feedback.textContent = "Abre el enlace seguro de la página o utiliza localhost para despertar la magia.";
      return;
    }
    if (!window.CARTA_CIFRADA) { feedback.textContent = "La carta no ha llegado todavía. Vuelve a cargar la página dentro de un momento."; return; }
    unlocking = true;
    submit.disabled = true;
    submit.textContent = "Despertando la magia…";
    feedback.textContent = "";
    input.removeAttribute("aria-invalid");
    window.NavidadAudio?.interact();
    try {
      const pack = window.CARTA_CIFRADA;
      const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(input.value.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
      const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: fromBase64(pack.salt), iterations: pack.iterations, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
      const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(pack.iv) }, key, fromBase64(pack.ciphertext));
      const content = JSON.parse(new TextDecoder().decode(plaintext));
      if (typeof content.html !== "string") throw new Error("Carta no válida");
      document.body.classList.add("is-opening");
      await new Promise(resolve => setTimeout(resolve, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 850));
      unlockedHtml = content.html;
      window.NavidadAudio?.pauseForIntro?.();
      frame.srcdoc = unlockedHtml;
      frame.hidden = false;
      $("gate").hidden = true;
      $("lock-map").hidden = false;
      document.body.classList.remove("is-opening");
      document.body.classList.add("is-unlocked");
      input.value = "";
      input.type = "password";
      $("show-password").textContent = "Mostrar";
      $("show-password").setAttribute("aria-pressed", "false");
      window.NavidadAudio?.chime();
    } catch (_) {
      document.body.classList.remove("is-opening");
      feedback.textContent = "Esa no es la palabra mágica. Inténtalo otra vez.";
      input.setAttribute("aria-invalid", "true");
      input.focus(); input.select();
    } finally {
      unlocking = false;
      submit.disabled = false;
      submit.textContent = "Romper el encantamiento";
    }
  });
  window.NavidadPresentacion = {
    repetir: async () => {
      if (!unlockedHtml || frame.hidden) return;
      const current = unlockedHtml;
      window.NavidadAudio?.pauseForIntro?.();
      window.NavidadVoz?.cancelar();
      await window.NavidadVoz?.preparar();
      if (frame.hidden || unlockedHtml !== current) return;
      frame.srcdoc = current;
    }
  };
  $("lock-map").addEventListener("click", () => {
    window.NavidadVoz?.limpiar();
    unlockedHtml = "";
    frame.removeAttribute("srcdoc");
    frame.hidden = true;
    window.NavidadAudio?.resumeAfterIntro?.();
    $("gate").hidden = false;
    $("lock-map").hidden = true;
    document.body.classList.remove("is-unlocked");
    feedback.textContent = "El mapa vuelve a guardar sus secretos.";
    input.removeAttribute("aria-invalid");
    input.focus();
  });
  frame.addEventListener("load", () => {
    if (frame.hidden || !frame.contentDocument) return;
    const target = frame.contentDocument.querySelector('body[data-scene="intro"] #intro-saltar, body[data-scene="letter"] #welcome-open, body[data-scene="map"] #map');
    if (target) {
      if (target.tagName === "MAIN") target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    }
  });
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for (let i = 0; i < 24; i++) {
      const star = document.createElement("i");
      star.style.left = `${Math.random() * 100}%`;
      star.style.top = `${10 + Math.random() * 90}%`;
      star.style.setProperty("--duration", `${6 + Math.random() * 7}s`);
      star.style.setProperty("--delay", `${-Math.random() * 10}s`);
      $("stardust").append(star);
    }
  }
})();
