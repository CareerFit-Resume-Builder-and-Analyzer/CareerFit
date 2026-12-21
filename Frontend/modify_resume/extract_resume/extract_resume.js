document.addEventListener("DOMContentLoaded", async () => {

  // 1. ELEMENT REFERENCES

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

  // 2. RETRIEVE PDF FROM INDEXEDDB

  function getUploadedPDF() {
    return new Promise((resolve, reject) => {

      const request = indexedDB.open("CareerFitModifyResume", 1);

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

        const transaction = db.transaction("uploads", "readonly");
        const store = transaction.objectStore("uploads");
        const getRequest = store.get("currentResume");

        getRequest.onsuccess = () => {
          const file = getRequest.result;
          db.close();

          if (!file) {
            reject(new Error(
              "No uploaded resume was found. Please upload your PDF again."
            ));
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

  // 3. EXTRACT TEXT AND PRESERVE PDF LINES

  async function extractPDFText(file) {

    if (!window.pdfjsLib) {
      throw new Error(
        "PDF.js could not be loaded. Check your internet connection."
      );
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

      const positionedItems = content.items
        .filter(item => item.str && item.str.trim())
        .map(item => ({
          text: item.str.trim(),
          x: item.transform[4],
          y: item.transform[5]
        }))
        .sort((a, b) => {
          if (Math.abs(b.y - a.y) > 2.5) {
            return b.y - a.y;
          }

          return a.x - b.x;
        });

      const rows = [];

      positionedItems.forEach(item => {

        let row = rows.find(existing =>
          Math.abs(existing.y - item.y) <= 2.5
        );

        if (!row) {
          row = {
            y: item.y,
            items: []
          };

          rows.push(row);
        }

        row.items.push(item);
      });

      rows.sort((a, b) => b.y - a.y);

      const pageLines = rows.map(row =>
        row.items
          .sort((a, b) => a.x - b.x)
          .map(item => item.text)
          .join(" ")
      );

      completeText += pageLines.join("\n") + "\n";
    }

    if (!completeText.trim()) {
      throw new Error(
        "No selectable text was found. This PDF may require OCR."
      );
    }

    return completeText;
  }

  // 4. RESUME PARSING HELPERS

  function cleanText(value) {
    return value
      .replace(/\s+/g, " ")
      .replace(/^[|,;:\s]+|[|,;:\s]+$/g, "")
      .trim();
  }

  function normalizeHeading(value) {
    return value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  const sectionAliases = {
    summary: [
      "professional summary",
      "summary",
      "career objective",
      "objective",
      "about me",
      "profile"
    ],

    education: [
      "education",
      "educational qualification",
      "educational qualifications",
      "academic background"
    ],

    certifications: [
      "certifications",
      "certificates",
      "training",
      "trainings certifications",
      "trainings"
    ],

    projects: [
      "projects",
      "academic projects",
      "personal projects",
      "project experience"
    ],

    experience: [
      "experience",
      "work experience",
      "professional experience",
      "internship",
      "internships",
      "employment history"
    ],

    skills: [
      "skills",
      "technical skills",
      "core competencies",
      "key skills",
      "areas of expertise"
    ],

    additional: [
      "extra curricular activities",
      "extracurricular activities",
      "additional information",
      "achievements",
      "positions of responsibility",
      "languages"
    ]
  };

  const allHeadings = Object.values(sectionAliases).flat();

  function getSection(lines, sectionType) {

    const aliases = sectionAliases[sectionType];

    const startIndex = lines.findIndex(line =>
      aliases.includes(normalizeHeading(line))
    );

    if (startIndex === -1) {
      return "";
    }

    let sectionLines = [];

    for (let i = startIndex + 1; i < lines.length; i++) {

      const heading = normalizeHeading(lines[i]);

      if (allHeadings.includes(heading)) {
        break;
      }

      sectionLines.push(lines[i]);
    }

    return cleanText(sectionLines.join(" "));
  }

  // 5. CONTACT INFORMATION

  function detectName(lines) {

    for (const line of lines.slice(0, 8)) {

      const candidate = cleanText(line);

      if (
        candidate.length < 3 ||
        candidate.length > 60 ||
        /@|\d/.test(candidate) ||
        /https?:|www\.|linkedin|github|gmail/i.test(candidate)
      ) {
        continue;
      }

      if (
        /^[A-Za-z][A-Za-z .'-]+$/.test(candidate) &&
        candidate.split(/\s+/).length >= 2
      ) {
        return candidate;
      }
    }

    return "";
  }

  function detectLocation(lines, email, phone) {

    for (const line of lines.slice(0, 8)) {

      if (!line.includes("@") && !/\d{7,}/.test(line)) {
        continue;
      }

      let remaining = line;

      if (email) {
        remaining = remaining.replace(email, "");
      }

      if (phone) {
        remaining = remaining.replace(phone, "");
      }

      remaining = remaining
        .replace(/https?:\/\/\S+/gi, "")
        .replace(/www\.\S+/gi, "")
        .replace(/linkedin\.com\/\S*/gi, "")
        .replace(/github\.com\/\S*/gi, "");

      const location = cleanText(remaining);

      if (
        location.length >= 3 &&
        location.length <= 60 &&
        !/^[+\d\s().-]+$/.test(location)
      ) {
        return location;
      }
    }

    return "";
  }

  // 6. SKILL DETECTION

  const skillPatterns = [
    { label: "Java", pattern: /\bjava\b/i },
    { label: "Python", pattern: /\bpython\b/i },
    { label: "C Programming", pattern: /\bc programming\b|\bc language\b|\bc\b/i },
    { label: "C++", pattern: /\bc\+\+\b/i },
    { label: "C#", pattern: /\bc#\b/i },
    { label: "HTML", pattern: /\bhtml\b/i },
    { label: "CSS", pattern: /\bcss\b/i },
    { label: "JavaScript", pattern: /\bjavascript\b/i },
    { label: "TypeScript", pattern: /\btypescript\b/i },
    { label: "SQL", pattern: /\bsql\b/i },
    { label: "DBMS", pattern: /\bdbms\b|database management system/i },
    { label: "Data Structures", pattern: /\bdata structures?\b/i },
    { label: "React", pattern: /\breact\b/i },
    { label: "Angular", pattern: /\bangular\b/i },
    { label: "Node.js", pattern: /\bnode\.?js\b/i },
    { label: "Express", pattern: /\bexpress\b/i },
    { label: "MongoDB", pattern: /\bmongodb\b/i },
    { label: "MySQL", pattern: /\bmysql\b/i },
    { label: "PostgreSQL", pattern: /\bpostgresql\b/i },
    { label: "Git", pattern: /\bgit\b/i },
    { label: "GitHub", pattern: /\bgithub\b/i },
    { label: "PHP", pattern: /\bphp\b/i },
    { label: "Bootstrap", pattern: /\bbootstrap\b/i },
    { label: "Tailwind CSS", pattern: /\btailwind\b/i },
    { label: "Figma", pattern: /\bfigma\b/i },
    { label: "AWS", pattern: /\baws\b/i },
    { label: "Docker", pattern: /\bdocker\b/i },
    { label: "Linux", pattern: /\blinux\b/i }
  ];

  function detectSkills(skillSection) {

    if (!skillSection) {
      return [];
    }

    return skillPatterns
      .filter(skill => skill.pattern.test(skillSection))
      .map(skill => skill.label);
  }

  // 7. MAIN RESUME PARSER

  function parseResume(text) {

    const lines = text
      .split(/\r?\n/)
      .map(line => cleanText(line))
      .filter(Boolean);

    const normalized = text.replace(/\s+/g, " ");

    const emailMatch = normalized.match(
      /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
    );

    const phoneMatch = normalized.match(
      /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?)?\d{5}[\s.-]?\d{5}\b/
    );

    const linkedinMatch = normalized.match(
      /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/[^\s,;|]+/i
    );

    const githubMatch = normalized.match(
      /(?:https?:\/\/)?(?:www\.)?github\.com\/[^\s,;|]+/i
    );

    const email = emailMatch ? emailMatch[0] : "";
    const phone = phoneMatch ? phoneMatch[0].trim() : "";

    const fullName = detectName(lines);

    const location = detectLocation(lines, email, phone);

    const summary = getSection(lines, "summary");
    const education = getSection(lines, "education");
    const certifications = getSection(lines, "certifications");
    const projects = getSection(lines, "projects");
    const experience = getSection(lines, "experience");
    const skillsSection = getSection(lines, "skills");
    const additionalInformation = getSection(lines, "additional");

    const skills = detectSkills(skillsSection);

    return {
      fullName,
      email,
      phone,
      location,
      linkedin: linkedinMatch ? linkedinMatch[0] : "",
      github: githubMatch ? githubMatch[0] : "",
      summary,
      skills,
      education,
      certifications,
      projects,
      experience,
      additionalInformation,
      rawText: text
    };
  }

  // 8. DISPLAY EXTRACTED INFORMATION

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

    function displaySection(element, value, fallback) {

      if (!element) return;

      element.replaceChildren();

      const heading = document.createElement("h3");
      heading.textContent = value || fallback;

      element.appendChild(heading);
    }

    displaySection(
      elements.education,
      data.education,
      "No education details detected."
    );

    displaySection(
      elements.project,
      data.projects,
      "No project details detected."
    );

    displaySection(
      elements.experience,
      data.experience,
      "No experience details detected."
    );

    const count = [
      data.fullName,
      data.email,
      data.phone,
      data.location,
      data.linkedin,
      data.github
    ].filter(Boolean).length;

    setText(elements.detailsCount, `${count} fields`);

    updateMessage(
      "Resume text extracted. Please review the detected information."
    );
  }

  // 9. SAVE DATA FOR PAGE 4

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

      updateMessage(
        "Unable to save extracted details. Please try again."
      );

      return false;
    }
  }

  // 10. MAIN EXTRACTION PROCESS

  try {

    updateMessage("Retrieving your uploaded resume...");

    const file = await getUploadedPDF();

    if (!(file instanceof Blob) || file.type !== "application/pdf") {
      throw new Error(
        "The stored file is not a valid PDF. Please upload a PDF again."
      );
    }

    setText(
      elements.fileName,
      file.name || "Uploaded resume.pdf"
    );

    setText(
      elements.fileSize,
      `${(file.size / 1024).toFixed(1)} KB`
    );

    updateMessage("Reading your PDF. Please wait...");

    const text = await extractPDFText(file);

    extractedData = parseResume(text);

    displayDetails(extractedData);

    if (!saveExtractedData()) {
      throw new Error("Unable to save extracted resume information.");
    }

    if (continueButton) {
      continueButton.style.opacity = "1";
      continueButton.removeAttribute("aria-disabled");
    }

  } catch (error) {

    console.error("Resume extraction error:", error);

    updateMessage(error.message);

    if (continueButton) {
      continueButton.style.opacity = "0.5";
      continueButton.setAttribute("aria-disabled", "true");
    }
  }

  // 11. CONTINUE TO EDIT PAGE

  if (continueButton) {

    continueButton.addEventListener("click", event => {

      if (!extractedData || !saveExtractedData()) {

        event.preventDefault();

        alert(
          "Please make sure your resume has been extracted before continuing."
        );
      }
    });
  }

});