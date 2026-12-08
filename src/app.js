(() => {
  "use strict";
  const config = window.NAVIDAD;
  const $ = id => document.getElementById(id);
  const fallbackPhoto = "assets/images/regalo.svg";
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const dialog = $("reveal-dialog");
  const flight = $("flight");
  const flip = $("flip");
  const back = $("card-back");
  const seen = new Set();
  let state = "closed";
  let source = null;
  let person = null;
  let giftIndex = 0;
  let run = 0;
  let activeAnimations = [];
  let originalOverflow = "";

  function setText(id, value) { $(id).textContent = value || ""; }
  function setPhoto(image, path, alt) {
    image.alt = alt;
    image.onerror = () => { image.onerror = null; image.src = fallbackPhoto; };
    image.src = path || fallbackPhoto;
  }
  function giftsFor(recipient) {
    return Array.isArray(recipient.regalos) && recipient.regalos.length
      ? recipient.regalos
      : [{ titulo: "Regalo sorpresa", foto: "", paquete: "", descripcion: "Una sorpresa preparada con mucho cariño." }];
  }
  document.title = config.titulo;
  setText("title", config.titulo);
  setText("salutation", config.saludo);
  setText("signature", config.firma);
  setText("date", config.fecha);
  setText("letter-message", config.mensaje);

  function cardContents(recipient, index) {
    const fragment = document.createDocumentFragment();
    const illustration = document.createElement("img");
    illustration.className = "card-illustration";
    illustration.alt = "";
    if (recipient.fotoPortada) {
      illustration.classList.add("is-portrait");
      setPhoto(illustration, recipient.fotoPortada, "");
    } else {
      illustration.src = index % 3 === 1 ? "assets/images/sobre.svg" : fallbackPhoto;
    }
    fragment.append(illustration);
    const ribbon = document.createElement("span");
    ribbon.className = "card-ribbon";
    ribbon.setAttribute("aria-hidden", "true");
    const seal = document.createElement("img");
    seal.className = "card-seal"; seal.src = "assets/images/sello.svg"; seal.alt = "";
    ribbon.append(seal); fragment.append(ribbon);
    const name = document.createElement("span");
    name.className = "card-name"; name.textContent = recipient.nombre;
    const action = document.createElement("span");
    action.className = "card-action"; action.textContent = "Revelar regalos";
    fragment.append(name, action);
    return fragment;
  }

  config.personas.forEach((recipient, index) => {
    const button = document.createElement("button");
    button.type = "button"; button.className = "family-card";
    button.dataset.person = recipient.id;
    button.setAttribute("aria-label", `Revelar los regalos de ${recipient.nombre}`);
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-controls", "reveal-dialog");
    button.append(cardContents(recipient, index));
    button.addEventListener("click", () => openCard(recipient, button));
    $("cards").append(button);
  });

  function renderGift() {
    const gifts = giftsFor(person);
    const gift = gifts[giftIndex];
    setText("gift-title", gift.titulo || "Regalo sorpresa");
    setText("gift-description", gift.descripcion);
    setPhoto($("gift-photo"), gift.foto, gift.foto ? (gift.titulo || "Tu regalo") : "Regalo envuelto con un lazo");
    $("parcel").hidden = !gift.paquete;
    setText("parcel", gift.paquete ? `Paquete ${gift.paquete}` : "");
    $("gift-navigation").hidden = gifts.length < 2;
    setText("gift-count", `${giftIndex + 1} de ${gifts.length}`);
    $("previous-gift").disabled = giftIndex === 0;
    $("next-gift").disabled = giftIndex === gifts.length - 1;
  }

  function createSparks() {
    $("reveal-sparks").replaceChildren();
    if (motion.matches) return;
    for (let i = 0; i < 32; i++) {
      const spark = document.createElement("i");
      const angle = Math.PI * 2 * i / 32;
      const radius = 130 + Math.random() * 230;
      spark.style.setProperty("--x", `${Math.cos(angle) * radius}px`);
      spark.style.setProperty("--y", `${Math.sin(angle) * radius}px`);
      spark.style.setProperty("--delay", `${1 + Math.random() * 1.5}s`);
      $("reveal-sparks").append(spark);
    }
  }
  function cancelAnimations() {
    activeAnimations.forEach(animation => animation.cancel());
    activeAnimations = [];
  }
  async function completeAnimations() {
    await Promise.all(activeAnimations.map(animation => animation.finished.catch(() => {})));
  }
  function originTransform(rect, finalRect) {
    const x = rect.left + rect.width / 2 - (finalRect.left + finalRect.width / 2);
    const y = rect.top + rect.height / 2 - (finalRect.top + finalRect.height / 2);
    return `translate(${x}px, ${y}px) scale(${rect.width / finalRect.width}, ${rect.height / finalRect.height})`;
  }
  async function openCard(recipient, button) {
    if (state !== "closed") return;
    state = "opening";
    const currentRun = ++run;
    person = recipient; source = button; giftIndex = 0;
    const rect = button.getBoundingClientRect();
    setText("reveal-heading", person.nombre);
    setText("personal-message", person.mensaje);
    renderGift();
    $("flying-front").replaceChildren(...Array.from(button.children).map(child => child.cloneNode(true)));
    const width = Math.min(470, window.innerWidth - 32);
    const height = Math.min(690, window.innerHeight - 78);
    const target = { width, height, left: (window.innerWidth - width) / 2, top: (window.innerHeight - height) / 2 };
    flight.style.width = `${width}px`; flight.style.height = `${height}px`;
    flight.style.left = `${target.left}px`; flight.style.top = `${target.top}px`;
    flight.classList.remove("is-revealed");
    flip.style.transform = "rotateY(0deg)";
    back.inert = true;
    $("flying-front").style.visibility = "visible";
    dialog.showModal();
    originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    button.classList.add("is-away");
    $("corner-close").focus({ preventScroll: true });
    setText("status", `La carta de ${person.nombre} se está abriendo.`);
    createSparks();
    music.chime();
    const duration = motion.matches ? 120 : 3000;
    activeAnimations = [
      flight.animate([
        { transform: originTransform(rect, target), offset: 0 },
        { transform: "translate(0, -22px) scale(1.035)", offset: .62 },
        { transform: "translate(0, 0) scale(1)", offset: 1 }
      ], { duration, easing: "cubic-bezier(.22,.7,.25,1)", fill: "forwards" }),
      flip.animate(motion.matches
        ? [{ transform: "rotateY(180deg)", opacity: 0 }, { transform: "rotateY(180deg)", opacity: 1 }]
        : [
          { transform: "rotateY(0deg) rotateZ(0deg)", offset: 0 },
          { transform: "rotateY(12deg) rotateZ(-5deg)", offset: .23 },
          { transform: "rotateY(180deg) rotateZ(0deg)", offset: 1 }
        ], { duration, easing: "cubic-bezier(.35,.03,.22,1)", fill: "forwards" })
    ];
    await completeAnimations();
    if (currentRun !== run) return;
    flip.style.transform = "rotateY(180deg)";
    cancelAnimations();
    $("flying-front").style.visibility = "hidden";
    back.inert = false;
    flight.classList.add("is-revealed");
    state = "open";
    if (!seen.has(person.id)) {
      seen.add(person.id);
      const mark = document.createElement("span");
      mark.className = "opened-mark"; mark.textContent = "Abierta ✧"; mark.setAttribute("aria-hidden", "true");
      button.append(mark);
    }
    setText("status", `Los regalos de ${person.nombre} ya están a la vista.`);
    $("return-to-map").focus({ preventScroll: true });
  }

  function finishClose() {
    cancelAnimations();
    flight.classList.remove("is-revealed");
    dialog.close();
    document.body.style.overflow = originalOverflow;
    if (source) { source.classList.remove("is-away"); source.focus({ preventScroll: true }); }
    state = "closed";
    setText("status", "De vuelta en el mapa de Navidad.");
  }
  async function closeCard() {
    if (state === "closed" || state === "closing") return;
    ++run;
    if (state === "opening" || motion.matches) { finishClose(); return; }
    state = "closing";
    flight.classList.remove("is-revealed");
    $("flying-front").style.visibility = "visible";
    back.inert = true;
    const target = flight.getBoundingClientRect();
    const rect = source.getBoundingClientRect();
    activeAnimations = [
      flip.animate([{ transform: "rotateY(180deg)" }, { transform: "rotateY(0deg)" }], { duration: 950, easing: "ease-in-out", fill: "forwards" }),
      flight.animate([{ transform: "translate(0, 0) scale(1)" }, { transform: originTransform(rect, target) }], { duration: 1100, easing: "cubic-bezier(.5,0,.4,1)", fill: "forwards" })
    ];
    await completeAnimations();
    finishClose();
  }
  $("return-to-map").addEventListener("click", closeCard);
  $("corner-close").addEventListener("click", closeCard);
  dialog.addEventListener("click", event => { if (event.target.dataset.dismiss === "reveal") closeCard(); });
  dialog.addEventListener("cancel", event => { event.preventDefault(); closeCard(); });
  $("previous-gift").addEventListener("click", () => { if (state === "open" && giftIndex > 0) { giftIndex--; renderGift(); } });
  $("next-gift").addEventListener("click", () => { if (state === "open" && giftIndex < giftsFor(person).length - 1) { giftIndex++; renderGift(); } });
  dialog.addEventListener("keydown", event => {
    if (state !== "open" || giftsFor(person).length < 2) return;
    if (event.key === "ArrowLeft" && giftIndex > 0) { event.preventDefault(); giftIndex--; renderGift(); }
    if (event.key === "ArrowRight" && giftIndex < giftsFor(person).length - 1) { event.preventDefault(); giftIndex++; renderGift(); }
  });
  window.addEventListener("resize", () => {
    if (state !== "closed") { ++run; finishClose(); }
  });

  const letterDialog = $("letter-dialog");
  const welcome = $("welcome-letter");
  const map = $("map");
  let letterFromWelcome = false;
  function showWelcome() {
    document.body.dataset.scene = "letter";
    map.hidden = true;
    map.inert = true;
    map.setAttribute("aria-hidden", "true");
    welcome.hidden = false;
    $("welcome-open").focus({ preventScroll: true });
  }
  function showMap() {
    document.body.dataset.scene = "map";
    welcome.hidden = true;
    map.hidden = false;
    map.inert = false;
    map.removeAttribute("aria-hidden");
    map.setAttribute("tabindex", "-1");
    map.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  document.addEventListener("navidad:intro-terminada", showWelcome);
  // La intro puede omitirse antes de DOMContentLoaded por movimiento reducido.
  if (document.body.dataset.scene === "letter") showWelcome();
  function openLetter(fromWelcome) {
    letterFromWelcome = fromWelcome;
    originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    letterDialog.showModal();
  }
  $("welcome-open").addEventListener("click", () => openLetter(true));
  $("open-letter").addEventListener("click", () => openLetter(false));
  ["close-letter", "letter-continue"].forEach(id => $(id).addEventListener("click", () => letterDialog.close()));
  letterDialog.addEventListener("close", () => {
    document.body.style.overflow = originalOverflow;
    if (letterFromWelcome) showMap();
    else $("open-letter").focus({ preventScroll: true });
  });
  letterDialog.addEventListener("click", event => {
    if (event.target !== letterDialog) return;
    const rect = letterDialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) letterDialog.close();
  });

  const sharedAudio = window.parent !== window && window.parent.NavidadAudio;
  const music = sharedAudio || new window.MagicalMusic(config.musica);
  if (sharedAudio) $("music-toggle").hidden = true;
  let musicBusy = false;
  function updateMusic() {
    $("music-toggle").setAttribute("aria-pressed", String(music.playing));
    $("music-toggle").setAttribute("aria-label", music.playing ? "Desactivar música" : "Activar música");
    setText("music-label", music.playing ? "Sonando" : "Música");
  }
  if (!sharedAudio) $("music-toggle").addEventListener("click", async () => {
    if (musicBusy) return;
    musicBusy = true;
    try { if (music.playing) music.stop(); else await music.start(); }
    catch (_) { music.stop(); setText("status", "No se ha podido reproducir la música. Puedes seguir abriendo tus regalos."); }
    finally { musicBusy = false; updateMusic(); }
  });
  if (!sharedAudio) document.addEventListener("visibilitychange", () => {
    if (document.hidden && music.playing) { music.stop(); updateMusic(); }
  });
  if (!motion.matches) {
    for (let i = 0; i < 22; i++) {
      const star = document.createElement("i"); star.className = "ambient-star";
      star.style.left = `${4 + Math.random() * 92}%`; star.style.top = `${10 + Math.random() * 85}%`;
      star.style.setProperty("--duration", `${5 + Math.random() * 6}s`);
      star.style.setProperty("--delay", `${-Math.random() * 10}s`);
      $("stars").append(star);
    }
  }
})();
