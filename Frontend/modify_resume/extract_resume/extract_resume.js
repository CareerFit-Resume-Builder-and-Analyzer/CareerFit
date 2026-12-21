document.addEventListener("DOMContentLoaded", () => {

  // 1. ELEMENT REFERENCES

  const elements = {
    name: document.getElementById("extractedName"),
    status: document.getElementById("profileStatus"),
    fullName: document.getElementById("fullName"),
    email: document.getElementById("email"),
    phone: document.getElementById("phone"),
    location: document.getElementById("location"),
    linkedin: document.getElementById("linkedin"),
    github: document.getElementById("github"),
    summary: document.getElementById("summary"),
    skills: document.getElementById("skillsList"),
    education: document.getElementById("educationEntry"),
    projects: document.getElementById("projectEntry"),
    experience: document.getElementById("experienceEntry"),
    uploadedFileName: document.getElementById("uploadedFileName"),
    uploadedFileSize: document.getElementById("uploadedFileSize"),
    detailsCount: document.getElementById("detailsCount"),
    extractionMessage: document.getElementById("extractionMessage"),
    continueButton: document.querySelector(".primary-button")
  };

  const STORAGE_KEY = "careerFitModifiedResumeData";
  const DATABASE_NAME = "CareerFitModifyResume";
  const STORE_NAME = "uploads";
  const RECORD_KEY = "currentResume";

  let extractedData = null;

  // 2. GENERAL HELPERS

  function cleanText(value) {
    return String(value || "")
      .replace(/\u00a0/g, " ")
      .replace(/[ \t]+/g, " ")
      .replace(/\s+([,.;:])/g, "$1")
      .trim();
  }

  function normalizeHeading(value) {
    return cleanText(value)
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^\w\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function isEmail(text) {
    return /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text);
  }

  function isDateLine(text) {
    return /\b(19|20)\d{2}\b/.test(text) &&
      /[-–—]|to|present|current/i.test(text);
  }

  function isContactLine(text) {
    return isEmail(text) ||
      /(\+?\d[\d\s().-]{7,}\d)/.test(text) ||
      /linkedin\.com|github\.com|www\./i.test(text);
  }

  function setText(element, value, fallback = "Not detected") {
    if (!element) return;
    element.textContent = value || fallback;
    element.style.whiteSpace = "pre-line";
    element.style.overflowWrap = "anywhere";
  }

  function formatFileSize(bytes) {
    if (!Number.isFinite(bytes)) return "";

    return bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(2)} MB`
      : `${(bytes / 1024).toFixed(1)} KB`;
  }

  function showMessage(message, isError = false) {
    if (!elements.extractionMessage) return;

    elements.extractionMessage.textContent = message;
    elements.extractionMessage.style.color =
      isError ? "#c0392b" : "";
  }

  function disableContinue() {
    if (!elements.continueButton) return;

    elements.continueButton.setAttribute("aria-disabled", "true");
    elements.continueButton.style.opacity = "0.5";
    elements.continueButton.style.pointerEvents = "none";
  }

  function enableContinue() {
    if (!elements.continueButton) return;

    elements.continueButton.removeAttribute("aria-disabled");
    elements.continueButton.style.opacity = "";
    elements.continueButton.style.pointerEvents = "";
  }

  // 3. RETRIEVE UPLOADED PDF FROM INDEXEDDB

  function getUploadedResume() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME);

      request.onerror = () => {
        reject(new Error("Unable to open the uploaded resume database."));
      };

      request.onsuccess = () => {
        const database = request.result;

        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.close();
          reject(new Error("Uploaded resume was not found."));
          return;
        }

        const transaction = database.transaction(
          STORE_NAME,
          "readonly"
        );

        const store = transaction.objectStore(STORE_NAME);
        const getRequest = store.get(RECORD_KEY);

        getRequest.onsuccess = () => {
          const record = getRequest.result;
          database.close();

          if (!record) {
            reject(new Error("Please upload a resume first."));
            return;
          }

          const file = record instanceof Blob
            ? record
            : record.file || record.blob ||
              record.resumeFile || record.data;

          if (!(file instanceof Blob)) {
            reject(new Error("The uploaded PDF could not be read."));
            return;
          }

          if (
            file.type &&
            file.type !== "application/pdf" &&
            !file.name?.toLowerCase().endsWith(".pdf")
          ) {
            reject(new Error("The uploaded file is not a PDF."));
            return;
          }

          resolve({
            file,
            fileName:
              record.name ||
              record.fileName ||
              file.name ||
              "Uploaded resume.pdf"
          });
        };

        getRequest.onerror = () => {
          database.close();
          reject(new Error("Could not retrieve the uploaded PDF."));
        };
      };
    });
  }
  // 4. EXTRACT PDF TEXT WITH POSITIONS

  async function extractPDFLayout(file) {
    if (!window.pdfjsLib) {
      throw new Error("PDF.js could not be loaded.");
    }

    const buffer = await file.arrayBuffer();

    const pdf = await pdfjsLib.getDocument({
      data: new Uint8Array(buffer)
    }).promise;

    const pages = [];

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const viewport = page.getViewport({ scale: 1 });

      const items = content.items
        .filter(item => item.str && item.str.trim())
        .map(item => {
          const transform = item.transform || [];

          return {
            text: cleanText(item.str),
            x: transform[4] || 0,
            y: transform[5] || 0,
            width: item.width || 0,
            height: Math.abs(transform[3]) || 10,
            fontSize: Math.abs(transform[3]) || 10,
            fontName: item.fontName || ""
          };
        });

      pages.push({
        width: viewport.width,
        height: viewport.height,
        items
      });
    }

    return pages;
  }

  // 5. RECONSTRUCT LINES AND COLUMNS

  function reconstructLines(pages) {
    const allLines = [];

    pages.forEach((page, pageIndex) => {
      const sortedItems = [...page.items].sort((a, b) => {
        if (Math.abs(b.y - a.y) > 3) {
          return b.y - a.y;
        }
        return a.x - b.x;
      });

      const rows = [];

      sortedItems.forEach(item => {
        let row = rows.find(
          candidate => Math.abs(candidate.y - item.y) <= 3
        );

        if (!row) {
          row = { y: item.y, items: [] };
          rows.push(row);
        }

        row.items.push(item);
      });

      rows.sort((a, b) => b.y - a.y);

      rows.forEach(row => {
        row.items.sort((a, b) => a.x - b.x);

        const segments = [];
        let current = [];
        let previousRight = null;

        row.items.forEach(item => {
          const gap = previousRight === null
            ? 0
            : item.x - previousRight;

          const splitThreshold = Math.max(45, page.width * 0.075);

          if (current.length && gap > splitThreshold) {
            segments.push(current);
            current = [];
          }

          current.push(item);
          previousRight = item.x + item.width;
        });

        if (current.length) segments.push(current);

        segments.forEach(segment => {
          const text = cleanText(
            segment.map(item => item.text).join(" ")
          );

          if (!text) return;

          const xStart = Math.min(...segment.map(item => item.x));
          const xEnd = Math.max(
            ...segment.map(item => item.x + item.width)
          );

          const fontSize =
            segment.reduce((sum, item) => sum + item.fontSize, 0) /
            segment.length;

          const fontName = segment
            .map(item => item.fontName)
            .join(" ")
            .toLowerCase();

          allLines.push({
            text,
            xStart,
            xEnd,
            center: (xStart + xEnd) / 2,
            y: row.y,
            page: pageIndex,
            fontSize,
            bold: /bold|black|heavy|semibold/i.test(fontName)
          });
        });
      });
    });

    return allLines;
  }

  function getRawText(lines) {
    return lines.map(line => line.text).join("\n");
  }

  // 6. RESUME SECTION HEADING RECOGNITION

  const SECTION_ALIASES = {
    summary: [
      "professional summary",
      "profile summary",
      "career summary",
      "summary",
      "profile",
      "career objective",
      "objective",
      "about me"
    ],

    education: [
      "education",
      "educational qualifications",
      "educational qualification",
      "academic background",
      "academic qualifications",
      "academic qualification"
    ],

    projects: [
      "projects",
      "academic projects",
      "personal projects",
      "technical projects",
      "project experience"
    ],

    experience: [
      "experience",
      "work experience",
      "professional experience",
      "employment history",
      "internship experience",
      "internships"
    ],

    training: [
      "training and certifications",
      "training certifications",
      "trainings and certifications",
      "training",
      "certifications",
      "certificates",
      "courses",
      "courses and certifications",
      "professional development"
    ],

    skills: [
      "technical skills",
      "skills",
      "core skills",
      "key skills",
      "technical competencies",
      "competencies"
    ],

    extracurricular: [
      "extra curricular activities",
      "extracurricular activities",
      "co curricular activities",
      "co curricular",
      "extra curricular",
      "activities",
      "clubs and activities"
    ],

    responsibility: [
      "positions of responsibility",
      "leadership",
      "leadership experience",
      "responsibilities"
    ],

    achievements: [
      "achievements",
      "awards",
      "honors and awards",
      "honours and awards"
    ],

    additional: [
      "additional information",
      "personal information",
      "interests",
      "hobbies",
      "languages"
    ]
  };

  const ALL_HEADINGS = Object.entries(SECTION_ALIASES)
    .flatMap(([section, aliases]) =>
      aliases.map(alias => ({
        section,
        alias: normalizeHeading(alias)
      }))
    )
    .sort((a, b) => b.alias.length - a.alias.length);

  function identifyHeading(lineText) {
    const normalized = normalizeHeading(lineText);

    for (const heading of ALL_HEADINGS) {
      if (normalized === heading.alias) {
        return heading.section;
      }

      if (
        normalized.startsWith(heading.alias + " ") &&
        normalized.length - heading.alias.length < 12
      ) {
        return heading.section;
      }
    }

    return null;
  }

  function buildSections(lines) {
    const sections = {};
    const sectionStarts = [];

    lines.forEach((line, index) => {
      const section = identifyHeading(line.text);

      if (section) {
        sectionStarts.push({ section, index });
      }
    });

    sectionStarts.forEach((start, position) => {
      const next = sectionStarts[position + 1];
      const endIndex = next ? next.index : lines.length;

      const content = lines
        .slice(start.index + 1, endIndex)
        .map(line => line.text)
        .filter(Boolean);

      if (!sections[start.section]) {
        sections[start.section] = [];
      }

      sections[start.section].push(...content);
    });

    return sections;
  }
  // 7. PERSONAL DETAILS

  function extractEmail(text) {
    return text.match(
      /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
    )?.[0] || "";
  }

  function extractPhone(text) {
    const matches = text.match(
      /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?)?\d{5}[\s.-]?\d{4}/g
    ) || [];

    return matches.find(match => {
      const digits = match.replace(/\D/g, "");
      return digits.length >= 10 && digits.length <= 13;
    }) || "";
  }

  function extractLink(text, type) {
    const pattern = type === "linkedin"
      ? /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/[^\s,)]+/i
      : /(?:https?:\/\/)?(?:www\.)?github\.com\/[^\s,)]+/i;

    return text.match(pattern)?.[0] || "";
  }

  function extractName(lines) {
    const excluded = [
      "resume",
      "curriculum vitae",
      "curriculum",
      "profile",
      "contact",
      "education",
      "experience",
      "projects",
      "skills",
      "objective",
      "summary"
    ];

    const topLines = lines
      .filter(line => line.page === 0)
      .sort((a, b) => b.y - a.y)
      .slice(0, 12);

    const candidates = topLines.filter(line => {
      const text = line.text;

      if (
        text.length < 4 ||
        text.length > 65 ||
        isEmail(text) ||
        isContactLine(text) ||
        isDateLine(text)
      ) {
        return false;
      }

      const normalized = normalizeHeading(text);

      if (excluded.includes(normalized)) return false;

      if (/^\d/.test(text) || /@|https?:\/\//i.test(text)) {
        return false;
      }

      const words = text.split(/\s+/);

      return (
        words.length >= 2 &&
        words.length <= 5 &&
        words.every(word => /^[A-Z][A-Za-z.'-]*$/.test(word))
      );
    });

    candidates.sort((a, b) => {
      const scoreA = a.fontSize + (a.bold ? 5 : 0) + a.y * 0.01;
      const scoreB = b.fontSize + (b.bold ? 5 : 0) + b.y * 0.01;

      return scoreB - scoreA;
    });

    return candidates[0]?.text || "";
  }

  function extractLocation(lines) {
    const firstPage = lines
      .filter(line => line.page === 0)
      .sort((a, b) => b.y - a.y);

    for (const line of firstPage.slice(0, 18)) {
      const match = line.text.match(
        /(?:location|address|based in|residing in)\s*[:|-]\s*(.+)$/i
      );

      if (match && !isContactLine(match[1])) {
        return cleanText(match[1]);
      }
    }

    for (const line of firstPage.slice(0, 12)) {
      const text = line.text;

      if (
        isContactLine(text) ||
        isDateLine(text) ||
        text.length > 45 ||
        /\b(university|college|school|institute|department|degree)\b/i.test(text)
      ) {
        continue;
      }

      if (
        /^[A-Z][A-Za-z .'-]+(?:,\s*[A-Z][A-Za-z .'-]+)?$/.test(text) &&
        text.split(/\s+/).length <= 5
      ) {
        return text;
      }
    }

    return "";
  }

  // 8. EDUCATION FORMATTING

  function formatEducation(lines) {
    if (!lines.length) return "";

    const cleaned = lines.map(cleanText).filter(Boolean);

    const entries = [];
    let current = [];

    const qualificationPattern =
      /\b(b\.?\s?tech|bachelor|b\.?\s?e\.?|b\.?\s?sc|m\.?\s?tech|master|diploma|senior secondary|higher secondary|class\s*xii|class\s*12|class\s*x|class\s*10|sslc|hsc|undergraduate|postgraduate|ph\.?\s?d)\b/i;

    cleaned.forEach(line => {
      const startsNewEntry = qualificationPattern.test(line);

      if (startsNewEntry && current.length) {
        entries.push(current);
        current = [];
      }

      current.push(line);
    });

    if (current.length) entries.push(current);

    return entries
      .map(entry => entry.join("\n"))
      .join("\n\n");
  }

  // 9. PROJECT SEPARATION

  function isLikelyProjectTitle(line) {
    const text = line.text;

    if (
      !text ||
      text.length < 5 ||
      text.length > 100 ||
      isDateLine(text) ||
      isContactLine(text)
    ) {
      return false;
    }

    if (
      /^(developed|implemented|created|designed|built|used|worked|responsible|technologies|tools)\b/i.test(text)
    ) {
      return false;
    }

    return (
      line.bold ||
      line.fontSize >= 11 ||
      /^[A-Z0-9][A-Za-z0-9 :&'()/-]+$/.test(text)
    );
  }

  function formatProjects(lines) {
    if (!lines.length) return "";

    const projectLines = lines
      .map((text, index) => ({
        text: cleanText(text),
        index
      }))
      .filter(line => line.text);

    const titleCandidates = [];

    projectLines.forEach((line, index) => {
      if (isLikelyProjectTitle({
        text: line.text,
        bold: false,
        fontSize: 12
      })) {
        titleCandidates.push(index);
      }
    });

    titleCandidates.forEach(index => {
      const next = projectLines[index + 1];

      if (next && isDateLine(next.text)) {
        projectLines[index].isProjectTitle = true;
      }
    });

    titleCandidates.forEach(index => {
      const line = projectLines[index];
      const next = projectLines[index + 1];
      const previous = projectLines[index - 1];

      if (
        (next && isDateLine(next.text)) ||
        (previous && isDateLine(previous.text))
      ) {
        line.isProjectTitle = true;
      }
    });

    if (!projectLines.some(line => line.isProjectTitle)) {
      return projectLines.map(line => line.text).join("\n");
    }

    const entries = [];
    let current = [];

    projectLines.forEach(line => {
      if (line.isProjectTitle && current.length) {
        entries.push(current);
        current = [];
      }

      current.push(line.text);
    });

    if (current.length) entries.push(current);

    return entries
      .map(entry => entry.join("\n"))
      .join("\n\n");
  }

  // 10. OTHER SECTION FORMATTING

  function formatListSection(lines) {
    if (!lines.length) return "";

    return lines.map(cleanText).filter(Boolean).join("\n");
  }

  function extractSkills(lines) {
    return formatListSection(lines);
  }
  // 11. CREATE ADDITIONAL SECTION CARDS

  function findSectionContainer() {
    return (
      document.querySelector(".details-grid") ||
      document.querySelector(".details-container") ||
      document.querySelector(".extracted-details") ||
      document.querySelector(".details-content") ||
      elements.experience?.parentElement?.parentElement ||
      elements.education?.parentElement?.parentElement ||
      document.querySelector("main")
    );
  }

  function createExtraSection(id, heading, content) {
    if (!content) return;

    const existing = document.getElementById(id);

    if (existing) {
      setText(existing, content);
      return;
    }

    const container = findSectionContainer();
    if (!container) return;

    const card = document.createElement("section");
    card.id = id;
    card.className = "extracted-extra-section";

    card.style.padding = "18px";
    card.style.marginTop = "16px";
    card.style.borderRadius = "12px";
    card.style.background = "#ffffff";
    card.style.border = "1px solid #e7e1f5";

    const title = document.createElement("h3");
    title.textContent = heading;
    title.style.margin = "0 0 12px";
    title.style.fontSize = "16px";

    const body = document.createElement("p");
    body.textContent = content;
    body.style.margin = "0";
    body.style.whiteSpace = "pre-line";
    body.style.lineHeight = "1.7";
    body.style.overflowWrap = "anywhere";

    card.append(title, body);
    container.appendChild(card);
  }

  // 12. DISPLAY EXTRACTED INFORMATION

  function displayData(data) {
    setText(elements.name, data.fullName);
    setText(elements.fullName, data.fullName);
    setText(elements.email, data.email);
    setText(elements.phone, data.phone);
    setText(elements.location, data.location);
    setText(elements.linkedin, data.linkedin);
    setText(elements.github, data.github);

    setText(elements.summary, data.summary);
    setText(elements.education, data.education);
    setText(elements.projects, data.projects);
    setText(elements.experience, data.experience);
    setText(elements.skills, data.skills);

    createExtraSection(
      "trainingCertificationEntry",
      "Training & Certifications",
      data.training
    );

    createExtraSection(
      "extracurricularEntry",
      "Extracurricular Activities",
      data.extracurricular
    );

    createExtraSection(
      "responsibilityEntry",
      "Positions of Responsibility",
      data.responsibility
    );

    createExtraSection(
      "achievementsEntry",
      "Achievements & Awards",
      data.achievements
    );

    createExtraSection(
      "additionalInformationEntry",
      "Additional Information",
      data.additional
    );

    if (elements.detailsCount) {
      const count = [
        data.fullName,
        data.email,
        data.phone,
        data.location,
        data.linkedin,
        data.github,
        data.summary,
        data.education,
        data.projects,
        data.experience,
        data.training,
        data.skills,
        data.extracurricular,
        data.responsibility,
        data.achievements,
        data.additional
      ].filter(Boolean).length;

      elements.detailsCount.textContent = count;
    }

    if (elements.status) {
      elements.status.textContent = "Extraction completed";
    }
  }

  // 13. BUILD EXTRACTED DATA

  function buildExtractedData(
    lines,
    sections,
    rawText,
    fileName,
    fileSize
  ) {
    const email = extractEmail(rawText);
    const phone = extractPhone(rawText);
    const linkedin = extractLink(rawText, "linkedin");
    const github = extractLink(rawText, "github");

    const fullName = extractName(lines);
    const location = extractLocation(lines);

    return {
      fullName,
      email,
      phone,
      location,
      linkedin,
      github,

      summary: formatListSection(sections.summary || []),
      education: formatEducation(sections.education || []),
      projects: formatProjects(sections.projects || []),
      experience: formatListSection(sections.experience || []),
      training: formatListSection(sections.training || []),
      skills: extractSkills(sections.skills || []),

      extracurricular: formatListSection(
        sections.extracurricular || []
      ),

      responsibility: formatListSection(
        sections.responsibility || []
      ),

      achievements: formatListSection(
        sections.achievements || []
      ),

      additional: formatListSection(
        sections.additional || []
      ),

      rawText,
      fileName,
      fileSize,
      extractedAt: new Date().toISOString()
    };
  }

  // 14. MAIN EXTRACTION PROCESS

  async function startExtraction() {
    disableContinue();
    showMessage("Reading your uploaded resume...");

    try {
      const uploaded = await getUploadedResume();

      if (elements.uploadedFileName) {
        elements.uploadedFileName.textContent = uploaded.fileName;
      }

      if (elements.uploadedFileSize) {
        elements.uploadedFileSize.textContent =
          formatFileSize(uploaded.file.size);
      }

      showMessage("Extracting text and identifying resume sections...");

      const pages = await extractPDFLayout(uploaded.file);
      const lines = reconstructLines(pages);
      const rawText = getRawText(lines);

      if (!rawText.trim()) {
        throw new Error(
          "No selectable text was found. This may be a scanned PDF. OCR support is required."
        );
      }

      const sections = buildSections(lines);

      extractedData = buildExtractedData(
        lines,
        sections,
        rawText,
        uploaded.fileName,
        uploaded.file.size
      );

      displayData(extractedData);

      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(extractedData)
      );

      enableContinue();

      showMessage(
        "Resume details extracted. Please review them carefully before continuing."
      );

    } catch (error) {
      console.error("CareerFit extraction error:", error);

      extractedData = null;
      sessionStorage.removeItem(STORAGE_KEY);

      showMessage(
        error.message ||
        "Something went wrong while extracting your resume.",
        true
      );

      disableContinue();
    }
  }

  // 15. CONTINUE TO EDIT RESUME

  if (elements.continueButton) {
    elements.continueButton.addEventListener("click", event => {
      if (!extractedData) {
        event.preventDefault();
        showMessage(
          "Please wait until resume extraction is completed.",
          true
        );
        return;
      }

      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(extractedData)
      );
    });
  }

  // 16. START

  disableContinue();
  startExtraction();

});