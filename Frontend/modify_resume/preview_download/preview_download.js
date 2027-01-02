/* =========================================================
   CAREERFIT - PAGE 6: PREVIEW & DOWNLOAD
   Reads Page 4 data from localStorage and the selected
   template number from sessionStorage. All user text is
   escaped before being inserted into the template.
   ========================================================= */
(function () {
  "use strict";

  const STORAGE_KEY = "careerfit_edit_resume_data";
  const TEMPLATE_KEY = "careerFitSelectedTemplate";
  const TEMPLATE_BASE = "../template_selection/templates/";
  const frame = document.getElementById("resumePreview");
  const nameEl = document.getElementById("templateName");
  const labelEl = document.getElementById("selectedTemplateLabel");
  const button = document.getElementById("downloadButton");
  const note = document.getElementById("downloadNote");

  let selected = "1";
  let resumeData = null;
  let frameReady = false;

  function readJSON(storage, key) {
    try {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      console.error("CareerFit Page 6: could not read " + key, error);
      return null;
    }
  }

  function isObject(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }

  function text(value) {
    if (value == null || value === false) return "";
    if (Array.isArray(value)) return value.map(text).filter(Boolean).join(", ");
    if (isObject(value)) return text(value.name || value.title || value.value || value.label || value.text);
    const result = String(value).trim();
    return result === "Not detected" ? "" : result;
  }

  function list(value) {
    return Array.isArray(value) ? value.filter(isObject) : [];
  }

  function esc(value) {
    return text(value).replace(/[&<>"']/g, function (char) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char];
    });
  }

  function lines(value) {
    const valueText = text(value);
    if (!valueText) return "";
    return esc(valueText).replace(/\r\n|\r|\n/g, "<br>");
  }

  function url(value) {
    const valueText = text(value);
    if (!valueText) return "";
    const full = /^[a-z][a-z0-9+.-]*:\/\//i.test(valueText) ? valueText : "https://" + valueText;
    try {
      const parsed = new URL(full);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
      return '<a href="' + esc(parsed.href) + '" target="_blank" rel="noopener noreferrer">' + esc(valueText) + "</a>";
    } catch (error) {
      return esc(valueText);
    }
  }

  function field(label, value, link) {
    const valueText = text(value);
    if (!valueText) return "";
    return '<p><strong>' + esc(label) + ":</strong> " + (link ? url(valueText) : lines(valueText)) + "</p>";
  }

  function entry(title, meta, parts, className) {
    const body = (parts || []).filter(Boolean).join("");
    if (!text(title) && !text(meta) && !body) return "";
    return '<article class="' + (className || "entry") + '">' +
      (text(title) ? "<h3>" + esc(title) + "</h3>" : "") +
      (text(meta) ? '<p class="cf-meta">' + esc(meta) + "</p>" : "") +
      body + "</article>";
  }

  function bulletText(value) {
    const raw = text(value);
    if (!raw) return "";
    const items = raw.split(/\r\n|\r|\n/).map(x => x.replace(/^\s*[-•*]\s*/, "").trim()).filter(Boolean);
    if (items.length > 1) return "<ul>" + items.map(x => "<li>" + esc(x) + "</li>").join("") + "</ul>";
    return "<p>" + lines(raw) + "</p>";
  }

  function dateRange(start, end, current) {
    const a = text(start), b = current ? "Present" : text(end);
    return [a, b].filter(Boolean).join(" – ");
  }

  function skillGroups(data) {
    const s = isObject(data.skills) ? data.skills : {};
    return [
      ["Programming Languages", s.programmingLanguages],
      ["Web Technologies", s.webTechnologies],
      ["Databases", s.databases],
      ["Frameworks & Libraries", s.frameworksLibraries],
      ["Tools & Platforms", s.toolsPlatforms],
      ["Soft Skills", s.softSkills],
      ["Other Skills / Strengths", s.otherSkills]
    ].map(([label, values]) => ({ label, value: Array.isArray(values) ? values.map(text).filter(Boolean).join(", ") : text(values) }))
      .filter(item => item.value);
  }

  function findSection(doc, id, headingTerms) {
    if (id) {
      const byId = doc.getElementById(id);
      if (byId) return byId;
    }
    const wanted = (headingTerms || []).map(x => x.toLowerCase());
    return Array.from(doc.querySelectorAll("section")).find(section => {
      const heading = section.querySelector("h2");
      const title = heading ? heading.textContent.trim().toLowerCase() : "";
      return wanted.some(term => title === term || title.includes(term));
    }) || null;
  }

  function replaceSection(section, html, keepHeading) {
    if (!section) return;
    const heading = keepHeading === false ? null : section.querySelector("h2");
    section.innerHTML = (heading ? heading.outerHTML : "") + html;
    section.hidden = !html.trim();
  }

  function replaceHeader(doc, data, templateNumber) {
    const p = isObject(data.personalDetails) ? data.personalDetails : {};
    const fullName = text(p.fullName) || " ";
    const email = text(p.email), phone = text(p.phone), location = text(p.location);
    const linkedin = text(p.linkedin), github = text(p.github), portfolio = text(p.portfolio), blog = text(p.blog);
    const photo = text(p.profilePhoto);

    const nameNode = doc.querySelector(".full-name") ||
      (templateNumber === "1" ? doc.querySelector(".identity h1") : null) ||
      doc.querySelector(".hero h1");
    if (nameNode) nameNode.textContent = fullName;

    const roleNode = doc.querySelector(".role");
    if (roleNode) {
      roleNode.textContent = "";
      roleNode.hidden = true; // Page 4 does not collect a separate professional title.
    }

    if (templateNumber === "1") {
      const contactList = doc.querySelector(".contact-list");
      const spans = doc.querySelectorAll(".contact-list li span");
      [email, phone, location, linkedin, github].forEach((value, index) => {
        if (spans[index]) {
          spans[index].textContent = value;
          spans[index].closest("li").hidden = !value;
        }
      });
      if (contactList) {
        [portfolio, blog].forEach((value, index) => {
          if (!value) return;
          const li = doc.createElement("li");
          const span = doc.createElement("span");
          span.textContent = (index === 0 ? "Portfolio: " : "Blog: ") + value;
          li.appendChild(span);
          contactList.appendChild(li);
        });
      }
      const photoFrame = doc.querySelector(".photo-frame");
      const photoNode = doc.querySelector(".profile-photo");
      if (photoNode && photo) { photoNode.src = photo; photoNode.hidden = false; }
      if (photoFrame) photoFrame.hidden = !photo;
      const fallback = doc.querySelector(".photo-fallback");
      if (fallback) fallback.hidden = true;
    } else if (templateNumber === "2" || templateNumber === "3") {
      const contacts = doc.querySelectorAll(".contact-line span");
      [email, phone, location].forEach((value, index) => {
        if (contacts[index]) { contacts[index].textContent = value; contacts[index].hidden = !value; }
      });
      const links = Array.from(doc.querySelectorAll(".profile-link"));
      [linkedin, github, portfolio, blog].forEach((value, index) => {
        let line = links[index];
        if (!line && value) {
          line = doc.createElement("p");
          line.className = "profile-link";
          doc.querySelector(".resume-header").appendChild(line);
        }
        if (line) {
          line.textContent = value ? (["LinkedIn: ", "GitHub: ", "Portfolio: ", "Personal Blog: "][index] + value) : "";
          line.hidden = !value;
        }
      });
      if (templateNumber === "3") {
        const photoBox = doc.querySelector(".photo-frame");
        if (photoBox && photo) {
          photoBox.innerHTML = '<img class="profile-photo" alt="Profile photograph" src="' + esc(photo) + '">';
        } else if (photoBox) photoBox.hidden = true;
      }
    } else if (templateNumber === "4") {
      const contact = doc.getElementById("personal-details");
      if (contact) {
        const h = contact.querySelector("h2");
        contact.innerHTML = (h ? h.outerHTML : "<h2>CONTACT</h2>") +
          field("Phone", phone) + field("Email", email) + field("Location", location) +
          field("LinkedIn", linkedin, true) + field("GitHub", github, true) +
          field("Portfolio", portfolio, true) + field("Personal Blog", blog, true);
        contact.hidden = !(email || phone || location || linkedin || github || portfolio || blog);
      }
      const photoBox = doc.querySelector(".photo-placeholder");
      if (photoBox && photo) photoBox.outerHTML = '<img class="photo-placeholder profile-photo" alt="Profile photograph" src="' + esc(photo) + '">';
      else if (photoBox) photoBox.hidden = true;
    } else {
      const contacts = doc.querySelector(".contacts") || doc.querySelector(".contact-bar");
      if (contacts) {
        const values = [email, phone, location, linkedin, github, portfolio, blog];
        const items = Array.from(contacts.children);
        values.forEach((value, index) => {
          let item = items[index];
          if (!item && value) {
            item = doc.createElement("div");
            item.className = "contact-item";
            contacts.appendChild(item);
          }
          if (item) {
            // Preserve the template icon, but replace the placeholder span completely.
            let valueNode = item.querySelector("span");
            if (!valueNode) {
              valueNode = doc.createElement("span");
              item.appendChild(valueNode);
            }
            valueNode.textContent = value || "";
            item.hidden = !value;
          }
        });
        contacts.hidden = !values.some(Boolean);
      }
      const photoBox = doc.querySelector(".photo") || doc.querySelector(".photo-frame") || doc.querySelector(".photo-placeholder");
      if (photoBox) {
        if (photo) {
          let image = photoBox.querySelector("img");
          if (!image) { photoBox.innerHTML = ""; image = doc.createElement("img"); photoBox.appendChild(image); }
          image.alt = "Profile photograph";
          image.src = photo;
          photoBox.hidden = false;
        } else {
          photoBox.hidden = true;
        }
      }
    }
  }

  function renderEducation(data, templateNumber) {
    const items = list(data.education);
    return items.map(item => {
      const title = [text(item.educationLevel), text(item.degree)].filter(Boolean).join(" – ");
      const meta = text(item.institutionName);
      const parts = [
        field("Board / University", item.boardUniversity),
        field("Specialization", item.specialization),
        field("Period", dateRange(item.startYear, item.endYear)),
        field("CGPA / Percentage", item.cgpaPercentage)
      ];
      const cls = templateNumber === "5" ? "side-item" : templateNumber === "6" ? "side-entry" : "entry";
      return entry(title || meta, title ? meta : "", parts, cls);
    }).join("");
  }

  function renderSkills(data, templateNumber) {
    const groups = skillGroups(data);
    if (!groups.length) return "";
    if (templateNumber === "1") return '<ul class="bullet-list">' + groups.map(g => "<li><strong>" + esc(g.label) + ":</strong> " + esc(g.value) + "</li>").join("") + "</ul>";
    if (templateNumber === "2" || templateNumber === "3") return groups.map(g => '<p class="skill-line"><strong>' + esc(g.label) + ":</strong> " + esc(g.value) + "</p>").join("");
    if (templateNumber === "4") return '<ul class="skills-list">' + groups.map(g => "<li><strong>" + esc(g.label) + ":</strong> " + esc(g.value) + "</li>").join("") + "</ul>";
    return groups.map(g => '<div class="skill"><strong>' + esc(g.label) + "</strong><p>" + esc(g.value) + "</p></div>").join("");
  }

  function renderProjects(data, templateNumber) {
    return list(data.projects).map(item => {
      const meta = [text(item.projectType), text(item.technologiesUsed), text(item.timeline)].filter(Boolean).join(" · ");
      const parts = [
        field("Project URL", item.projectUrl, true),
        field("Description", item.description),
        field("Role / Contribution", item.role),
        field("Outcome / Results", item.outcome)
      ];
      const cls = templateNumber === "5" ? "entry" : templateNumber === "6" ? "side-entry" : "entry";
      return entry(item.projectName, meta, parts, cls);
    }).join("");
  }

  function renderOpenSource(data, templateNumber) {
    return list(data.openSourceProjects).map(item => {
      const meta = [text(item.organization), text(item.contributionType), text(item.technologiesUsed)].filter(Boolean).join(" · ");
      const parts = [
        field("Repository URL", item.repositoryUrl, true),
        field("Description", item.description),
        field("Outcome / Impact", item.outcome)
      ];
      const cls = templateNumber === "6" ? "main-entry" : "entry";
      return entry(item.repositoryName, meta, parts, cls);
    }).join("");
  }

  function renderExperience(data, templateNumber) {
    return list(data.experience).map(item => {
      const meta = [text(item.company), text(item.employmentType), dateRange(item.startDate, item.endDate, item.currentlyWorking)].filter(Boolean).join(" · ");
      const parts = [bulletText(item.responsibilities)];
      return entry(item.position, meta, parts, templateNumber === "6" ? "main-entry" : "entry");
    }).join("");
  }

  function renderResponsibilities(data, templateNumber) {
    return list(data.positionsOfResponsibility).map(item => {
      const meta = [text(item.organization), dateRange(item.startDate, item.endDate, item.currentlyWorking)].filter(Boolean).join(" · ");
      return entry(item.designation, meta, [bulletText(item.contributions)], templateNumber === "6" ? "main-entry" : "entry");
    }).join("");
  }

  function renderCertifications(data, templateNumber) {
    return list(data.certifications).map(item => {
      const meta = [text(item.issuingOrganization), text(item.date)].filter(Boolean).join(" · ");
      const parts = [field("Credential URL", item.credentialUrl, true)];
      return entry(item.name, meta, parts, templateNumber === "5" ? "side-item" : templateNumber === "6" ? "side-entry" : "entry compact-entry");
    }).join("");
  }

  function renderAchievements(data, templateNumber) {
    return list(data.achievements).map(item => {
      const meta = [text(item.awardingBody), text(item.date)].filter(Boolean).join(" · ");
      return entry(item.name, meta, [field("Description", item.description)], templateNumber === "5" ? "side-item" : templateNumber === "6" ? "side-entry" : "entry compact-entry");
    }).join("");
  }

  function renderAdditional(data) {
    const a = isObject(data.additionalInfo) ? data.additionalInfo : {};
    return field("Languages Known", Array.isArray(a.languages) ? a.languages.join(", ") : a.languages) +
      field("Areas of Interest", Array.isArray(a.interests) ? a.interests.join(", ") : a.interests) +
      field("Other Relevant Information", a.otherInformation);
  }

  function addRuntimeStyles(doc) {
    if (doc.getElementById("careerfit-dynamic-style")) return;
    const style = doc.createElement("style");
    style.id = "careerfit-dynamic-style";
    style.textContent = `
      @page { size: A4; }
      html, body { max-width: 210mm; }
      .cf-meta { margin-top: 2px; }
      .resume { height: auto !important; overflow: visible !important; }
      .resume section[hidden], .resume .section[hidden], section[hidden], [hidden] { display:none !important; }
      .profile-photo { object-fit: cover; }
      @media print {
        html, body { width: 210mm !important; max-width: 210mm !important; }
        body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .resume, main { max-width: 100% !important; }
        .resume { height: auto !important; min-height: 0 !important; overflow: visible !important; }
        article, .entry, .side-entry, .side-item { break-inside: avoid; page-break-inside: avoid; }
        h2, h3 { break-after: avoid; page-break-after: avoid; }
        a { color: inherit; text-decoration: none; }
      }`;
    doc.head.appendChild(style);
  }

  function renderTemplate() {
    if (!frame.contentDocument || !resumeData) return;
    const doc = frame.contentDocument;
    if (!doc.body) return;
    addRuntimeStyles(doc);
    replaceHeader(doc, resumeData, selected);

    const summary = text(resumeData.careerObjectiveSummary);
    let section = findSection(doc, "career-objective", ["career objective", "career objective / professional summary"]);
    if (!section && selected === "6") section = findSection(doc, null, ["career objective"]);
    if (section) replaceSection(section, summary ? "<p>" + lines(summary) + "</p>" : "");
    if (selected === "6") {
      const duplicate = Array.from(doc.querySelectorAll("section")).find(s => {
        const h = s.querySelector("h2");
        return h && /professional summary/i.test(h.textContent);
      });
      if (duplicate) duplicate.hidden = true;
    }

    section = findSection(doc, "education", ["education"]);
    if (section) replaceSection(section, renderEducation(resumeData, selected));

    section = findSection(doc, "skills", ["skills", "technical skills"]);
    if (section) replaceSection(section, renderSkills(resumeData, selected));

    section = findSection(doc, "projects", ["projects", "academic / personal projects"]);
    if (section) {
      const openSection = doc.getElementById("open-source-contributions") ||
        Array.from(doc.querySelectorAll("section")).find(s => {
          const h = s.querySelector("h2");
          return h && /open-source projects/i.test(h.textContent);
        });
      const projectsHtml = renderProjects(resumeData, selected);
      const openHtml = renderOpenSource(resumeData, selected);
      if (openSection && openSection !== section && openSection.parentElement === section) {
        const oh = openSection.querySelector("h2, h3");
        openSection.innerHTML = (oh ? oh.outerHTML : "<h3>Open-Source Projects &amp; Contributions</h3>") + openHtml;
        openSection.hidden = !list(resumeData.openSourceProjects).length;
        replaceSection(section, projectsHtml + openSection.outerHTML);
      } else if (openSection && openSection !== section) {
        replaceSection(section, projectsHtml);
        replaceSection(openSection, openHtml);
      } else {
        replaceSection(section, projectsHtml + (openHtml ? '<div class="cf-open-source"><h3 class="' + (selected === "4" ? "subsection-title" : "") + '">Open-Source Projects &amp; Contributions</h3>' + openHtml + "</div>" : ""));
      }
    } else {
      section = findSection(doc, "open-source-contributions", ["open-source projects & contributions"]);
      if (section) replaceSection(section, renderOpenSource(resumeData, selected));
    }

    section = findSection(doc, "experience", ["professional / internship experience", "experience"]);
    if (section) replaceSection(section, renderExperience(resumeData, selected));

    section = findSection(doc, "positions-of-responsibility", ["positions of responsibility"]);
    if (section) replaceSection(section, renderResponsibilities(resumeData, selected));

    const certSection = doc.getElementById("certifications");
    const achievementSection = doc.getElementById("achievements");
    if (certSection && certSection.tagName.toLowerCase() !== "section") {
      const h = certSection.querySelector("h3");
      certSection.innerHTML = (h ? h.outerHTML : "<h3>Certifications</h3>") + renderCertifications(resumeData, selected);
      certSection.hidden = !list(resumeData.certifications).length;
    } else {
      section = findSection(doc, "certifications", ["certifications"]);
      if (section) replaceSection(section, renderCertifications(resumeData, selected));
    }
    if (achievementSection && achievementSection.tagName.toLowerCase() !== "section") {
      const h = achievementSection.querySelector("h3");
      achievementSection.innerHTML = (h ? h.outerHTML : "<h3>Achievements &amp; Awards</h3>") + renderAchievements(resumeData, selected);
      achievementSection.hidden = !list(resumeData.achievements).length;
    } else {
      section = findSection(doc, "achievements", ["achievements & awards", "achievements"]);
      if (section) replaceSection(section, renderAchievements(resumeData, selected));
    }

    const combinedCertSection = doc.getElementById("certifications-achievements");
    if (combinedCertSection) {
      combinedCertSection.hidden = !list(resumeData.certifications).length && !list(resumeData.achievements).length;
    }

    section = findSection(doc, "additional-information", ["additional information"]);
    if (section) replaceSection(section, renderAdditional(resumeData));

    doc.documentElement.setAttribute("data-careerfit-populated", "true");
    frameReady = true;
    if (note) note.textContent = "Your edited resume details are loaded. Select Download PDF to open the print dialog and save the A4 resume as a PDF.";
  }

  function loadTemplate() {
    frameReady = false;
    frame.src = TEMPLATE_BASE + "template%20" + selected + ".html";
  }

  try {
    const saved = sessionStorage.getItem(TEMPLATE_KEY);
    const match = saved && String(saved).match(/^[1-6]$/);
    if (match) selected = match[0];
  } catch (error) {
    console.warn("CareerFit Page 6: selected template could not be read.", error);
  }

  resumeData = readJSON(localStorage, STORAGE_KEY);
  if (!isObject(resumeData)) {
    if (note) note.textContent = "Your edited resume data could not be found. Please return to Edit Resume, save your changes, and try again.";
    button.disabled = true;
    button.setAttribute("aria-disabled", "true");
  }

  const templateTitle = "Template " + selected;
  nameEl.textContent = templateTitle;
  labelEl.textContent = templateTitle;

  frame.addEventListener("load", function () {
    try {
      if (!resumeData) return;
      renderTemplate();
    } catch (error) {
      console.error("CareerFit Page 6: template population failed.", error);
      if (note) note.textContent = "The selected template opened, but some resume details could not be populated. Please check the browser console or return to Edit Resume.";
      button.disabled = true;
    }
  });

  button.addEventListener("click", function () {
    if (!frameReady || !frame.contentWindow) {
      if (note) note.textContent = "The resume preview is still loading. Please wait a moment and try again.";
      return;
    }
    try {
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } catch (error) {
      console.error("CareerFit Page 6: print dialog could not be opened.", error);
      if (note) note.textContent = "The print dialog could not be opened. Please allow printing for this page and try again.";
    }
  });

  loadTemplate();
})();

