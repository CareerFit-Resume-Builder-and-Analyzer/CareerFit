/*
 * CareerFit - Modify Resume
 * Page 3: Extract Resume
 *
 * Updated structured extraction system.
 * Supports text-based PDFs using PDF.js.
 * Scanned PDFs require OCR, which is not included here.
 */

(() => {
  "use strict";

  // ==========================================
  // 1. CONFIGURATION
  // ==========================================

  const DB_NAME = "CareerFitModifyResume";
  const STORE_NAME = "uploads";
  const RECORD_KEY = "currentResume";

  const SESSION_KEY = "careerFitModifiedResumeData";

  const PDFJS_VERSION = "3.11.174";

  const NOT_DETECTED = "Not detected";

  // ==========================================
  // 2. GENERAL TEXT HELPERS
  // ==========================================

  function clean(value) {
    return String(value ?? "")
      .replace(/\u00a0/g, " ")
      .replace(/[ \t]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalize(value) {
    return clean(value)
      .toLowerCase()
      .replace(/[&]/g, "and")
      .replace(/[^a-z0-9 ]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function unique(values) {
    return [...new Set(
      values.map(clean).filter(Boolean)
    )];
  }

  function isEmpty(value) {
    return !value || clean(value) === "";
  }

  function valueOrFallback(value) {
    return isEmpty(value) ? NOT_DETECTED : clean(value);
  }

  function joinValues(values, separator = ", ") {
    return unique(values).join(separator) || NOT_DETECTED;
  }

  function escapeHTML(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function isPageNumber(line) {
    return /^(page\s*)?\d+\s*(of|\/)\s*\d+$/i.test(clean(line)) ||
      /^page\s+\d+$/i.test(clean(line));
  }

  function isNoise(line) {
    const value = normalize(line);

    if (!value) return true;
    if (isPageNumber(line)) return true;

    return [
      "curriculum vitae",
      "resume",
      "references available upon request"
    ].includes(value);
  }

  function isEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(value));
  }

  function isPhone(value) {
    const digits = clean(value).replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 15;
  }

  function isURL(value) {
    return /^(https?:\/\/)?(www\.)?[\w.-]+\.[a-z]{2,}(\/.*)?$/i
      .test(clean(value));
  }

  // ==========================================
  // 3. INDEXEDDB CONNECTION
  // ==========================================

  function openDatabase() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("IndexedDB is not supported."));
        return;
      }

      const request = indexedDB.open(DB_NAME);

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(
          request.error ||
          new Error("Unable to open the resume database.")
        );
      };

      request.onupgradeneeded = () => {
        const db = request.result;

        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
    });
  }

  // ==========================================
  // 4. RETRIEVE UPLOADED RESUME
  // ==========================================

  async function getUploadedFile() {
    const db = await openDatabase();

    return new Promise((resolve, reject) => {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.close();

        reject(
          new Error("Uploaded resume storage was not found.")
        );

        return;
      }

      const transaction = db.transaction(
        STORE_NAME,
        "readonly"
      );

      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(RECORD_KEY);

      request.onsuccess = () => {
        const record = request.result;

        db.close();

        if (!record) {
          reject(
            new Error(
              "No uploaded resume was found. Please upload your PDF again."
            )
          );

          return;
        }

        let file = record;

        if (!(file instanceof Blob)) {
          file =
            record.file ||
            record.blob ||
            record.resume ||
            record.data ||
            null;
        }

        if (file instanceof ArrayBuffer) {
          file = new Blob(
            [file],
            { type: "application/pdf" }
          );
        }

        if (
          file &&
          file.buffer instanceof ArrayBuffer &&
          !(file instanceof Blob)
        ) {
          file = new Blob(
            [file.buffer],
            { type: "application/pdf" }
          );
        }

        if (!(file instanceof Blob)) {
          reject(
            new Error(
              "The stored resume could not be read as a PDF file."
            )
          );

          return;
        }

        if (file.size === 0) {
          reject(
            new Error("The uploaded PDF is empty.")
          );

          return;
        }

        resolve({
          file,
          fileName:
            record.fileName ||
            record.name ||
            file.name ||
            "Uploaded Resume.pdf"
        });
      };

      request.onerror = () => {
        db.close();

        reject(
          request.error ||
          new Error("Unable to retrieve the uploaded resume.")
        );
      };
    });
  }

  // ==========================================
  // 5. LOAD PDF.JS
  // ==========================================

  function loadPDFJS() {
    return new Promise((resolve, reject) => {
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
          `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.worker.min.js`;

        resolve(window.pdfjsLib);
        return;
      }

      const script = document.createElement("script");

      script.src =
        `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.min.js`;

      script.onload = () => {
        if (!window.pdfjsLib) {
          reject(
            new Error("PDF.js could not be initialized.")
          );
          return;
        }

        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
          `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.worker.min.js`;

        resolve(window.pdfjsLib);
      };

      script.onerror = () => {
        reject(
          new Error("Unable to load the PDF extraction library.")
        );
      };

      document.head.appendChild(script);
    });
  }

  // ==========================================
  // 6. EXTRACT TEXT WITH POSITION INFORMATION
  // ==========================================

  async function extractPDF(file) {
    const pdfjs = await loadPDFJS();

    const buffer = await file.arrayBuffer();

    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(buffer)
    });

    const pdf = await loadingTask.promise;

    const pages = [];

    for (let pageNumber = 1;
      pageNumber <= pdf.numPages;
      pageNumber++) {

      const page = await pdf.getPage(pageNumber);

      const content = await page.getTextContent();

      const viewport = page.getViewport({
        scale: 1
      });

      const items = content.items
        .filter(item => item.str && clean(item.str))
        .map(item => {
          const transform = item.transform || [];

          const x = transform[4] || 0;
          const y = transform[5] || 0;

          const fontName = item.fontName || "";

          return {
            text: clean(item.str),
            x,
            y,
            width: item.width || 0,
            height: item.height || 0,
            fontName,
            bold: /bold|black|heavy|demi/i.test(fontName),
            page: pageNumber,
            pageWidth: viewport.width,
            pageHeight: viewport.height
          };
        });

      pages.push({
        pageNumber,
        width: viewport.width,
        height: viewport.height,
        items
      });
    }

    return pages;
  }

  // ==========================================
  // 7. GROUP TEXT ITEMS INTO VISUAL LINES
  // ==========================================

  function buildVisualLines(pages) {
    const allLines = [];

    pages.forEach(page => {
      const sorted = [...page.items].sort((a, b) => {
        if (Math.abs(a.y - b.y) > 3) {
          return b.y - a.y;
        }

        return a.x - b.x;
      });

      const lines = [];

      sorted.forEach(item => {
        let line = lines.find(existing =>
          Math.abs(existing.y - item.y) <= 3
        );

        if (!line) {
          line = {
            y: item.y,
            items: []
          };

          lines.push(line);
        }

        line.items.push(item);
      });

      lines.sort((a, b) => b.y - a.y);

      lines.forEach(line => {
        line.items.sort((a, b) => a.x - b.x);

        const text = line.items
          .map(item => item.text)
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();

        if (!text || isNoise(text)) return;

        allLines.push({
          text,
          y: line.y,
          x: line.items[0]?.x || 0,
          items: line.items,
          page: page.pageNumber,
          pageWidth: page.width,
          pageHeight: page.height,

          bold: line.items.some(item => item.bold),

          maxFontHeight: Math.max(
            0,
            ...line.items.map(item => item.height)
          )
        });
      });
    });

    return allLines;
  }

  // ==========================================
  // END OF PART 1
  // ==========================================
  // ==========================================
  // PART 2: SECTION DETECTION AND ORGANIZATION
  // ==========================================

  const SECTION_DEFINITIONS = {
    personal: {
      title: "PERSONAL DETAILS",
      aliases: [
        "personal details",
        "personal information",
        "contact details",
        "contact information",
        "about me"
      ]
    },

    summary: {
      title: "CAREER OBJECTIVE / PROFESSIONAL SUMMARY",
      aliases: [
        "career objective",
        "career objectives",
        "professional summary",
        "profile summary",
        "summary",
        "objective",
        "career profile",
        "about me"
      ]
    },

    education: {
      title: "EDUCATION",
      aliases: [
        "education",
        "educational qualifications",
        "academic qualifications",
        "academic background",
        "education details",
        "educational background"
      ]
    },

    skills: {
      title: "SKILLS",
      aliases: [
        "skills",
        "technical skills",
        "key skills",
        "core competencies",
        "technical competencies",
        "skill set",
        "competencies"
      ]
    },

    projects: {
      title: "PROJECTS",
      aliases: [
        "projects",
        "academic projects",
        "personal projects",
        "project experience",
        "project details",
        "key projects"
      ]
    },

    openSource: {
      title: "OPEN-SOURCE PROJECTS & CONTRIBUTIONS",
      aliases: [
        "open source",
        "open-source",
        "open source contributions",
        "open-source contributions",
        "open source projects",
        "open-source projects",
        "open source projects and contributions"
      ]
    },

    experience: {
      title: "PROFESSIONAL / INTERNSHIP EXPERIENCE",
      aliases: [
        "experience",
        "work experience",
        "professional experience",
        "employment history",
        "internship",
        "internships",
        "internship experience",
        "work history",
        "professional background"
      ]
    },

    responsibility: {
      title: "POSITIONS OF RESPONSIBILITY",
      aliases: [
        "positions of responsibility",
        "position of responsibility",
        "leadership experience",
        "leadership",
        "extracurricular activities",
        "extra curricular activities",
        "co curricular activities",
        "co-curricular activities",
        "volunteer experience",
        "volunteering",
        "activities and responsibilities"
      ]
    },

    certifications: {
      title: "CERTIFICATIONS & ACHIEVEMENTS",
      aliases: [
        "certifications",
        "certificates",
        "certification",
        "trainings and certifications",
        "training and certifications",
        "courses and certifications",
        "courses",
        "professional certifications"
      ]
    },

    achievements: {
      title: "ACHIEVEMENTS & AWARDS",
      aliases: [
        "achievements",
        "awards",
        "honors and awards",
        "honours and awards",
        "achievements and awards",
        "awards and achievements",
        "accomplishments"
      ]
    },

    additional: {
      title: "ADDITIONAL INFORMATION",
      aliases: [
        "additional information",
        "additional details",
        "other information",
        "languages",
        "languages known",
        "areas of interest",
        "interests",
        "hobbies",
        "personal interests"
      ]
    }
  };

  const SECTION_ORDER = [
    "personal",
    "summary",
    "education",
    "skills",
    "projects",
    "openSource",
    "experience",
    "responsibility",
    "certifications",
    "achievements",
    "additional"
  ];

  function normalizeHeading(value) {
    return clean(value)
      .toLowerCase()
      .replace(/[•▪●◆■►➤]/g, "")
      .replace(/&/g, "and")
      .replace(/[^a-z0-9\s-]/g, " ")
      .replace(/[-_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function isSectionHeading(line) {
    if (!line || !line.text) return null;

    const normalized = normalizeHeading(line.text);

    if (!normalized || normalized.length > 65) return null;

    for (const key of SECTION_ORDER) {
      const definition = SECTION_DEFINITIONS[key];

      for (const alias of definition.aliases) {
        const normalizedAlias = normalizeHeading(alias);

        if (normalized === normalizedAlias) {
          return key;
        }
      }
    }

    return null;
  }

  function isSubsectionHeading(line) {
    if (!line || !line.text) return null;

    const value = normalizeHeading(line.text);

    const headings = {
      projects: [
        "projects",
        "project",
        "academic projects",
        "personal projects"
      ],

      openSource: [
        "open source",
        "open source projects",
        "open source contributions"
      ],

      certifications: [
        "certifications",
        "certificates",
        "trainings and certifications"
      ],

      achievements: [
        "achievements",
        "awards",
        "achievements and awards"
      ]
    };

    for (const [key, aliases] of Object.entries(headings)) {
      if (aliases.some(alias => normalizeHeading(alias) === value)) {
        return key;
      }
    }

    return null;
  }

  function getLineText(line) {
    return clean(line && line.text ? line.text : "");
  }

  function getLinePosition(line) {
    return {
      x: Number.isFinite(line.x) ? line.x : 0,
      y: Number.isFinite(line.y) ? line.y : 0,
      width: Number.isFinite(line.width) ? line.width : 0,
      height: Number.isFinite(line.height) ? line.height : 0
    };
  }

  function sortVisualLines(lines) {
    return [...lines].sort((a, b) => {
      const positionA = getLinePosition(a);
      const positionB = getLinePosition(b);

      if (Math.abs(positionA.y - positionB.y) > 3) {
        return positionB.y - positionA.y;
      }

      return positionA.x - positionB.x;
    });
  }

  function getDocumentWidth(lines) {
    let maximum = 0;

    for (const line of lines) {
      const position = getLinePosition(line);
      maximum = Math.max(maximum, position.x + position.width);
    }

    return maximum;
  }

  function detectColumnLayout(lines) {
    if (!lines || lines.length < 6) {
      return {
        isTwoColumn: false,
        splitX: null
      };
    }

    const pageWidth = getDocumentWidth(lines);

    if (!pageWidth) {
      return {
        isTwoColumn: false,
        splitX: null
      };
    }

    const leftLines = [];
    const rightLines = [];

    for (const line of lines) {
      const position = getLinePosition(line);
      const center = position.x + position.width / 2;

      if (center < pageWidth * 0.47) {
        leftLines.push(line);
      } else if (center > pageWidth * 0.53) {
        rightLines.push(line);
      }
    }

    if (leftLines.length < 3 || rightLines.length < 3) {
      return {
        isTwoColumn: false,
        splitX: null
      };
    }

    const leftMaximum = Math.max(
      ...leftLines.map(line => {
        const position = getLinePosition(line);
        return position.x + position.width;
      })
    );

    const rightMinimum = Math.min(
      ...rightLines.map(line => getLinePosition(line).x)
    );

    const gap = rightMinimum - leftMaximum;

    if (gap < pageWidth * 0.025) {
      return {
        isTwoColumn: false,
        splitX: null
      };
    }

    return {
      isTwoColumn: true,
      splitX: (leftMaximum + rightMinimum) / 2
    };
  }

  function splitVisualColumns(lines) {
    const layout = detectColumnLayout(lines);

    if (!layout.isTwoColumn) {
      return {
        isTwoColumn: false,
        left: sortVisualLines(lines),
        right: []
      };
    }

    const left = [];
    const right = [];

    for (const line of lines) {
      const position = getLinePosition(line);
      const center = position.x + position.width / 2;

      if (center < layout.splitX) {
        left.push(line);
      } else {
        right.push(line);
      }
    }

    return {
      isTwoColumn: true,
      left: sortVisualLines(left),
      right: sortVisualLines(right)
    };
  }

  function createEmptySectionMap() {
    const sections = {};

    for (const key of SECTION_ORDER) {
      sections[key] = [];
    }

    return sections;
  }

  function detectSections(lines) {
    const sections = createEmptySectionMap();

    let currentSection = null;

    const sortedLines = sortVisualLines(lines);

    for (const line of sortedLines) {
      const text = getLineText(line);

      if (!text || isNoise(text)) continue;

      const detectedHeading = isSectionHeading(line);

      if (detectedHeading) {
        currentSection = detectedHeading;
        continue;
      }

      if (!currentSection) continue;

      sections[currentSection].push(line);
    }

    return sections;
  }

  function getSectionText(sectionLines) {
    if (!Array.isArray(sectionLines)) return "";

    return sectionLines
      .map(getLineText)
      .filter(Boolean)
      .join("\n")
      .trim();
  }

  function getSectionLines(sectionMap, sectionName) {
    if (!sectionMap || !Array.isArray(sectionMap[sectionName])) {
      return [];
    }

    return sectionMap[sectionName];
  }

  function getFirstMatchingSection(sectionMap, sectionNames) {
    for (const name of sectionNames) {
      const lines = getSectionLines(sectionMap, name);

      if (lines.length) return lines;
    }

    return [];
  }

  function groupLinesByColumn(lines) {
    const columns = splitVisualColumns(lines);

    return {
      isTwoColumn: columns.isTwoColumn,
      left: columns.left,
      right: columns.right
    };
  }

  function removeDuplicateLines(lines) {
    const seen = new Set();

    return lines.filter(line => {
      const text = normalizeHeading(getLineText(line));

      if (!text || seen.has(text)) return false;

      seen.add(text);
      return true;
    });
  }

  // ==========================================
  // END OF PART 2
  // ==========================================
  // ==========================================
  // PART 3: DATA EXTRACTION
  // ==========================================

  function findLabelValue(lines, labels) {
    const normalizedLabels = labels.map(normalizeHeading);

    for (let i = 0; i < lines.length; i++) {
      const current = getLineText(lines[i]);

      if (!current) continue;

      const separatorIndex = current.search(/[:：]/);

      if (separatorIndex !== -1) {
        const label = normalizeHeading(current.slice(0, separatorIndex));
        const value = clean(current.slice(separatorIndex + 1));

        if (normalizedLabels.includes(label) && value) {
          return value;
        }
      }

      const normalizedCurrent = normalizeHeading(current);

      if (normalizedLabels.includes(normalizedCurrent)) {
        const next = lines[i + 1];

        if (next) {
          const nextValue = getLineText(next);

          if (nextValue && !isSectionHeading(next)) {
            return nextValue;
          }
        }
      }
    }

    return "";
  }

  function extractEmailFromLines(lines) {
    for (const line of lines) {
      const match = getLineText(line).match(
        /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
      );

      if (match) return match[0];
    }

    return "";
  }

  function extractPhoneFromLines(lines) {
    for (const line of lines) {
      const matches = getLineText(line).match(
        /(?:\+?\d[\d\s().-]{7,}\d)/g
      );

      if (!matches) continue;

      for (const match of matches) {
        const digits = match.replace(/\D/g, "");

        if (digits.length >= 10 && digits.length <= 15) {
          return clean(match);
        }
      }
    }

    return "";
  }

  function extractURLByType(lines, type) {
    const patterns = {
      linkedin: /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/[^\s,;]+/i,
      github: /(?:https?:\/\/)?(?:www\.)?github\.com\/[^\s,;]+/i,
      portfolio: /(?:https?:\/\/)?[^\s,;]+\.(?:dev|me|io|com|in|net)\/?[^\s,;]*/i
    };

    const pattern = patterns[type];

    if (!pattern) return "";

    for (const line of lines) {
      const match = getLineText(line).match(pattern);

      if (match) return match[0].replace(/[.)]+$/, "");
    }

    return "";
  }

  function extractNameFromLines(lines, email, phone) {
    const excluded = [
      "resume",
      "curriculum vitae",
      "cv",
      "profile",
      "personal details",
      "contact details",
      "contact information"
    ];

    const candidates = lines
      .filter(line => {
        const value = getLineText(line);

        if (!value || value.length > 65) return false;
        if (isNoise(value)) return false;
        if (isSectionHeading(line)) return false;
        if (excluded.includes(normalizeHeading(value))) return false;
        if (email && value.includes(email)) return false;
        if (phone && value.includes(phone)) return false;
        if (/@/.test(value)) return false;
        if (/https?:\/\//i.test(value)) return false;
        if (/\d{5,}/.test(value)) return false;

        return /^[A-Za-z][A-Za-z .'-]*$/.test(value);
      })
      .slice(0, 12);

    if (!candidates.length) return "";

    const boldCandidate = candidates.find(line => line.bold);

    if (boldCandidate) return getLineText(boldCandidate);

    return getLineText(candidates[0]);
  }

  function extractLocationFromLines(lines) {
    const labels = [
      "location",
      "address",
      "current location",
      "residence",
      "based in"
    ];

    const labelled = findLabelValue(lines, labels);

    if (labelled) return labelled;

    // Do not guess a location from a college, company,
    // training provider, certification provider or university.
    // An unlabelled location is intentionally left undetected.
    return "";
  }

  function extractPersonalDetails(lines) {
    const email = extractEmailFromLines(lines);
    const phone = extractPhoneFromLines(lines);

    const personalLines = lines.slice(0, 18);

    return {
      fullName:
        findLabelValue(lines, ["full name", "name"]) ||
        extractNameFromLines(personalLines, email, phone),

      email:
        findLabelValue(lines, ["email", "email address", "e-mail"]) ||
        email,

      phone:
        findLabelValue(lines, ["phone", "phone number", "mobile", "contact number"]) ||
        phone,

      location: extractLocationFromLines(lines),

      linkedin:
        findLabelValue(lines, ["linkedin", "linkedin profile"]) ||
        extractURLByType(lines, "linkedin"),

      github:
        findLabelValue(lines, ["github", "github profile"]) ||
        extractURLByType(lines, "github"),

      portfolio:
        findLabelValue(lines, ["portfolio", "portfolio website"]) ||
        "",

      blog:
        findLabelValue(lines, ["blog", "personal blog", "website"]) ||
        "",

      profilePhoto: NOT_DETECTED
    };
  }

  function extractSummary(sectionMap, allLines) {
    const summaryLines = getSectionLines(sectionMap, "summary");

    if (summaryLines.length) {
      return getSectionText(summaryLines);
    }

    const labelled = findLabelValue(allLines, [
      "career objective",
      "professional summary",
      "objective",
      "profile summary"
    ]);

    return labelled || "";
  }

  function classifyEducationLevel(text) {
    const value = normalizeHeading(text);

    if (/\b(phd|doctorate|doctoral)\b/.test(value)) return "PhD";
    if (/\b(postgraduate|post graduate|masters|master of|mtech|mba|msc|ma)\b/.test(value)) {
      return "Postgraduate";
    }
    if (/\b(undergraduate|btech|b e|b e |bachelor|bsc|bca|degree)\b/.test(value)) {
      return "Undergraduate";
    }
    if (/\b(diploma)\b/.test(value)) return "Diploma";
    if (/\b(12th|xii|higher secondary|senior secondary|plus two|hss)\b/.test(value)) {
      return "12th";
    }
    if (/\b(10th|x|sslc|secondary school)\b/.test(value)) return "10th";

    return NOT_DETECTED;
  }

  function extractEducationEntries(lines) {
    if (!lines.length) return [];

    const entries = [];
    let current = [];

    const datePattern =
      /\b(?:19|20)\d{2}\b(?:\s*[-–—to]+\s*(?:present|current|(?:19|20)\d{2}))?/i;

    function saveCurrent() {
      const content = current.map(getLineText).filter(Boolean);

      if (!content.length) return;

      const combined = content.join(" | ");

      const years = combined.match(
        /\b(?:19|20)\d{2}\b/g
      ) || [];

      const cgpa = combined.match(
        /\b(?:CGPA|GPA|percentage|percent|score)\s*[:=-]?\s*\d+(?:\.\d+)?\s*(?:\/\s*\d+|%)?/i
      );

      const degreeLine = content.find(text =>
        /\b(btech|b\.tech|bachelor|b\.e|bca|bsc|mtech|mba|msc|diploma|higher secondary|senior secondary|sslc|12th|10th|phd)\b/i.test(text)
      ) || "";

      const institutionLine = content.find(text =>
        /\b(college|university|school|institute|institution|academy)\b/i.test(text)
      ) || "";

      entries.push({
        educationLevel: classifyEducationLevel(degreeLine || combined),
        institutionName: institutionLine || NOT_DETECTED,
        boardUniversity: NOT_DETECTED,
        courseDegree: degreeLine || NOT_DETECTED,
        specialization: NOT_DETECTED,
        startYear: years.length > 1 ? years[0] : NOT_DETECTED,
        endYear: years.length ? years[years.length - 1] : NOT_DETECTED,
        cgpaPercentage: cgpa ? cgpa[0] : NOT_DETECTED,
        rawText: combined
      });

      current = [];
    }

    for (let i = 0; i < lines.length; i++) {
      const text = getLineText(lines[i]);

      if (!text) continue;

      const isNewEntry =
        current.length > 0 &&
        (
          datePattern.test(text) ||
          /\b(btech|b\.tech|bachelor|bca|bsc|mtech|mba|msc|diploma|higher secondary|senior secondary|sslc)\b/i.test(text)
        ) &&
        current.some(item =>
          /\b(?:19|20)\d{2}\b/.test(getLineText(item))
        );

      if (isNewEntry) saveCurrent();

      current.push(lines[i]);
    }

    saveCurrent();

    return entries;
  }

  function extractSkills(lines) {
    const result = {
      programmingLanguages: [],
      webTechnologies: [],
      databases: [],
      frameworksLibraries: [],
      toolsPlatforms: [],
      softSkills: [],
      otherSkills: []
    };

    const categories = [
      {
        key: "programmingLanguages",
        pattern: /\b(java|python|c\+\+|c programming|javascript|typescript|c#|ruby|php|kotlin|swift|go|rust)\b/i
      },
      {
        key: "webTechnologies",
        pattern: /\b(html|html5|css|css3|javascript|react|angular|vue|node\.?js|bootstrap|tailwind)\b/i
      },
      {
        key: "databases",
        pattern: /\b(sql|mysql|postgresql|mongodb|oracle|sqlite|firebase|redis)\b/i
      },
      {
        key: "frameworksLibraries",
        pattern: /\b(spring|django|flask|express|react|tensorflow|pytorch|pandas|numpy|streamlit)\b/i
      },
      {
        key: "toolsPlatforms",
        pattern: /\b(git|github|docker|linux|windows|vscode|visual studio|arduino|aws|azure|figma)\b/i
      },
      {
        key: "softSkills",
        pattern: /\b(communication|leadership|teamwork|problem solving|adaptability|time management|creativity|collaboration)\b/i
      }
    ];

    const source = lines.map(getLineText).join(", ");

    const items = source
      .split(/[,;|•\n]+/)
      .map(clean)
      .filter(Boolean);

    for (const item of items) {
      let matched = false;

      for (const category of categories) {
        if (category.pattern.test(item)) {
          result[category.key].push(item);
          matched = true;
          break;
        }
      }

      if (!matched) result.otherSkills.push(item);
    }

    for (const key of Object.keys(result)) {
      result[key] = unique(result[key]);
    }

    return result;
  }

  function splitProjectBlocks(lines) {
    if (!lines.length) return [];

    const columns = groupLinesByColumn(lines);

    const sourceGroups = columns.isTwoColumn
      ? [columns.left, columns.right]
      : [sortVisualLines(lines)];

    const blocks = [];

    for (const group of sourceGroups) {
      let current = [];

      function saveBlock() {
        if (!current.length) return;

        const content = current.map(getLineText).filter(Boolean);

        if (content.length) blocks.push(content);

        current = [];
      }

      for (const line of group) {
        const text = getLineText(line);

        if (!text) continue;

        const datePresent =
          /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}\b/i.test(text) ||
          /\b(?:19|20)\d{2}\s*[-–—]\s*(?:present|current|(?:19|20)\d{2})\b/i.test(text);

        const titleLike =
          line.bold === true ||
          (
            text.length < 95 &&
            /^[A-Z0-9][A-Z0-9\s&:+()./'-]{4,}$/.test(text)
          );

        const hasContent = current.some(item =>
          getLineText(item).length > 20
        );

        if (current.length && titleLike && hasContent) {
          saveBlock();
        }

        current.push(line);

        if (datePresent && current.length > 1) {
          // Keep date with the project heading.
          // Do not split the project at its date.
        }
      }

      saveBlock();
    }

    return blocks;
  }

  function extractProjectTitle(block) {
    if (!block.length) return "";

    const candidate = block.find(text => {
      if (text.length > 120) return false;

      return (
        /^[A-Z0-9][A-Z0-9\s&:+()./'-]{4,}$/.test(text) ||
        /\bproject\b/i.test(text)
      );
    });

    return candidate || block[0] || "";
  }

  function extractProjectDate(block) {
    const text = block.join(" ");

    const match = text.match(
      /\b(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{1,2}[/-]\d{4}|(?:19|20)\d{2})\s*(?:[-–—]\s*(?:Present|Current|(?:19|20)\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}))?/i
    );

    return match ? match[0] : NOT_DETECTED;
  }

  function extractProjectTechnologies(text) {
    const match = text.match(
      /(?:technologies|tech stack|tools used|developed using|built using)\s*[:=-]\s*([^.;\n]+)/i
    );

    return match ? clean(match[1]) : NOT_DETECTED;
  }

  function extractProjects(lines) {
    const blocks = splitProjectBlocks(lines);

    return blocks
      .map(block => {
        const title = extractProjectTitle(block);
        const rawText = block.join("\n");

        return {
          projectName: title || NOT_DETECTED,
          projectType: NOT_DETECTED,
          technologiesUsed: extractProjectTechnologies(rawText),
          projectURL: NOT_DETECTED,
          projectDescription: block
            .filter(text => text !== title)
            .join(" ") || NOT_DETECTED,
          role: NOT_DETECTED,
          outcome: NOT_DETECTED,
          date: extractProjectDate(block),
          rawText
        };
      })
      .filter(project =>
        project.rawText &&
        project.rawText.length > 5
      );
  }

  // ==========================================
  // END OF PART 3
  // ==========================================
// ==========================================
  // PART 4: REMAINING EXTRACTION, RENDERING
  // AND INITIALIZATION
  // ==========================================

  function extractOpenSourceProjects(lines) {
    const blocks = splitProjectBlocks(lines);

    return blocks.map(block => {
      const rawText = block.join("\n");

      const urlMatch = rawText.match(
        /https?:\/\/[^\s]+/i
      );

      const organizationMatch = rawText.match(
        /(?:organization|organisation|company)\s*[:=-]\s*([^\n]+)/i
      );

      const contributionMatch = rawText.match(
        /(?:contribution|contribution type)\s*[:=-]\s*([^\n]+)/i
      );

      return {
        repositoryName: extractProjectTitle(block) || NOT_DETECTED,
        organization: organizationMatch ? clean(organizationMatch[1]) : NOT_DETECTED,
        projectURL: urlMatch ? urlMatch[0] : NOT_DETECTED,
        contributionType: contributionMatch ? clean(contributionMatch[1]) : NOT_DETECTED,
        technologiesUsed: extractProjectTechnologies(rawText),
        description: rawText,
        outcome: NOT_DETECTED,
        rawText
      };
    });
  }

  function extractExperience(lines) {
    if (!lines.length) return [];

    const blocks = splitProjectBlocks(lines);

    return blocks.map(block => {
      const rawText = block.join("\n");

      const dateMatch = rawText.match(
        /\b(?:(?:19|20)\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4})\s*(?:[-–—]\s*(?:Present|Current|(?:19|20)\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}))?/i
      );

      const title = block[0] || "";

      return {
        company: NOT_DETECTED,
        position: title || NOT_DETECTED,
        employmentType: /\bintern(ship)?\b/i.test(rawText) ? "Internship" : NOT_DETECTED,
        startDate: dateMatch ? dateMatch[0].split(/[-–—]/)[0].trim() : NOT_DETECTED,
        endDate: dateMatch && /[-–—]/.test(dateMatch[0])
          ? dateMatch[0].split(/[-–—]/).slice(1).join("-").trim()
          : NOT_DETECTED,
        responsibilities: block.slice(1).join(" ") || NOT_DETECTED,
        rawText
      };
    });
  }

  function extractResponsibilities(lines) {
    if (!lines.length) return [];

    const blocks = splitProjectBlocks(lines);

    return blocks.map(block => ({
      designation: block[0] || NOT_DETECTED,
      organization: NOT_DETECTED,
      startDate: NOT_DETECTED,
      endDate: NOT_DETECTED,
      contributions: block.slice(1).join(" ") || NOT_DETECTED,
      rawText: block.join("\n")
    }));
  }

  function extractCertifications(lines) {
    if (!lines.length) return [];

    const blocks = splitProjectBlocks(lines);

    return blocks.map(block => {
      const rawText = block.join("\n");

      const dateMatch = rawText.match(
        /\b(?:(?:19|20)\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4})\b/i
      );

      const organizationMatch = rawText.match(
        /(?:issued by|issuing organization|provider|organization)\s*[:=-]\s*([^\n]+)/i
      );

      const urlMatch = rawText.match(/https?:\/\/[^\s]+/i);

      return {
        certificationName: block[0] || NOT_DETECTED,
        issuingOrganization: organizationMatch ? clean(organizationMatch[1]) : NOT_DETECTED,
        date: dateMatch ? dateMatch[0] : NOT_DETECTED,
        certificateURL: urlMatch ? urlMatch[0] : NOT_DETECTED,
        description: block.slice(1).join(" ") || NOT_DETECTED
      };
    });
  }

  function extractAchievements(lines) {
    if (!lines.length) return [];

    return splitProjectBlocks(lines).map(block => ({
      achievementName: block[0] || NOT_DETECTED,
      awardingBody: NOT_DETECTED,
      date: extractProjectDate(block),
      description: block.slice(1).join(" ") || NOT_DETECTED
    }));
  }

  function extractAdditionalInformation(lines) {
    const rawText = getSectionText(lines);

    const languages = findLabelValue(lines, [
      "languages",
      "languages known",
      "language proficiency"
    ]);

    const interests = findLabelValue(lines, [
      "areas of interest",
      "interests",
      "areas of expertise"
    ]);

    return {
      languagesKnown: languages || NOT_DETECTED,
      areasOfInterest: interests || NOT_DETECTED,
      otherInformation: rawText || NOT_DETECTED
    };
  }

  function formatValue(value) {
    if (Array.isArray(value)) {
      return value.length
        ? value.map(item => clean(item)).filter(Boolean).join(", ")
        : NOT_DETECTED;
    }

    if (value === null || value === undefined || value === "") {
      return NOT_DETECTED;
    }

    return String(value);
  }

  function renderField(label, value, optional = false) {
    const displayValue = formatValue(value);

    return `
      <div class="extracted-field">
        <strong>${escapeHTML(label)}${optional ? " (Optional)" : ""}:</strong>
        <span>${escapeHTML(displayValue)}</span>
      </div>
    `;
  }

  function renderRecord(title, fields) {
    return `
      <div class="extracted-record">
        <h4>${escapeHTML(title)}</h4>
        ${fields.join("")}
      </div>
    `;
  }

  function renderArraySection(items, title, fieldDefinitions) {
    if (!items || !items.length) {
      return renderRecord(title, [
        renderField("Details", NOT_DETECTED)
      ]);
    }

    return items.map((item, index) => {
      const fields = fieldDefinitions.map(field =>
        renderField(
          field.label,
          item[field.key],
          Boolean(field.optional)
        )
      );

      return renderRecord(
        `${title} ${index + 1}`,
        fields
      );
    }).join("");
  }

  function renderStandardizedSections(data) {
    const personal = data.personalDetails;
    const skills = data.skills;
    const education = data.education;
    const projects = data.projects;
    const openSource = data.openSource;
    const experience = data.experience;
    const responsibilities = data.responsibilities;
    const certifications = data.certifications;
    const achievements = data.achievements;
    const additional = data.additionalInformation;

    const sections = [];

    sections.push(`
      <section class="standard-section">
        <h3>1. PERSONAL DETAILS</h3>
        ${renderField("Full Name", personal.fullName)}
        ${renderField("Email Address", personal.email)}
        ${renderField("Phone Number", personal.phone)}
        ${renderField("Location", personal.location)}
        ${renderField("LinkedIn Profile", personal.linkedin, true)}
        ${renderField("GitHub Profile", personal.github, true)}
        ${renderField("Portfolio Website", personal.portfolio, true)}
        ${renderField("Personal Blog", personal.blog, true)}
        ${renderField("Profile Photo", personal.profilePhoto, true)}
      </section>
    `);

    sections.push(`
      <section class="standard-section">
        <h3>2. CAREER OBJECTIVE / PROFESSIONAL SUMMARY</h3>
        ${renderField("Career Objective / Professional Summary", data.summary)}
        ${renderField("Description", data.summary)}
      </section>
    `);

    sections.push(`
      <section class="standard-section">
        <h3>3. EDUCATION</h3>
        ${renderArraySection(education, "Education", [
          { label: "Education Level", key: "educationLevel" },
          { label: "Institution Name", key: "institutionName" },
          { label: "Board / University", key: "boardUniversity" },
          { label: "Course / Degree", key: "courseDegree" },
          { label: "Specialization", key: "specialization" },
          { label: "Start Year", key: "startYear" },
          { label: "End / Completion Year", key: "endYear" },
          { label: "CGPA / Percentage", key: "cgpaPercentage" }
        ])}
      </section>
    `);

    sections.push(`
      <section class="standard-section">
        <h3>4. SKILLS</h3>
        ${renderField("Programming Languages", skills.programmingLanguages)}
        ${renderField("Web Technologies", skills.webTechnologies)}
        ${renderField("Databases", skills.databases)}
        ${renderField("Frameworks & Libraries", skills.frameworksLibraries)}
        ${renderField("Tools & Platforms", skills.toolsPlatforms)}
        ${renderField("Soft Skills", skills.softSkills)}
        ${renderField("Other Skills / Strengths", skills.otherSkills)}
      </section>
    `);

    sections.push(`
      <section class="standard-section">
        <h3>5. PROJECTS</h3>
        <h4>Projects</h4>
        ${renderArraySection(projects, "Project", [
          { label: "Project Name", key: "projectName" },
          { label: "Project Type", key: "projectType" },
          { label: "Technologies Used", key: "technologiesUsed" },
          { label: "Project URL", key: "projectURL", optional: true },
          { label: "Project Description", key: "projectDescription" },
          { label: "Role / Individual Contribution", key: "role" },
          { label: "Outcome / Results", key: "outcome", optional: true }
        ])}
        <h4>Open-Source Projects & Contributions</h4>
        ${renderArraySection(openSource, "Open-Source Contribution", [
          { label: "Repository / Project Name", key: "repositoryName" },
          { label: "Organization", key: "organization" },
          { label: "Project URL", key: "projectURL" },
          { label: "Contribution Type", key: "contributionType" },
          { label: "Technologies Used", key: "technologiesUsed" },
          { label: "Description", key: "description" },
          { label: "Outcome / Impact", key: "outcome" }
        ])}
      </section>
    `);

    sections.push(`
      <section class="standard-section">
        <h3>6. PROFESSIONAL / INTERNSHIP EXPERIENCE</h3>
        ${renderArraySection(experience, "Experience", [
          { label: "Company / Organization", key: "company" },
          { label: "Position / Job Title", key: "position" },
          { label: "Employment Type", key: "employmentType" },
          { label: "Start Date", key: "startDate" },
          { label: "End Date", key: "endDate" },
          { label: "Responsibilities & Achievements", key: "responsibilities" }
        ])}
        <p class="extraction-helper">
          STAR method: Situation, Task, Action and Result.
          Explain responsibilities, challenges, actions taken and measurable outcomes.
        </p>
      </section>
    `);

    sections.push(`
      <section class="standard-section">
        <h3>7. POSITIONS OF RESPONSIBILITY</h3>
        ${renderArraySection(responsibilities, "Position", [
          { label: "Designation / Position", key: "designation" },
          { label: "Club / Organization", key: "organization" },
          { label: "Start Date", key: "startDate" },
          { label: "End Date", key: "endDate" },
          { label: "Responsibilities & Contributions", key: "contributions" }
        ])}
        <p class="extraction-helper">
          STAR method: Explain leadership, teamwork, organizational responsibilities
          and the results of your contributions.
        </p>
      </section>
    `);

    sections.push(`
      <section class="standard-section">
        <h3>8. CERTIFICATIONS & ACHIEVEMENTS</h3>
        <h4>Certifications</h4>
        ${renderArraySection(certifications, "Certification", [
          { label: "Certification Name", key: "certificationName" },
          { label: "Issuing Organization", key: "issuingOrganization" },
          { label: "Date / Year", key: "date" },
          { label: "Certificate URL", key: "certificateURL", optional: true }
        ])}
        <h4>Achievements & Awards</h4>
        ${renderArraySection(achievements, "Achievement", [
          { label: "Achievement / Award Name", key: "achievementName" },
          { label: "Awarding Body", key: "awardingBody" },
          { label: "Date", key: "date" },
          { label: "Description", key: "description" }
        ])}
      </section>
    `);

    sections.push(`
      <section class="standard-section">
        <h3>9. ADDITIONAL INFORMATION</h3>
        ${renderField("Languages Known", additional.languagesKnown)}
        ${renderField("Areas of Interest", additional.areasOfInterest)}
        ${renderField("Other Relevant Information", additional.otherInformation, true)}
      </section>
    `);

    return sections.join("");
  }

  function renderExtractionOutput(data) {
    let container = document.getElementById("standardizedExtractionOutput");

    if (!container) {
      container = document.createElement("div");
      container.id = "standardizedExtractionOutput";
      container.className = "standardized-extraction-output";

      const target =
        document.querySelector(".extraction-content") ||
        document.querySelector(".details-container") ||
        document.querySelector("main") ||
        document.body;

      target.appendChild(container);
    }

    container.innerHTML = renderStandardizedSections(data);
  }

  function updateExistingElements(data, file) {
    const personal = data.personalDetails;

    const assignments = {
      extractedName: personal.fullName,
      fullName: personal.fullName,
      email: personal.email,
      phone: personal.phone,
      location: personal.location,
      linkedin: personal.linkedin,
      github: personal.github,
      summary: data.summary,
      uploadedFileName: file.name || "Uploaded resume",
      uploadedFileSize: `${(file.size / 1024).toFixed(1)} KB`,
      detailsCount: String(
        Object.values(personal).filter(value =>
          value && value !== NOT_DETECTED
        ).length
      )
    };

    for (const [id, value] of Object.entries(assignments)) {
      const element = document.getElementById(id);

      if (element) element.textContent = formatValue(value);
    }

    const profileStatus = document.getElementById("profileStatus");

    if (profileStatus) {
      profileStatus.textContent = "Extraction completed";
    }

    const message = document.getElementById("extractionMessage");

    if (message) {
      message.textContent =
        "Resume information has been extracted and organized into nine sections.";
    }

    const skillsList = document.getElementById("skillsList");

    if (skillsList) {
      skillsList.textContent = formatValue(
        Object.values(data.skills).flat()
      );
    }

    const educationEntry = document.getElementById("educationEntry");

    if (educationEntry) {
      educationEntry.textContent = data.education
        .map(item => item.rawText)
        .join("\n") || NOT_DETECTED;
    }

    const projectEntry = document.getElementById("projectEntry");

    if (projectEntry) {
      projectEntry.textContent = data.projects
        .map(item => item.rawText)
        .join("\n\n") || NOT_DETECTED;
    }

    const experienceEntry = document.getElementById("experienceEntry");

    if (experienceEntry) {
      experienceEntry.textContent = data.experience
        .map(item => item.rawText)
        .join("\n\n") || NOT_DETECTED;
    }
  }

  function buildExtractionData(lines, file) {
    const sectionMap = detectSections(lines);

    const personalLines = lines.filter(line => {
      const text = getLineText(line);
      return text && !isNoise(text);
    });

    const personalDetails = extractPersonalDetails(personalLines);

    const skillsLines = getSectionLines(sectionMap, "skills");
    const educationLines = getSectionLines(sectionMap, "education");
    const projectLines = getSectionLines(sectionMap, "projects");
    const openSourceLines = getSectionLines(sectionMap, "openSource");
    const experienceLines = getSectionLines(sectionMap, "experience");
    const responsibilityLines = getSectionLines(sectionMap, "responsibility");
    const certificationLines = getSectionLines(sectionMap, "certifications");
    const achievementLines = getSectionLines(sectionMap, "achievements");
    const additionalLines = getSectionLines(sectionMap, "additional");

    const skills = extractSkills(skillsLines);

    const data = {
      fileName: file.name || "Uploaded resume",
      extractedAt: new Date().toISOString(),

      personalDetails,

      summary: extractSummary(sectionMap, lines),

      education: extractEducationEntries(educationLines),

      skills,

      projects: extractProjects(projectLines),

      openSource: extractOpenSourceProjects(openSourceLines),

      experience: extractExperience(experienceLines),

      responsibilities: extractResponsibilities(responsibilityLines),

      certifications: extractCertifications(certificationLines),

      achievements: extractAchievements(achievementLines),

      additionalInformation:
        extractAdditionalInformation(additionalLines),

      sections: sectionMap
    };

    // Keep legacy properties available for compatibility
    // with the existing Edit Resume page.
    data.fullName = personalDetails.fullName;
    data.email = personalDetails.email;
    data.phone = personalDetails.phone;
    data.location = personalDetails.location;
    data.linkedin = personalDetails.linkedin;
    data.github = personalDetails.github;
    data.portfolio = personalDetails.portfolio;
    data.blog = personalDetails.blog;

    return data;
  }

  function saveExtractionData(data) {
    try {
      sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify(data)
      );

      return true;
    } catch (error) {
      console.error("CareerFit: Could not save extracted data.", error);
      return false;
    }
  }

  function enableContinue() {
    const continueLink = document.querySelector(".primary-button");

    if (!continueLink) return;

    continueLink.href = "../edit_resume/edit_resume.html";
    continueLink.removeAttribute("aria-disabled");
    continueLink.style.pointerEvents = "";
    continueLink.style.opacity = "";
  }

  function disableContinue() {
    const continueLink = document.querySelector(".primary-button");

    if (!continueLink) return;

    continueLink.setAttribute("aria-disabled", "true");
    continueLink.style.pointerEvents = "none";
    continueLink.style.opacity = "0.5";
  }

  function showExtractionError(message) {
    const status = document.getElementById("profileStatus");
    const output = document.getElementById("extractionMessage");

    if (status) status.textContent = "Extraction failed";
    if (output) output.textContent = message;

    console.error("CareerFit extraction:", message);
  }

  async function runExtraction() {
    disableContinue();

    try {
      const file = await getUploadedFile();

      if (!file) {
        throw new Error(
          "No uploaded resume was found. Please return to Upload Resume and select a PDF."
        );
      }

      const pdfData = await extractPDF(file);

      if (!pdfData || !pdfData.lines || !pdfData.lines.length) {
        throw new Error(
          "No readable text was detected in this PDF. Scanned PDFs require OCR."
        );
      }

      const data = buildExtractionData(pdfData.lines, file);

      const saved = saveExtractionData(data);

      if (!saved) {
        throw new Error(
          "Extracted information could not be saved in this browser session."
        );
      }

      renderExtractionOutput(data);
      updateExistingElements(data, file);
      enableContinue();

      console.log(
        "CareerFit: Resume extraction completed.",
        data
      );

    } catch (error) {
      showExtractionError(
        error.message || "Something went wrong while extracting your resume."
      );
    }
  }

  // ==========================================
  // PAGE INITIALIZATION
  // ==========================================

  document.addEventListener("DOMContentLoaded", () => {
    disableContinue();
    runExtraction();
  });

  // ==========================================
  // END OF PART 4
  // ==========================================

})();