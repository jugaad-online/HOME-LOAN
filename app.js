(() => {
  "use strict";

  const form = document.getElementById("loanForm");
  if (!form) return;

  const STORAGE_KEY = form.dataset.storageKey || "uco_loan_draft";

  const num = (v) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : 0;
  };

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  function toast(msg, type) {
    let el = $("#toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast no-print";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.className = `toast no-print${type ? " " + type : ""}`;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.hidden = true; }, 2800);
  }

  function ageFrom(dob) {
    if (!dob) return "";
    const d = new Date(dob);
    if (Number.isNaN(d)) return "";
    const t = new Date();
    let a = t.getFullYear() - d.getFullYear();
    const m = t.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && t.getDate() < d.getDate())) a--;
    return a >= 0 ? a : "";
  }

  $$("[data-age-for]").forEach((ageEl) => {
    const dob = document.getElementById(ageEl.dataset.ageFor);
    if (!dob) return;
    const sync = () => { ageEl.value = ageFrom(dob.value); };
    dob.addEventListener("input", sync);
    dob.addEventListener("change", sync);
  });

  $$(".photo-box input[type=file]").forEach((input) => {
    input.addEventListener("change", () => {
      const file = input.files && input.files[0];
      const box = input.closest(".photo-box");
      let img = box.querySelector("img");
      if (!img) {
        img = document.createElement("img");
        img.alt = "";
        box.appendChild(img);
      }
      const caption = box.querySelector("span");
      if (!file) {
        img.remove();
        if (caption) caption.hidden = false;
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        img.src = reader.result;
        if (caption) caption.hidden = true;
      };
      reader.readAsDataURL(file);
    });
  });

  function calcPerson(prefix) {
    const A = num(form.elements[`${prefix}_incA`]?.value);
    const B = num(form.elements[`${prefix}_incB`]?.value);
    const D = num(form.elements[`${prefix}_incD`]?.value);
    const C = A + B;
    const E = C - D;
    if (form.elements[`${prefix}_incC`]) form.elements[`${prefix}_incC`].value = C ? C.toFixed(2) : "";
    if (form.elements[`${prefix}_incE`]) form.elements[`${prefix}_incE`].value = (A || B || D) ? E.toFixed(2) : "";
  }

  function calcIncome() {
    calcPerson("app");
    calcPerson("co");
  }

  $$("[data-income]").forEach((el) => el.addEventListener("input", calcIncome));

  function calcFunds() {
    let sum = 0;
    for (let i = 1; i <= 10; i++) sum += num(form.elements[`req_${i}`]?.value);
    const spent = num(form.elements.req_11?.value);
    const A = sum - spent;
    if (form.elements.req_totalA) form.elements.req_totalA.value = (sum || spent) ? A.toFixed(2) : "";

    let src = 0;
    for (let i = 1; i <= 5; i++) src += num(form.elements[`src_${i}`]?.value);
    if (form.elements.src_totalB) form.elements.src_totalB.value = src ? src.toFixed(2) : "";

    const note = $("#fundsNote");
    if (!note) return;
    if (!sum && !spent && !src) {
      note.textContent = "";
      note.className = "note-line";
      return;
    }
    if (Math.abs(A - src) < 0.01) {
      note.textContent = "A (Requirement) matches B (Sources).";
      note.className = "note-line match";
    } else {
      note.textContent = `A (₹${A.toLocaleString("en-IN")}) ≠ B (₹${src.toLocaleString("en-IN")})`;
      note.className = "note-line mismatch";
    }
  }

  $$("[data-fund]").forEach((el) => el.addEventListener("input", calcFunds));

  const loanAmt = form.elements.loanAmount;
  const src5 = form.elements.src_5;
  loanAmt?.addEventListener("input", () => {
    if (src5 && (!src5.value || src5.dataset.auto === "1")) {
      src5.value = loanAmt.value;
      src5.dataset.auto = "1";
      calcFunds();
    }
  });
  src5?.addEventListener("input", () => { src5.dataset.auto = "0"; });

  $$("input.upper, input[name*='Name'], input[name*='pan']").forEach((el) => {
    el.addEventListener("blur", () => {
      if (el.type === "text") el.value = el.value.toUpperCase();
    });
  });

  function serialize() {
    const data = {};
    const fd = new FormData(form);
    for (const [k, v] of fd.entries()) {
      if (Object.prototype.hasOwnProperty.call(data, k)) {
        data[k] = [].concat(data[k], v);
      } else {
        data[k] = v;
      }
    }
    $$(".photo-box img").forEach((img, i) => {
      if (img.src) data[`_photo${i}`] = img.src;
    });
    data._savedAt = new Date().toISOString();
    return data;
  }

  function fill(data) {
    if (!data) return;
    $$('input[type=radio], input[type=checkbox]', form).forEach((el) => { el.checked = false; });

    Object.keys(data).forEach((key) => {
      if (key.startsWith("_")) return;
      const val = data[key];
      const els = form.elements[key];
      if (!els) return;

      if (typeof els.length === "number" && els[0] && (els[0].type === "radio" || els[0].type === "checkbox")) {
        const values = Array.isArray(val) ? val : [val];
        [...els].forEach((el) => { el.checked = values.includes(el.value); });
        return;
      }
      if (els.type === "checkbox") {
        els.checked = !!val;
        return;
      }
      if (els.type === "file") return;
      els.value = val;
    });

    $$(".photo-box").forEach((box, i) => {
      const src = data[`_photo${i}`];
      if (!src) return;
      let img = box.querySelector("img");
      if (!img) {
        img = document.createElement("img");
        img.alt = "";
        box.appendChild(img);
      }
      img.src = src;
      const cap = box.querySelector("span");
      if (cap) cap.hidden = true;
    });

    calcIncome();
    calcFunds();
    $$("[data-age-for]").forEach((ageEl) => {
      const dob = document.getElementById(ageEl.dataset.ageFor);
      if (dob) ageEl.value = ageFrom(dob.value);
    });
    markRequiredEmpty();
  }

  $("#btnSave")?.addEventListener("click", () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serialize()));
      toast("Draft saved.", "ok");
    } catch {
      toast("Could not save draft.", "err");
    }
  });

  $("#btnLoad")?.addEventListener("click", () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return toast("No draft found.", "err");
      fill(JSON.parse(raw));
      toast("Draft loaded.", "ok");
    } catch {
      toast("Could not load draft.", "err");
    }
  });

  $("#btnClear")?.addEventListener("click", () => {
    if (!confirm("Clear all fields?")) return;
    form.reset();
    $$(".photo-box img").forEach((img) => img.remove());
    $$(".photo-box span").forEach((s) => { s.hidden = false; });
    calcIncome();
    calcFunds();
    markRequiredEmpty();
    toast("Form cleared.");
  });

  /* ---------- only selected options ---------- */
  function syncSelectedLabels() {
    $$(".choices, .checklist", form).forEach((group) => {
      const selected = [...group.querySelectorAll("input:checked")].map((inp) => {
        const lab = inp.closest("label");
        return lab ? lab.textContent.replace(/\s+/g, " ").trim() : inp.value;
      });
      let tag = group.querySelector(":scope > .selected-value");
      if (!tag) {
        tag = document.createElement("span");
        tag.className = "selected-value";
        group.appendChild(tag);
      }
      tag.textContent = selected.length ? selected.join(", ") : "—";
    });
  }

  function syncShowWhen() {
    $$("[data-show-when]", form).forEach((el) => {
      const rule = el.dataset.showWhen || "";
      // formats: "name=Yes" or "name=Yes|Existing"
      const m = /^([^=]+)=(.+)$/.exec(rule);
      if (!m) return;
      const name = m[1].trim();
      const allowed = m[2].split("|").map((s) => s.trim());
      const els = form.elements[name];
      let current = "";
      if (!els) {
        el.hidden = true;
        return;
      }
      if (els instanceof RadioNodeList || (els.length && els[0]?.type === "radio")) {
        const checked = [...els].find((r) => r.checked);
        current = checked ? checked.value : "";
      } else if (els.type === "checkbox") {
        current = els.checked ? els.value || "on" : "";
      } else {
        current = els.value || "";
      }
      el.hidden = !allowed.includes(current);
    });
  }

  function setSelectedOnlyMode(on) {
    form.classList.toggle("form-selected-only", !!on);
    const btn = $("#btnSelectedOnly");
    if (btn) {
      btn.textContent = on ? "Show All Options" : "Selected Only";
      btn.dataset.on = on ? "1" : "0";
    }
    syncSelectedLabels();
  }

  form.addEventListener("change", () => {
    syncSelectedLabels();
    syncShowWhen();
  });
  syncSelectedLabels();
  syncShowWhen();

  $("#btnSelectedOnly")?.addEventListener("click", () => {
    const on = $("#btnSelectedOnly")?.dataset.on === "1";
    setSelectedOnlyMode(!on);
  });

  $("#btnPrint")?.addEventListener("click", () => {
    const wasOn = form.classList.contains("form-selected-only");
    setSelectedOnlyMode(true);
    const restore = () => {
      if (!wasOn) setSelectedOnlyMode(false);
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
  });

  function isRequiredFilled(el) {
    if (!el || el.disabled || el.type === "hidden") return true;
    if (el.type === "radio") {
      const group = form.elements[el.name];
      if (!group) return !!el.checked;
      if (typeof group.length === "number") return [...group].some((r) => r.checked);
      return !!group.checked;
    }
    if (el.type === "checkbox") return !!el.checked;
    if (el.type === "number") return String(el.value).trim() !== "";
    return String(el.value || "").trim() !== "";
  }

  function clearRequiredMarks() {
    $$(".required-empty", form).forEach((el) => el.classList.remove("required-empty"));
  }

  function markRequiredEmpty() {
    clearRequiredMarks();
    const seenRadios = new Set();
    $$("[required]", form).forEach((el) => {
      if (el.disabled) return;
      if (el.type === "radio") {
        if (seenRadios.has(el.name)) return;
        seenRadios.add(el.name);
        if (isRequiredFilled(el)) return;
        const group = form.elements[el.name];
        const radios = typeof group?.length === "number" ? [...group] : [el];
        const host = radios[0]?.closest(".choices") || radios[0]?.closest("td") || radios[0]?.parentElement;
        if (host) host.classList.add("required-empty");
        radios.forEach((r) => r.classList.add("required-empty"));
        return;
      }
      if (el.type === "checkbox") {
        if (isRequiredFilled(el)) return;
        el.classList.add("required-empty");
        const host = el.closest("label.accept") || el.closest("label") || el.parentElement;
        if (host) host.classList.add("required-empty");
        return;
      }
      if (!isRequiredFilled(el)) el.classList.add("required-empty");
    });
  }

  function firstRequiredEmpty() {
    return $$("[required]", form).find((el) => !isRequiredFilled(el));
  }

  form.addEventListener("input", markRequiredEmpty);
  form.addEventListener("change", markRequiredEmpty);

  $("#btnExportPdf")?.addEventListener("click", async () => {
    markRequiredEmpty();
    if (!form.checkValidity()) {
      const bad = firstRequiredEmpty();
      bad?.scrollIntoView({ behavior: "smooth", block: "center" });
      bad?.focus?.();
      toast("Please complete required fields before export.", "err");
      return;
    }
    if (!window.UcoExportFilledPdf) {
      toast("Export module not loaded.", "err");
      return;
    }
    const btn = $("#btnExportPdf");
    const scheme = form.dataset.scheme || "home";
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Exporting…";
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serialize()));
      await window.UcoExportFilledPdf.exportFilledPdf({
        form,
        scheme,
        onStatus: (m) => toast(m),
      });
      toast("Pre-filled official PDF downloaded.", "ok");
    } catch (err) {
      console.error(err);
      toast(err.message || "Export failed.", "err");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Download PDF";
      }
    }
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    markRequiredEmpty();
    if (!form.checkValidity()) {
      const bad = firstRequiredEmpty();
      bad?.scrollIntoView({ behavior: "smooth", block: "center" });
      bad?.focus?.();
      toast("Please complete required fields.", "err");
      return;
    }
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(serialize())); } catch { /* ignore */ }
    toast("Validated. Use Download PDF to save the filled form.", "ok");
  });

  const today = new Date().toISOString().slice(0, 10);
  $$("[data-today]").forEach((el) => { if (!el.value) el.value = today; });

  calcIncome();
  calcFunds();
  markRequiredEmpty();

  /* ---------- A4 fit preview ---------- */
  function mmToPx(mm) {
    const probe = document.createElement("div");
    probe.style.cssText = "position:absolute;visibility:hidden;height:" + mm + "mm";
    document.body.appendChild(probe);
    const px = probe.getBoundingClientRect().height;
    probe.remove();
    return px || mm * (96 / 25.4);
  }

  function ensurePreviewOverlay() {
    let overlay = document.getElementById("previewOverlay");
    if (overlay) return overlay;
    overlay = document.createElement("div");
    overlay.id = "previewOverlay";
    overlay.className = "preview-overlay no-print";
    overlay.hidden = true;
    overlay.innerHTML = `
      <div class="preview-bar">
        <div>
          <strong>A4 Preview</strong>
          <span class="fit-summary" id="previewFitSummary">Checking fit…</span>
        </div>
        <div class="preview-actions">
          <button type="button" class="btn" id="btnPreviewPrint">Print</button>
          <button type="button" class="btn btn-accent" id="btnPreviewClose">Close</button>
        </div>
      </div>
      <p class="preview-hint">Shows only selected radios / dropdowns. Dashed box = A4 (297mm). Green = fits. Red = overflows.</p>
      <div class="preview-stage" id="previewStage"></div>
    `;
    document.body.appendChild(overlay);
    overlay.querySelector("#btnPreviewClose").addEventListener("click", closePreview);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closePreview();
    });
    overlay.querySelector("#btnPreviewPrint").addEventListener("click", () => {
      closePreview();
      setTimeout(() => $("#btnPrint")?.click(), 50);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !overlay.hidden) closePreview();
    });
    return overlay;
  }

  function openPreview() {
    try {
      _openPreview();
    } catch (err) {
      console.error(err);
      toast("Preview failed: " + (err.message || err), "err");
    }
  }

  function _openPreview() {
    const overlay = ensurePreviewOverlay();
    const stage = overlay.querySelector("#previewStage");
    const summary = overlay.querySelector("#previewFitSummary");
    stage.innerHTML = "";

    const pages = [...form.querySelectorAll(".a4-page")];
    if (!pages.length) {
      toast("No A4 pages found to preview.", "err");
      return;
    }

    const a4H = mmToPx(297);
    let fitCount = 0;
    let overflowCount = 0;

    function applySelectedOnly(sourcePage, clone) {
      clone.classList.add("form-selected-only", "preview-selected-only");

      // Sync radio/checkbox checked state from live form page → clone
      const srcInputs = sourcePage.querySelectorAll('input[type="radio"], input[type="checkbox"]');
      const cloneInputs = clone.querySelectorAll('input[type="radio"], input[type="checkbox"]');
      srcInputs.forEach((src, i) => {
        const dst = cloneInputs[i];
        if (!dst) return;
        dst.checked = !!src.checked;
        if (src.checked) dst.setAttribute("checked", "checked");
        else dst.removeAttribute("checked");
      });

      // Hide unselected radio/checkbox labels — keep only selected
      clone.querySelectorAll(".choices label, .checklist label").forEach((lab) => {
        const inp = lab.querySelector('input[type="radio"], input[type="checkbox"]');
        if (!inp) return;
        if (!inp.checked) {
          lab.style.display = "none";
        } else {
          lab.style.display = "inline-flex";
          lab.style.fontWeight = "700";
        }
      });

      // Dropdowns: show only selected option as bold text
      const srcSelects = sourcePage.querySelectorAll("select");
      const cloneSelects = [...clone.querySelectorAll("select")];
      srcSelects.forEach((src, i) => {
        const dst = cloneSelects[i];
        if (!dst) return;
        const text = src.options[src.selectedIndex]
          ? src.options[src.selectedIndex].text
          : (src.value || "—");
        const span = document.createElement("span");
        span.className = "preview-selected-text";
        span.textContent = text;
        dst.replaceWith(span);
      });

      // Text/number fields: copy live values into clone
      const srcFields = sourcePage.querySelectorAll('input:not([type="radio"]):not([type="checkbox"]):not([type="file"]), textarea');
      const cloneFields = clone.querySelectorAll('input:not([type="radio"]):not([type="checkbox"]):not([type="file"]), textarea');
      srcFields.forEach((src, i) => {
        const dst = cloneFields[i];
        if (!dst) return;
        dst.value = src.value;
        if (dst.tagName === "TEXTAREA") dst.textContent = src.value;
        else dst.setAttribute("value", src.value);
      });

      clone.querySelectorAll("input, textarea, button").forEach((el) => {
        el.disabled = true;
        if (el.type === "file") el.remove();
      });
    }

    pages.forEach((page, idx) => {
      const wrap = document.createElement("div");
      wrap.className = "preview-page-wrap";

      const clone = page.cloneNode(true);
      clone.style.height = "auto";
      clone.style.minHeight = "0";
      clone.style.maxHeight = "none";
      clone.style.overflow = "visible";
      applySelectedOnly(page, clone);

      // Measure fit using selected-only clone
      stage.appendChild(wrap);
      wrap.appendChild(clone);
      const contentH = clone.scrollHeight;
      const fits = contentH <= a4H + 2;
      if (fits) fitCount += 1;
      else overflowCount += 1;
      wrap.classList.add(fits ? "fits" : "overflows");

      const badge = document.createElement("div");
      badge.className = "preview-badge";
      const overMm = Math.max(0, ((contentH - a4H) * 25.4) / 96);
      badge.textContent = fits
        ? `Page ${idx + 1}: Fits A4`
        : `Page ${idx + 1}: Overflow +${overMm.toFixed(1)}mm`;

      const frame = document.createElement("div");
      frame.className = "a4-fit-frame";
      frame.title = "A4 page boundary (210×297mm)";

      wrap.insertBefore(badge, clone);
      wrap.insertBefore(frame, clone);
    });

    summary.className = "fit-summary " + (overflowCount ? "bad" : "ok");
    summary.textContent = overflowCount
      ? `${fitCount} fit · ${overflowCount} overflow — tighten content on red pages`
      : `All ${fitCount} page(s) fit on A4`;

    overlay.hidden = false;
    overlay.style.display = "flex";
    document.body.style.overflow = "hidden";
    toast(overflowCount ? "Preview: some pages overflow A4." : "Preview: all pages fit A4.", overflowCount ? "err" : "ok");
  }

  function closePreview() {
    const overlay = document.getElementById("previewOverlay");
    if (!overlay) return;
    overlay.hidden = true;
    overlay.style.display = "none";
    document.body.style.overflow = "";
  }

  $("#btnPreview")?.addEventListener("click", (e) => {
    e.preventDefault();
    openPreview();
  });
})();




