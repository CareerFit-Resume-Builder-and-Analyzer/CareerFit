document.addEventListener("DOMContentLoaded", async () => {

  // ----------------------------------
  // 1. ELEMENT REFERENCES
  // ----------------------------------

  const elements = {
    name: document.getElementById("extractedName"),
    profileStatus: document.getElementById("profileStatus"),

    fullName: document.getElementById("fullName"),
    email: document.getElementById("email"),
    phone: document.getElementById("phone"),
    location: document.getElementById("location"),
    linkedin: document.getElementById("linkedin"),
    github: document.getElementById("github"),

    summary: document.getElementById("summary"),
    skills: document.getElementById("skillsList"),

    education: document.getElementById("educationEntry"),
    project: document.getElementById("projectEntry"),
    experience: document.getElementById("experienceEntry"),

    fileName: document.getElementById("uploadedFileName"),
    fileSize: document.getElementById("uploadedFileSize"),
    detailsCount: document.getElementById("detailsCount"),

    message: document.getElementById("extractionMessage")
  };

  const continueButton = document.querySelector(".primary-button");

  let extractedData = null;

  function updateMessage(message) {
    if (elements.message) {
      elements.message.textContent = message;
    }
  }

  function setText(element, value, fallback = "Not detected") {
    if (element) {
      element.textContent = value || fallback;
    }
  }

  // ----------------------------------
  // 2. RETRIEVE PDF FROM INDEXEDDB
  // ----------------------------------

  function getUploadedPDF() {
    return new Promise((resolve, reject) => {

      const request = indexedDB.open(
        "CareerFitModifyResume",
        1
      );

      request.onerror = () => {
        reject(new Error("Unable to open resume storage."));
      };

      request.onsuccess = () => {
        const db = request.result;

        if (!db.objectStoreNames.contains("uploads")) {
          db.close();
          reject(new Error("Uploaded resume storage was not found."));
          return;
        }

        const transaction = db.transaction(
          "uploads",
          "readonly"
        );

        const store = transaction.objectStore("uploads");

        const getRequest = store.get("currentResume");

        getRequest.onsuccess = () => {
          const file = getRequest.result;
          db.close();

          if (!file) {
            reject(new Error("No uploaded resume was found. Please upload your PDF again."));
            return;
          }

          resolve(file);
        };

        getRequest.onerror = () => {
          db.close();
          reject(new Error("Unable to retrieve the uploaded resume."));
        };
      };
    });
  }

  // ----------------------------------
  // 3. EXTRACT TEXT USING PDF.JS
  // ----------------------------------

  async function extractPDFText(file) {

    if (!window.pdfjsLib) {
      throw new Error("PDF.js could not be loaded. Check your internet connection and reload the page.");
    }

    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

    const buffer = await file.arrayBuffer();

    const pdf = await pdfjsLib.getDocument({
      data: new Uint8Array(buffer)
    }).promise;

    let completeText = "";

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {

      const page = await pdf.getPage(pageNumber);

      const content = await page.getTextContent();

      const pageText = content.items
        .map(item => item.str)
        .filter(Boolean)
        .join(" ");

      completeText += pageText + "\n";
    }

    if (!completeText.trim()) {
      throw new Error("No selectable text was found. This may be a scanned PDF and require OCR.");
    }

    return completeText;
  }

  // ----------------------------------
  // 4. IDENTIFY RESUME INFORMATION
  // ----------------------------------

  function parseResume(text) {

    const lines = text
      .split(/\r?\n/)
      .flatMap(line => line.split(/\s{2,}/))
      .map(line => line.trim())
      .filter(Boolean);

    const normalized = text.replace(/\s+/g, " ");

    const emailMatch = normalized.match(
      /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
    );

    const phoneMatch = normalized.match(
      /(?:\+?\d{1,3}[\s.-]?)?(?:\d[\s.-]?){9,12}\d/
    );

    const linkedinMatch = normalized.match(
      /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/[^\s,;]+/i
    );

    const githubMatch = normalized.match(
      /(?:https?:\/\/)?(?:www\.)?github\.com\/[^\s,;]+/i
    );

    const excluded = /resume|curriculum vitae|profile|email|phone|contact|address|linkedin|github/i;

    const name = lines.find(line =>
      line.length >= 3 &&
      line.length <= 60 &&
      !excluded.test(line) &&
      !/@/.test(line) &&
      !/\d/.test(line) &&
      /^[A-Za-z][A-Za-z .'-]+$/.test(line)
    ) || "";

    const skillsDictionary = [
      "HTML", "CSS", "JavaScript", "Java", "Python",
      "C", "C++", "C#", "SQL", "React", "Angular",
      "Node.js", "Express", "MongoDB", "MySQL",
      "PostgreSQL", "Git", "GitHub", "PHP",
      "Bootstrap", "Tailwind", "Figma", "AWS",
      "Docker", "Linux", "TypeScript"
    ];

    const detectedSkills = skillsDictionary.filter(skill => {
      const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(normalized);
    });

    function getSection(sectionNames) {
      const index = lines.findIndex(line =>
        sectionNames.some(name =>
          new RegExp(`^${name}\\s*:?$`, "i").test(line)
        )
      );

      if (index === -1) return "";

      const nextSection = /^(education|experience|work experience|employment|projects|skills|technical skills|certifications|achievements|summary|objective|contact|personal information|positions of responsibility)\s*:?\s*$/i;

      return lines
        .slice(index + 1)
        .filter((line, i) => {
          if (i > 0 && nextSection.test(line)) return false;
          return true;
        })
        .join(" ")
        .trim();
    }

    const summary =
      getSection(["professional summary", "summary", "career objective", "objective"]);

    const education =
      getSection(["education", "educational qualification"]);

    const projects =
      getSection(["projects", "academic projects", "personal projects"]);

    const experience =
      getSection(["experience", "work experience", "internship", "employment history"]);

    const locationMatch = normalized.match(
      /\b([A-Z][a-z]+(?:[\s-][A-Z][a-z]+)*,\s*[A-Z][a-z]+)\b/
    );

    return {
      fullName: name,
      email: emailMatch ? emailMatch[0] : "",
      phone: phoneMatch ? phoneMatch[0].trim() : "",
      location: locationMatch ? locationMatch[0] : "",
      linkedin: linkedinMatch ? linkedinMatch[0] : "",
      github: githubMatch ? githubMatch[0] : "",
      summary,
      skills: detectedSkills,
      education,
      projects,
      experience,
      rawText: text
    };
  }

  // ----------------------------------
  // 5. DISPLAY EXTRACTED INFORMATION
  // ----------------------------------

  function displayDetails(data) {

    setText(elements.name, data.fullName);
    setText(elements.fullName, data.fullName);
    setText(elements.email, data.email);
    setText(elements.phone, data.phone);
    setText(elements.location, data.location);
    setText(elements.linkedin, data.linkedin);
    setText(elements.github, data.github);

    setText(
      elements.profileStatus,
      "Information detected from your uploaded resume"
    );

    setText(elements.summary, data.summary);

    // Skills
    if (elements.skills) {
      elements.skills.replaceChildren();

      if (data.skills.length) {
        data.skills.forEach(skill => {
          const tag = document.createElement("span");
          tag.textContent = skill;
          elements.skills.appendChild(tag);
        });
      } else {
        elements.skills.textContent = "No recognised skills detected.";
      }
    }

    // Education
    if (elements.education) {
      elements.education.replaceChildren();

      const heading = document.createElement("h3");
      heading.textContent = data.education || "No education details detected.";

      elements.education.appendChild(heading);
    }

    // Projects
    if (elements.project) {
      elements.project.replaceChildren();

      const heading = document.createElement("h3");
      heading.textContent = data.projects || "No project details detected.";

      elements.project.appendChild(heading);
    }

    // Experience
    if (elements.experience) {
      elements.experience.replaceChildren();

      const heading = document.createElement("h3");
      heading.textContent = data.experience || "No experience details detected.";

      elements.experience.appendChild(heading);
    }

    const count = [
      data.fullName,
      data.email,
      data.phone,
      data.location,
      data.linkedin,
      data.github
    ].filter(Boolean).length;

    setText(elements.detailsCount, `${count} fields`);

    updateMessage("Resume text extracted. Please review the detected information.");
  }

  // ----------------------------------
  // 6. SAVE DATA FOR PAGE 4
  // ----------------------------------

  function saveExtractedData() {

    if (!extractedData) return false;

    try {
      sessionStorage.setItem(
        "careerFitModifiedResumeData",
        JSON.stringify(extractedData)
      );

      return true;

    } catch (error) {
      console.error("Unable to save extracted details:", error);
      updateMessage("Unable to save extracted details. Please try again.");
      return false;
    }
  }

  // ----------------------------------
  // 7. MAIN EXTRACTION PROCESS
  // ----------------------------------

  try {

    updateMessage("Retrieving your uploaded resume...");

    const file = await getUploadedPDF();

    if (!(file instanceof Blob) || file.type !== "application/pdf") {
      throw new Error("The stored file is not a valid PDF. Please upload a PDF again.");
    }

    setText(elements.fileName, file.name || "Uploaded resume.pdf");
    setText(
      elements.fileSize,
      `${(file.size / 1024).toFixed(1)} KB`
    );

    updateMessage("Reading your PDF. Please wait...");

    const text = await extractPDFText(file);

    extractedData = parseResume(text);

    displayDetails(extractedData);

    saveExtractedData();

  } catch (error) {

    console.error("Resume extraction error:", error);

    updateMessage(error.message);

    if (continueButton) {
      continueButton.style.opacity = "0.5";
      continueButton.setAttribute("aria-disabled", "true");
    }
  }

  // ----------------------------------
  // 8. CONTINUE TO EDIT PAGE
  // ----------------------------------

  if (continueButton) {

    continueButton.addEventListener("click", event => {

      if (!extractedData || !saveExtractedData()) {
        event.preventDefault();
        alert("Please make sure your resume has been extracted before continuing.");
      }

    });
  }

});