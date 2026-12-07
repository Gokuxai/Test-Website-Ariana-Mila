/* =========================================================
   Крутой сайт для двух молодых мамочек — «Яблочный спас»
   Interactions: gallery, combos, color constructor, PNG export
   ========================================================= */
(function () {
  "use strict";

  const COLORS = (window.YARN_DATA && window.YARN_DATA.colors) || [];
  const BRANDS = (window.YARN_DATA && window.YARN_DATA.brands) || [];
  const colorIndex = new Map(COLORS.map((c) => [c.line + "/" + c.article, c]));
  const brandIndex = new Map(BRANDS.map((b) => [b.id, b]));

  const ZONES = [
    { key: "bg", title: "Фон", css: "--mk-bg", shadeCss: "--mk-outline", shadeMix: 0.3 },
    { key: "apple", title: "Яблочки", css: "--mk-apple" },
    { key: "shine", title: "Блики на яблочках", css: "--mk-shine" },
    { key: "leaves", title: "Листики", css: "--mk-leaves" },
    { key: "ruffle", title: "Рюша", css: "--mk-ruffle", shadeCss: "--mk-ruffle-line", shadeMix: 0.3 }
  ];

  const DEFAULT_STATE = {
    bg: "svetlana/964",
    apple: "svetlana/670",
    shine: "svetlana/964",
    leaves: "svetlana/345",
    ruffle: "artisan/55"
  };

  const COMBOS = [
    { bg: "svetlana/964", apple: "svetlana/670", shine: "svetlana/964", leaves: "svetlana/345" },
    { bg: "svetlana/27", apple: "svetlana/670", shine: "svetlana/964", leaves: "svetlana/345" },
    { bg: "svetlana/70015", apple: "svetlana/670", shine: "svetlana/964", leaves: "svetlana/345", ruffle: "artisan/1" },
    { bg: "wooltime/1", apple: "wooltime/423", shine: "wooltime/1", leaves: "wooltime/240", ruffle: "artisan/1" },
    { bg: "svetlana/79", apple: "svetlana/10968", shine: "svetlana/964", leaves: "svetlana/70015" },
    { bg: "svetlana/10", apple: "svetlana/345", shine: "svetlana/964", leaves: "svetlana/42" }
  ];

  const CONSTRUCTOR_BRANDS = ["svetlana", "madrid", "artisan", "comfort", "wooltime", "forza", "nord", "fabel"];

  const state = Object.assign({}, DEFAULT_STATE);
  let ruffleVisible = true;
  let activeZone = null;
  let lastFocused = null;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const template = $("#mittsTemplate");
  const mainPreview = $("#mainPreview");
  const zoneList = $("#zoneList");
  const comboRail = $("#comboRail");
  const palette = $("#palette");
  const paletteList = $("#paletteList");
  const paletteSearch = $("#paletteSearch");
  const paletteCurrent = $("#paletteCurrent");
  const paletteTitle = $("#paletteTitle");
  const toastEl = $("#toast");

  let toastTimer = null;

  /* ---------- Helpers ---------- */

  function colorOf(id) {
    return colorIndex.get(id) || null;
  }

  function yarnLabel(id) {
    const color = colorOf(id);
    if (!color) return { hex: "#d8c7ad", brand: "Пряжа", article: "" };
    const brand = brandIndex.get(color.line);
    return {
      hex: color.value,
      brand: brand ? brand.title : color.line,
      article: color.article,
      name: color.name || ""
    };
  }

  function shade(hex, amount) {
    const clean = String(hex).replace("#", "");
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
    const num = parseInt(full, 16);
    if (Number.isNaN(num)) return hex;
    const r = Math.round(((num >> 16) & 255) * (1 - amount));
    const g = Math.round(((num >> 8) & 255) * (1 - amount));
    const b = Math.round((num & 255) * (1 - amount));
    return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
  }

  function applyPalette(target, combo, showRuffle) {
    const bg = yarnLabel(combo.bg);
    const apple = yarnLabel(combo.apple);
    const shine = yarnLabel(combo.shine);
    const leaves = yarnLabel(combo.leaves);
    const ruffle = yarnLabel(combo.ruffle || DEFAULT_STATE.ruffle);

    target.style.setProperty("--mk-bg", bg.hex);
    target.style.setProperty("--mk-apple", apple.hex);
    target.style.setProperty("--mk-shine", shine.hex);
    target.style.setProperty("--mk-leaves", leaves.hex);
    target.style.setProperty("--mk-ruffle", ruffle.hex);
    target.style.setProperty("--mk-outline", shade(bg.hex, 0.3));
    target.style.setProperty("--mk-ruffle-line", shade(ruffle.hex, 0.3));
    target.style.setProperty("--mk-ruffle-display", showRuffle ? "inline" : "none");
  }

  function makePreview(combo, showRuffle) {
    const holder = document.createElement("div");
    holder.className = "mitts-preview";
    if (template && template.content) {
      const node = template.content.firstElementChild.cloneNode(true);
      if (node) holder.appendChild(node);
    }
    applyPalette(holder, combo, showRuffle);
    return holder;
  }

  function setMainPreview() {
    mainPreview.innerHTML = "";
    const node = template.content.firstElementChild.cloneNode(true);
    mainPreview.appendChild(node);
    applyPalette(mainPreview, state, ruffleVisible);
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove("is-visible"), 3400);
  }

  /* ---------- Gallery ---------- */

  const track = $("#galleryTrack");
  const thumbs = $$("#galleryThumbs .album__thumb");
  const countEl = $("#galleryCount");
  let slideCount = track ? track.children.length : 0;
  let currentSlide = 0;
  let scrollTick = null;

  function goToSlide(index) {
    if (!track || !slideCount) return;
    const next = Math.max(0, Math.min(slideCount - 1, index));
    track.scrollTo({ left: next * track.clientWidth, behavior: "smooth" });
  }

  function syncGallery() {
    if (!track) return;
    const index = Math.max(0, Math.min(slideCount - 1, Math.round(track.scrollLeft / Math.max(1, track.clientWidth))));
    currentSlide = index;
    if (countEl) countEl.textContent = index + 1 + " / " + slideCount;
    thumbs.forEach((thumb, i) => {
      const active = i === index;
      thumb.classList.toggle("is-active", active);
      thumb.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  if (track) {
    track.addEventListener("scroll", () => {
      window.clearTimeout(scrollTick);
      scrollTick = window.setTimeout(syncGallery, 70);
    }, { passive: true });
    track.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); goToSlide(currentSlide + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); goToSlide(currentSlide - 1); }
    });
    $$("[data-gallery-prev]").forEach((btn) => btn.addEventListener("click", () => goToSlide(currentSlide - 1)));
    $$("[data-gallery-next]").forEach((btn) => btn.addEventListener("click", () => goToSlide(currentSlide + 1)));
    thumbs.forEach((thumb, i) => thumb.addEventListener("click", () => goToSlide(i)));
    syncGallery();
  }

  /* ---------- Combos ---------- */

  function comboColorRows(combo) {
    const keys = ["bg", "apple", "shine", "leaves"];
    if (combo.ruffle) keys.push("ruffle");
    return keys.map((key) => {
      const yarn = yarnLabel(combo[key]);
      return '<span class="combo-color">' +
        '<span class="combo-color__dot" style="background:' + yarn.hex + '"></span>' +
        '<span class="combo-color__text">' + yarn.brand + " <b>№ " + yarn.article + "</b></span>" +
        "</span>";
    }).join("");
  }

  function renderCombos() {
    if (!comboRail) return;
    comboRail.innerHTML = "";
    COMBOS.forEach((combo) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "combo-card";

      const sr = document.createElement("span");
      sr.className = "sr-only";
      sr.textContent = "Применить сочетание в конструктор: ";

      const previewWrap = document.createElement("span");
      previewWrap.className = "combo-card__preview";
      previewWrap.appendChild(makePreview(combo, true));

      const colors = document.createElement("span");
      colors.className = "combo-card__colors";
      colors.innerHTML = comboColorRows(combo);

      card.appendChild(sr);
      card.appendChild(previewWrap);
      card.appendChild(colors);
      card.addEventListener("click", () => applyCombo(combo, card));
      comboRail.appendChild(card);
    });
    updateComboArrows();
  }

  function applyCombo(combo, card) {
    ZONES.forEach((zone) => {
      if (combo[zone.key]) state[zone.key] = combo[zone.key];
    });
    if (!combo.ruffle) state.ruffle = DEFAULT_STATE.ruffle;
    ruffleVisible = true;
    const toggle = $("#ruffleToggle");
    if (toggle) toggle.checked = true;
    setMainPreview();
    renderZones();
    card.classList.remove("is-flash");
    void card.offsetWidth;
    card.classList.add("is-flash");
    const target = $("#konstruktor");
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    showToast("Сочетание перенесено в конструктор — меняйте цвета дальше");
  }

  const comboPrev = $("[data-combo-prev]");
  const comboNext = $("[data-combo-next]");

  function updateComboArrows() {
    if (!comboRail) return;
    const max = comboRail.scrollWidth - comboRail.clientWidth - 2;
    if (comboPrev) comboPrev.disabled = comboRail.scrollLeft <= 2;
    if (comboNext) comboNext.disabled = comboRail.scrollLeft >= max;
  }

  if (comboRail) {
    comboRail.addEventListener("scroll", updateComboArrows, { passive: true });
    window.addEventListener("resize", updateComboArrows);
    if (comboPrev) comboPrev.addEventListener("click", () => comboRail.scrollBy({ left: -comboRail.clientWidth * 0.8, behavior: "smooth" }));
    if (comboNext) comboNext.addEventListener("click", () => comboRail.scrollBy({ left: comboRail.clientWidth * 0.8, behavior: "smooth" }));
  }

  /* ---------- Zone list ---------- */

  function renderZones() {
    if (!zoneList) return;
    zoneList.innerHTML = "";
    ZONES.forEach((zone) => {
      const yarn = yarnLabel(state[zone.key]);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "zone";
      btn.innerHTML =
        '<span class="zone__swatch" style="background:' + yarn.hex + '"></span>' +
        '<span class="zone__body">' +
          '<span class="zone__name">' + zone.title + "</span>" +
          '<span class="zone__yarn">' + yarn.brand + (yarn.article ? " · № " + yarn.article : "") + "</span>" +
        "</span>" +
        '<span class="zone__action">Изменить</span>';
      btn.addEventListener("click", () => openPalette(zone.key, btn));
      zoneList.appendChild(btn);
    });
  }

  /* ---------- Palette drawer ---------- */

  function renderPalette(query) {
    if (!paletteList) return;
    const q = (query || "").trim().toLowerCase();
    const selected = activeZone ? state[activeZone] : null;
    let total = 0;
    let html = "";

    CONSTRUCTOR_BRANDS.forEach((brandId) => {
      const brand = brandIndex.get(brandId);
      if (!brand) return;
      const colors = COLORS.filter((c) => {
        if (c.line !== brandId) return false;
        if (!q) return true;
        return c.article.toLowerCase().includes(q) ||
          (c.name || "").toLowerCase().includes(q) ||
          brand.title.toLowerCase().includes(q);
      });
      if (!colors.length) return;
      total += colors.length;
      html += '<section class="palette__brand">' +
        "<h3>" + brand.title + "</h3>" +
        "<p>" + brand.spec + "</p></section>" +
        '<div class="swatches">' +
        colors.map((c) => {
          const id = c.line + "/" + c.article;
          const isSelected = id === selected;
          const label = "№ " + c.article + (c.name ? " · " + c.name : "") + " — " + brand.title;
          return '<button type="button" class="swatch" style="background:' + c.value + '" ' +
            'data-color="' + id + '" aria-pressed="' + (isSelected ? "true" : "false") + '" ' +
            'aria-label="' + escapeAttr(label) + '" title="' + escapeAttr(label) + '"></button>';
        }).join("") +
        "</div>";
    });

    if (!total) {
      paletteList.innerHTML = '<p class="palette__empty">Ничего не нашлось. Попробуйте другой номер или название.</p>';
      return;
    }

    paletteList.innerHTML = html;
    $$(".swatch", paletteList).forEach((sw) => {
      sw.addEventListener("click", () => {
        const id = sw.getAttribute("data-color");
        if (!activeZone || !id) return;
        const zoneKey = activeZone;
        state[activeZone] = id;
        setMainPreview();
        closePalette(false);
        renderZones();
        const zoneIndex = ZONES.findIndex((z) => z.key === zoneKey);
        const nextZone = zoneList.querySelectorAll(".zone")[zoneIndex];
        if (nextZone) nextZone.focus({ preventScroll: true });
        const yarn = yarnLabel(id);
        showToast(zoneTitle(zoneKey) + ": " + yarn.brand + " № " + yarn.article);
      });
    });
  }

  function zoneTitle(key) {
    const zone = ZONES.find((z) => z.key === key);
    return zone ? zone.title : "Цвет";
  }

  function updatePaletteCurrent() {
    if (!paletteCurrent || !activeZone) return;
    const yarn = yarnLabel(state[activeZone]);
    paletteCurrent.innerHTML = "Сейчас: <b>" + yarn.brand + "</b>" +
      (yarn.article ? " · № " + yarn.article : "") +
      (yarn.name ? " · " + yarn.name : "") +
      ' <span style="color:' + yarn.hex + '">■</span>';
  }

  function openPalette(zoneKey, trigger) {
    if (!palette) return;
    activeZone = zoneKey;
    lastFocused = trigger || document.activeElement;
    paletteTitle.textContent = "Цвет: " + zoneTitle(zoneKey).toLowerCase();
    updatePaletteCurrent();
    paletteSearch.value = "";
    renderPalette("");
    palette.hidden = false;
    document.body.style.overflow = "hidden";
    window.setTimeout(() => paletteSearch.focus(), 60);
  }

  function closePalette(restoreFocus) {
    if (!palette || palette.hidden) return;
    palette.hidden = true;
    document.body.style.overflow = "";
    activeZone = null;
    if (restoreFocus !== false && lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
  }

  $$("[data-palette-close]").forEach((el) => el.addEventListener("click", closePalette));
  if (paletteSearch) paletteSearch.addEventListener("input", () => renderPalette(paletteSearch.value));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!palette.hidden) closePalette();
      closeMobileNav();
    }
  });

  function escapeAttr(value) {
    return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  /* ---------- Ruffle toggle ---------- */

  const ruffleToggle = $("#ruffleToggle");
  if (ruffleToggle) {
    ruffleToggle.addEventListener("change", () => {
      ruffleVisible = ruffleToggle.checked;
      applyPalette(mainPreview, state, ruffleVisible);
    });
  }

  /* ---------- PNG download ---------- */

  function roundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, r);
    } else {
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = String(text).split(" ");
    let line = "";
    let curY = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, curY);
        line = words[i];
        curY += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, curY);
    return curY + lineHeight;
  }

  function svgWithInlineColors() {
    const source = mainPreview.querySelector("svg");
    if (!source) throw new Error("SVG not found");
    const clone = source.cloneNode(true);
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");
    clone.setAttribute("width", "1209");
    clone.setAttribute("height", "2192");
    let markup = new XMLSerializer().serializeToString(clone);

    const bg = yarnLabel(state.bg).hex;
    const apple = yarnLabel(state.apple).hex;
    const shine = yarnLabel(state.shine).hex;
    const leaves = yarnLabel(state.leaves).hex;
    const ruffle = yarnLabel(state.ruffle).hex;

    markup = markup
      .replace(/var\(--mk-bg,\s*[^)]+\)/g, bg)
      .replace(/var\(--mk-apple,\s*[^)]+\)/g, apple)
      .replace(/var\(--mk-shine,\s*[^)]+\)/g, shine)
      .replace(/var\(--mk-leaves,\s*[^)]+\)/g, leaves)
      .replace(/var\(--mk-ruffle,\s*[^)]+\)/g, ruffle)
      .replace(/var\(--mk-outline,\s*[^)]+\)/g, shade(bg, 0.3))
      .replace(/var\(--mk-ruffle-line,\s*[^)]+\)/g, shade(ruffle, 0.3))
      .replace(/var\(--mk-ruffle-display,\s*[^)]+\)/g, ruffleVisible ? "inline" : "none");
    return markup;
  }

  async function downloadPng() {
    const btn = $("#downloadBtn");
    const prevText = btn ? btn.innerHTML : "";
    try {
      if (btn) { btn.disabled = true; btn.textContent = "Собираем картинку…"; }
      if (document.fonts && document.fonts.ready) {
        try { await document.fonts.ready; } catch (_) {}
      }

      const markup = svgWithInlineColors();
      const blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.decoding = "async";
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error("SVG load failed"));
        img.src = url;
      });

      const W = 1500;
      const H = 2100;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");

      ctx.fillStyle = "#f4e6cf";
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "#fbf4e6";
      roundedRect(ctx, 36, 36, W - 72, H - 72, 34);
      ctx.fill();

      ctx.strokeStyle = "rgba(221,202,174,.9)";
      ctx.lineWidth = 2;
      ctx.setLineDash([9, 8]);
      roundedRect(ctx, 58, 58, W - 116, H - 116, 26);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#c0432d";
      ctx.font = '600 26px "Caveat", cursive';
      ctx.fillText("Крутой сайт для двух молодых мамочек", 96, 122);

      ctx.fillStyle = "#2c211b";
      ctx.font = '400 46px "Prata", Georgia, serif';
      const titleEnd = wrapText(ctx, "Митенки «Яблочный спас»", 96, 196, 520, 58);

      ctx.fillStyle = "#8a7562";
      ctx.font = '500 18px "Manrope", sans-serif';
      ctx.fillText("Дизайн из конструктора", 96, titleEnd + 4);

      const imgW = 760;
      const imgH = Math.round((imgW / 1209) * 2192);
      const imgX = 92;
      const imgY = 340;
      ctx.save();
      ctx.shadowColor = "rgba(60,35,20,.22)";
      ctx.shadowBlur = 38;
      ctx.shadowOffsetY = 18;
      ctx.fillStyle = "#fffdf7";
      roundedRect(ctx, imgX - 20, imgY - 20, imgW + 40, imgH + 40, 26);
      ctx.fill();
      ctx.restore();
      ctx.drawImage(img, imgX, imgY, imgW, imgH);

      const panelX = 920;
      const panelY = 340;
      ctx.fillStyle = "#2c211b";
      ctx.font = '400 30px "Prata", Georgia, serif';
      ctx.fillText("Цвета и пряжа", panelX, panelY);

      const zones = ZONES.filter((z) => z.key !== "ruffle" || ruffleVisible);
      let y = panelY + 76;
      zones.forEach((zone) => {
        const yarn = yarnLabel(state[zone.key]);
        ctx.fillStyle = yarn.hex;
        roundedRect(ctx, panelX, y - 28, 44, 44, 10);
        ctx.fill();
        ctx.strokeStyle = "rgba(44,33,27,.22)";
        ctx.lineWidth = 1;
        roundedRect(ctx, panelX, y - 28, 44, 44, 10);
        ctx.stroke();

        ctx.fillStyle = "#2c211b";
        ctx.font = '700 21px "Manrope", sans-serif';
        ctx.fillText(zone.title, panelX + 64, y - 2);

        ctx.fillStyle = "#5f4c3f";
        ctx.font = '500 16px "Manrope", sans-serif';
        ctx.fillText(yarn.brand, panelX + 64, y + 22);

        ctx.fillStyle = "#8a7562";
        ctx.font = '500 15px "Manrope", sans-serif';
        ctx.fillText("№ " + yarn.article + (yarn.name ? " · " + yarn.name : ""), panelX + 64, y + 44);
        y += 118;
      });

      ctx.fillStyle = "#8a7562";
      ctx.font = '500 15px "Manrope", sans-serif';
      wrapText(ctx, "На вязание выбор цвета не влияет: описание одинаковое для любых оттенков.", panelX, y + 14, 480, 24);

      ctx.strokeStyle = "rgba(221,202,174,.9)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(96, H - 132);
      ctx.lineTo(W - 96, H - 132);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#5f4c3f";
      ctx.font = '500 17px "Manrope", sans-serif';
      ctx.fillText("Митенки «Яблочный спас» · мастер-класс по вязанию", 96, H - 86);
      ctx.textAlign = "right";
      ctx.fillStyle = "#c0432d";
      ctx.font = '600 24px "Caveat", cursive';
      ctx.fillText("крутой сайт для двух молодых мамочек", W - 96, H - 86);
      ctx.textAlign = "left";

      URL.revokeObjectURL(url);

      const dataUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = "mittens-yablochny-spas.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast("Картинка сохранена: mittens-yablochny-spas.png");
    } catch (err) {
      console.error(err);
      showToast("Не получилось собрать PNG. Попробуйте ещё раз или сделайте скриншот.");
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = prevText; }
    }
  }

  const downloadBtn = $("#downloadBtn");
  if (downloadBtn) downloadBtn.addEventListener("click", downloadPng);

  /* ---------- Buy form ---------- */

  const buyForm = $("#buyForm");
  const emailInput = $("#email");
  const agreeInput = $("#agree");
  const buySubmit = $("#buySubmit");
  const emailError = $("#emailError");
  const demoNote = $("#demoNote");

  function validateForm() {
    if (!emailInput || !agreeInput || !buySubmit) return false;
    const emailOk = emailInput.value.trim().length > 0 && emailInput.validity.valid;
    const ok = emailOk && agreeInput.checked;
    buySubmit.disabled = !ok;
    if (emailError) {
      const showError = emailInput.value.trim().length > 0 && !emailInput.validity.valid;
      emailError.hidden = !showError;
      emailInput.classList.toggle("is-invalid", showError);
    }
    return ok;
  }

  if (buyForm) {
    emailInput.addEventListener("input", validateForm);
    emailInput.addEventListener("blur", validateForm);
    agreeInput.addEventListener("change", validateForm);
    $$(".check__text a").forEach((link) => {
      link.addEventListener("click", (e) => e.stopPropagation());
    });
    buyForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!validateForm()) return;
      if (demoNote) {
        demoNote.hidden = false;
        demoNote.textContent = "Это демонстрационная копия сайта: оплата отключена. В оригинале письмо с PDF приходит на почту сразу после оплаты.";
      }
      showToast("Демо-режим: оплата отключена, файл не отправляется");
    });
  }

  /* ---------- Mobile nav ---------- */

  const navToggle = $(".nav-toggle");
  const mobileNav = $("#mobileNav");

  function closeMobileNav() {
    if (!navToggle || !mobileNav) return;
    navToggle.setAttribute("aria-expanded", "false");
    mobileNav.hidden = true;
    document.body.style.overflow = "";
  }

  if (navToggle && mobileNav) {
    navToggle.addEventListener("click", () => {
      const open = navToggle.getAttribute("aria-expanded") === "true";
      navToggle.setAttribute("aria-expanded", open ? "false" : "true");
      mobileNav.hidden = open;
    });
    $$("a", mobileNav).forEach((a) => a.addEventListener("click", closeMobileNav));
    window.addEventListener("resize", () => {
      if (window.innerWidth > 820) closeMobileNav();
    });
  }

  /* ---------- To top ---------- */

  const fab = $("#toTopFab");
  if (fab) {
    const updateFab = () => fab.classList.toggle("is-visible", window.scrollY > 700);
    window.addEventListener("scroll", updateFab, { passive: true });
    fab.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
    updateFab();
  }

  /* ---------- Reveal on scroll ---------- */

  if ("IntersectionObserver" in window) {
    const items = $$(".sec");
    items.forEach((item) => item.classList.add("reveal"));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    items.forEach((item) => io.observe(item));
  }

  /* ---------- Init ---------- */

  setMainPreview();
  renderZones();
  renderCombos();
})();
