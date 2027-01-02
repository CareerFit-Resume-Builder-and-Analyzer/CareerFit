/* =========================================================
   CAREERFIT - PAGE 5: TEMPLATE SELECTION

   Storage used by this page (no new storage was added):
   - sessionStorage "careerFitSelectedTemplate"  the chosen template number "1".."6"  (this page writes it)
   - localStorage   "careerfit_edit_resume_data" the edited resume from Page 4       (this page only READS it)

   Changing the template never touches the resume data.
   ========================================================= */
(function () {
  "use strict";

  const SELECTED_KEY = "careerFitSelectedTemplate";
  const RESUME_KEY = "careerfit_edit_resume_data";
  const EDIT_URL = "../edit_resume/edit_resume.html";
  const NEXT_URL = "../preview_download/preview_download.html";
  const DEFAULT_TEMPLATE = 1;

  const cards = Array.from(document.querySelectorAll(".template-card"));
  const nextButton = document.getElementById("nextButton");
  const notice = document.getElementById("pageNotice");
  const handledFrames = new WeakSet();

  let selectedTemplate = null;
  let resumeProblem = "";

  /* ---------------------------------------------------------
     1. TEMPLATE SELECTION
  --------------------------------------------------------- */
  const templateNumber = card => Number(card.dataset.template);
  const isUsable = card => !!card && !card.classList.contains("unavailable");
  const usableCards = () => cards.filter(isUsable);

  function storeTemplate(number) {
    try { sessionStorage.setItem(SELECTED_KEY, String(number)); } catch (error) { /* selection still works on screen */ }
  }

  // Returns the saved template number only when it is one of the usable templates.
  function readSavedTemplate() {
    let saved = null;
    try { saved = sessionStorage.getItem(SELECTED_KEY); } catch (error) { return null; }
    const number = Number(saved);
    return usableCards().some(card => templateNumber(card) === number) ? number : null;
  }

  function showSelection(card) {
    cards.forEach(item => {
      const isSelected = item === card;
      item.classList.toggle("selected", isSelected);
      item.setAttribute("aria-pressed", String(isSelected));

      let mark = item.querySelector(".selected-mark");
      if (!mark) {
        mark = document.createElement("span");
        mark.className = "selected-mark";
        mark.setAttribute("aria-hidden", "true");
        mark.textContent = "✓";
        item.prepend(mark);
      }
      mark.style.display = isSelected ? "grid" : "none";
    });
    selectedTemplate = templateNumber(card);
  }

  // A click, tap or key press on a card.
  function selectTemplate(card) {
    if (!isUsable(card)) return;
    showSelection(card);
    storeTemplate(selectedTemplate);
  }

  /* ---------------------------------------------------------
     2. PREVIEW FRAMES
     Same-origin previews (http/https): clicks inside the preview select the card and the
     preview can still be scrolled. When the browser blocks access to the preview
     (for example the page is opened as a file), the preview lets clicks through to the card instead.
  --------------------------------------------------------- */
  function prepareFrame(frame, card) {
    if (!frame || handledFrames.has(frame)) return;
    let previewDocument = null;
    try { previewDocument = frame.contentDocument; } catch (error) { previewDocument = null; }

    if (!previewDocument || !previewDocument.body) {
      // Not readable (still loading, or blocked). The load event will call this again.
      if (frame.dataset.ready === "true") frame.style.pointerEvents = "none";
      return;
    }
    if (previewDocument.location && previewDocument.location.href === "about:blank") return;   // initial empty document

    handledFrames.add(frame);
    const selectThisCard = () => selectTemplate(card);
    previewDocument.addEventListener("pointerdown", selectThisCard, true);
    previewDocument.addEventListener("click", selectThisCard, true);
  }

  cards.forEach(card => {
    card.addEventListener("click", () => selectTemplate(card));
    card.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectTemplate(card);
      }
    });

    const frame = card.querySelector("iframe");
    if (frame) {
      frame.addEventListener("load", () => {
        frame.dataset.ready = "true";
        prepareFrame(frame, card);
      });
      prepareFrame(frame, card);       // the frame may already have loaded
    }
  });

  /* ---------------------------------------------------------
     3. TEMPLATE FILES THAT FAIL TO LOAD
     Checked over http/https only (browsers do not allow the check for local files).
  --------------------------------------------------------- */
  function markUnavailable(card) {
    card.classList.add("unavailable");
    card.setAttribute("aria-disabled", "true");
    card.setAttribute("tabindex", "-1");
    card.classList.remove("selected");
    card.setAttribute("aria-pressed", "false");
    const mark = card.querySelector(".selected-mark");
    if (mark) mark.style.display = "none";
  }

  function checkTemplateFiles() {
    if (!/^https?:$/.test(window.location.protocol) || typeof fetch !== "function") return Promise.resolve();
    return Promise.all(cards.map(card => {
      const frame = card.querySelector("iframe");
      if (!frame) return null;
      return fetch(new URL(frame.getAttribute("src"), window.location.href), { method: "HEAD", cache: "no-store" })
        .then(response => { if (!response.ok) markUnavailable(card); })
        .catch(() => { /* a network hiccup is not proof that the file is missing */ });
    }));
  }

  /* ---------------------------------------------------------
     4. RESUME DATA (read only)
  --------------------------------------------------------- */
  function checkResume() {
    let raw = null;
    try { raw = localStorage.getItem(RESUME_KEY); }
    catch (error) { return "Your browser is blocking storage, so we cannot read your resume. Please allow site data and reload this page."; }
    if (!raw) return "We could not find your edited resume information.";
    try {
      const data = JSON.parse(raw);
      if (data && typeof data === "object" && !Array.isArray(data)) return "";
    } catch (error) { /* falls through */ }
    return "Your saved resume information could not be read.";
  }

  function showNotice(message) {
    notice.textContent = "";
    if (!message) { notice.hidden = true; return; }
    const text = document.createElement("span");
    text.textContent = message + " ";
    const link = document.createElement("a");
    link.href = EDIT_URL;
    link.textContent = "Go back to Edit Resume";
    notice.append(text, link);
    notice.hidden = false;
  }

  /* ---------------------------------------------------------
     5. PAGE STATE
  --------------------------------------------------------- */
  function refreshPage() {
    const usable = usableCards();

    // Keep a valid saved choice untouched. Only when there is none (or it is invalid / unavailable) fall back.
    const saved = readSavedTemplate();
    const wanted = saved !== null ? saved : DEFAULT_TEMPLATE;
    const card = usable.find(item => templateNumber(item) === wanted) || usable[0];
    if (card) {
      if (saved !== null) showSelection(card);       // already stored: do not write again
      else selectTemplate(card);                     // nothing valid stored: store the default once
    }

    resumeProblem = checkResume();
    let message = resumeProblem;
    if (!usable.length) message = message || "None of the resume templates could be loaded.";
    showNotice(message);
    nextButton.disabled = !!resumeProblem || !usable.length;
  }

  if (nextButton) {
    nextButton.addEventListener("click", () => {
      if (nextButton.disabled) return;
      resumeProblem = checkResume();
      if (resumeProblem) { showNotice(resumeProblem); nextButton.disabled = true; return; }   // never continue with nothing to show
      if (selectedTemplate === null) return;
      storeTemplate(selectedTemplate);
      window.location.href = NEXT_URL;
    });
  }

  // Coming back to this page (Back button / browser cache): show the saved choice and re-check the data.
  window.addEventListener("pageshow", event => { if (event.persisted) refreshPage(); });

  refreshPage();
  checkTemplateFiles().then(refreshPage);
})();
