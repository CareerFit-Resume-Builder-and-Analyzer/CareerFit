const cards = Array.from(document.querySelectorAll(".template-card"));

let selectedTemplate = 1;

function selectTemplate(card) {
  if (!card) return;

  cards.forEach((item) => {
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

  selectedTemplate = Number(card.dataset.template);

  sessionStorage.setItem(
    "careerFitSelectedTemplate",
    String(selectedTemplate)
  );
}

cards.forEach((card) => {

  card.addEventListener("click", () => selectTemplate(card));

  card.addEventListener("keydown", (event) => {

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectTemplate(card);
    }

  });

  const frame = card.querySelector("iframe");

  if (frame) {

    frame.addEventListener("load", () => {

      try {

        const previewDocument = frame.contentDocument;

        if (!previewDocument) return;

        const selectThisCard = () => selectTemplate(card);

        previewDocument.addEventListener(
          "pointerdown",
          selectThisCard,
          true
        );

        previewDocument.addEventListener(
          "click",
          selectThisCard,
          true
        );

      } catch (error) {
        // Card label and border remain selectable.
      }

    });

  }

});

const savedTemplate = Number(
  sessionStorage.getItem("careerFitSelectedTemplate")
);

const initialCard =
  cards.find(
    (card) => Number(card.dataset.template) === savedTemplate
  ) ||
  cards.find(
    (card) => Number(card.dataset.template) === 1
  );

if (initialCard) {
  selectTemplate(initialCard);
}

const nextButton = document.getElementById("nextButton");

if (nextButton) {

  nextButton.addEventListener("click", () => {

    sessionStorage.setItem(
      "careerFitSelectedTemplate",
      String(selectedTemplate)
    );

    window.location.href =
      "../preview_download/preview_download.html";

  });

}