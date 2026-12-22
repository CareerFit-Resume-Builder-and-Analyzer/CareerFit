/* CareerFit - Modify Resume, Page 3: Extract Resume (text-based PDFs only) */
(() => {
  "use strict";
  const ND = "Not detected";
  const clean = v => String(v ?? "").replace(/\s+/g, " ").trim();
  const norm = v => clean(v).toLowerCase().replace(/[^a-z]+/g, " ").trim();
  const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
  const POINT = `(?:(?:${MONTH}\\s*)?(?:19|20)\\d{2}|present|current)`;
  const DATE = new RegExp(`^${POINT}(?:\\s*(?:[-–—]|to)\\s*${POINT})?$`, "i");

  const HEADINGS = {
    personal: ["personal details", "personal information", "contact", "contact details", "contact information"],
    summary: ["career objective", "objective", "professional summary", "profile summary", "summary", "profile", "about me"],
    education: ["education", "educational qualifications", "academic qualifications", "academic background", "educational background"],
    skills: ["skills", "technical skills", "key skills", "core competencies", "skill set"],
    projects: ["projects", "academic projects", "personal projects", "key projects"],
    openSource: ["open source", "open source contributions", "open source projects", "open source projects contributions"],
    experience: ["experience", "work experience", "professional experience", "internship", "internships", "internship experience", "employment history"],
    responsibility: ["positions of responsibility", "position of responsibility", "leadership experience", "leadership", "extracurricular activities", "extra curricular activities", "co curricular activities", "volunteer experience", "volunteering"],
    certifications: ["certifications", "certificates", "certification", "trainings certifications", "training certifications", "trainings and certifications", "training", "trainings", "courses", "courses certifications", "professional certifications"],
    achievements: ["achievements", "awards", "achievements awards", "achievements and awards", "honors and awards"],
    additional: ["additional information", "other information", "additional details", "languages", "languages known", "interests", "areas of interest", "hobbies"]
  };
  const headingOf = t => Object.keys(HEADINGS).find(k => HEADINGS[k].includes(norm(t)));

  // Split each visual row wherever there is a wide gap, so columns stay apart.
  function toSegments(items, page) {
    const rows = [];
    [...items].filter(i => clean(i.str)).sort((a, b) => b.transform[5] - a.transform[5]).forEach(i => {
      const y = i.transform[5];
      let row = rows.find(r => Math.abs(r.y - y) <= 2.5);
      if (!row) rows.push(row = { y, items: [] });
      row.items.push(i);
    });
    const out = [];
    rows.forEach(row => {
      let seg = null;
      row.items.sort((a, b) => a.transform[4] - b.transform[4]).forEach(i => {
        const x = i.transform[4], h = i.height || 10;
        if (seg && x - seg.right <= h * 1.8) {
          seg.text = clean(seg.text + (x - seg.right > h * 0.15 ? " " : "") + i.str);
          seg.right = x + i.width;
          seg.h = Math.max(seg.h, h);
        } else out.push(seg = { text: clean(i.str), x, right: x + i.width, y: row.y, h, page });
      });
    });
    return out.filter(s => !/^page\s*[-–—:]?\s*\d+(\s*(\/|of)\s*\d+)?$/i.test(s.text));
  }

  // A title is a line with a date directly under it. Each title owns only its own column.
  function blocks(segs) {
    const under = (a, b) => a.page === b.page && Math.abs(a.x - b.x) < 8 && a.y - b.y > 0 && a.y - b.y < a.h * 2.5;
    let titles = segs.filter(s => !DATE.test(s.text) && segs.some(d => DATE.test(d.text) && under(s, d)));
    if (!titles.length) titles = segs.slice(0, 1);
    const after = (a, b) => b.page > a.page || (b.page === a.page && b.y <= a.y + 2.5);
    return titles.map(t => {
      const right = titles.filter(o => o.page === t.page && Math.abs(o.y - t.y) < 5 && o.x > t.x).map(o => o.x);
      const limit = right.length ? Math.min(...right) - 5 : Infinity;
      const next = titles.find(o => o !== t && after(t, o) && o.y < t.y - 5 && o.x < limit && o.x > t.x - 8);
      const body = segs.filter(s => s !== t && after(t, s) && s.x > t.x - 8 && s.x < limit && !(next && after(next, s)));
      const date = body.find(s => DATE.test(s.text));
      return { seg: t, title: clean(t.text.replace(/[↗➚🔗]/g, "")), date: date ? date.text : "", lines: body.filter(s => s !== date).map(s => s.text) };
    });
  }
  const dates = d => { const p = d ? d.split(/\s*(?:[-–—]|\bto\b)\s*/i) : []; return { startDate: p[0] || ND, endDate: p[1] || ND }; };

  const TECH = ["Java", "Python", "JavaScript", "HTML", "CSS", "SQLite", "MySQL", "MongoDB", "Arduino", "Streamlit", "Machine Learning", "React", "Node.js", "Flask", "Django"];
  const techIn = t => TECH.filter(k => new RegExp(`(^|[^a-z])${k.replace(".", "\\.")}($|[^a-z])`, "i").test(t)).join(", ") || ND;

  function education(segs) {
    const degree = /b\.?\s?tech|m\.?\s?tech|bachelor|master|\bbca\b|\bmca\b|b\.?sc\b|m\.?sc\b|\bmba\b|ph\.?d|diploma|secondary|sslc|\bxii\b|\b1[02]th\b|plus two/i;
    const groups = [];
    segs.forEach(s => {
      if (degree.test(s.text) && !/school|college/i.test(s.text)) groups.push([s]);
      else if (groups.length) groups[groups.length - 1].push(s);
      else groups.push([s]);
    });
    return groups.map(g => {
      const texts = g.map(s => s.text), all = texts.join(" | ");
      const head = texts[0], cut = head.indexOf(",");
      let course = cut > 0 ? head.slice(0, cut) : head, rest = cut > 0 ? clean(head.slice(cut + 1)) : "";
      const board = /board|university|department/i.test(rest) ? rest : "";
      const inst = texts.slice(1).find(t => /college|school|institute|university|academy|[A-Z]*HSS\b/i.test(t)) || "";
      const score = (all.match(/(?:CGPA|GPA|Percentage|Score)\s*[:\-]?\s*([\d.]+\s*(?:\/\s*\d+|%)?)/i) || [])[1];
      const other = texts.slice(1).find(t => t !== inst && !DATE.test(t) && !/CGPA|GPA|Percentage|Score/i.test(t));
      const years = texts.filter(t => DATE.test(t)).join(" ").match(/(19|20)\d{2}/g) || [];
      const level = /ph\.?d/i.test(head) ? "PhD" : /m\.?\s?tech|master|\bmca\b|\bmba\b|m\.?sc/i.test(head) ? "Postgraduate"
        : /b\.?\s?tech|bachelor|\bbca\b|b\.?sc/i.test(head) ? "Undergraduate" : /diploma/i.test(head) ? "Diploma"
        : /\bxii\b|12th|senior secondary|higher secondary|plus two/i.test(head) ? "12th" : /sslc|10th|secondary/i.test(head) ? "10th" : "Other";
      return {
        educationLevel: level, institutionName: inst || ND, boardUniversity: board || ND, courseDegree: course || ND,
        specialization: (!board && rest) || other || ND, startYear: years.length > 1 ? years[0] : ND,
        endYear: years[years.length - 1] || ND, cgpaPercentage: score || ND, rawText: all
      };
    });
  }

  function skills(segs) {
    const groups = {
      programmingLanguages: /^(java|python|c|c\+\+|c#|c programming|javascript|typescript|kotlin|go|php)$/i,
      webTechnologies: /^(html5?|css3?|react(\.js)?|angular|node\.?js|bootstrap)$/i,
      databases: /dbms|database|sql|mongodb|firebase/i,
      frameworksLibraries: /spring|django|flask|express|tensorflow|pytorch|pandas|numpy|streamlit/i,
      toolsPlatforms: /^(git|github|docker|linux|vs ?code|arduino|aws|azure|figma)$/i,
      softSkills: /communication|leadership|teamwork|problem.solving|adaptability|time management/i,
      otherSkills: /./
    };
    const out = Object.fromEntries(Object.keys(groups).map(k => [k, []]));
    segs.flatMap(s => s.text.replace(/^[^:]{3,30}:/, "").split(/[,;|•●]/)).map(clean).filter(Boolean)
      .forEach(v => out[Object.keys(groups).find(k => groups[k].test(v))].push(v));
    return out;
  }

  // pages: [{ items, links }] as returned by PDF.js
  function parse(pages) {
    const segs = pages.flatMap((p, i) => toSegments(p.items, i));
    const sec = Object.fromEntries(Object.keys(HEADINGS).map(k => [k, []]));
    const top = [];
    let now = null;
    segs.forEach(s => { const h = headingOf(s.text); if (h) now = h; else (now ? sec[now] : top).push(s); });

    const header = top.concat(sec.personal), all = segs.map(s => s.text).join(" \n ");
    const find = re => (all.match(re) || [""])[0];
    const links = pages.flatMap(p => p.links || []);
    const link = re => links.map(l => l.url).find(u => re.test(u)) || find(new RegExp(`(https?://)?(www\\.)?${re.source}[^\\s|,]*`, "i"));
    const biggest = [...header].sort((a, b) => b.h - a.h)[0];
    const contact = header.flatMap(s => s !== biggest ? s.text.split(/[|•]/) : []).map(clean);
    const labelled = (re) => { const c = contact.find(t => re.test(t)); return c ? clean(c.replace(re, "")) : ""; };
    const email = find(/[\w.+-]+@[\w-]+(\.[\w-]+)+/), phone = clean(find(/\+?\d[\d ()-]{8,}\d/));
    const location = labelled(/^(location|address)\s*:/i) ||
      contact.find(t => /^[A-Za-z][A-Za-z .,-]{2,60}$/.test(t) && !/linkedin|github|portfolio|blog|developer|engineer|student/i.test(t)) || "";
    const personalDetails = {
      fullName: biggest ? biggest.text : "", email, phone, location,
      linkedin: link(/linkedin\.com/), github: link(/github\.com/), portfolio: "", blog: "", profilePhoto: ND
    };

    const urlFor = seg => (links.find(l => l.page === seg.page && seg.y >= l.rect[1] - 4 && seg.y <= l.rect[3] + 2 && seg.x < l.rect[2] && seg.right > l.rect[0]) || {}).url || ND;
    const projects = blocks(sec.projects).map(b => ({
      projectName: b.title, projectType: ND, technologiesUsed: techIn(b.title + " " + b.lines.join(" ")), projectURL: urlFor(b.seg),
      projectDescription: b.lines.join(" ") || ND, role: ND, outcome: ND, date: b.date || ND, rawText: [b.title, b.date, ...b.lines].join("\n")
    }));
    const openSource = blocks(sec.openSource).map(b => ({
      repositoryName: b.title, organization: ND, projectURL: urlFor(b.seg), contributionType: ND,
      technologiesUsed: techIn(b.lines.join(" ")), description: b.lines.join(" ") || ND, outcome: ND, rawText: b.lines.join("\n")
    }));
    const experience = blocks(sec.experience).map(b => ({
      company: b.lines[0] || ND, position: b.title, employmentType: /intern/i.test(b.title + b.lines.join(" ")) ? "Internship" : ND,
      ...dates(b.date), responsibilities: b.lines.slice(1).join(" ") || ND, rawText: [b.title, b.date, ...b.lines].join("\n")
    }));
    const certifications = blocks(sec.certifications).map(b => ({
      certificationName: b.title, issuingOrganization: b.lines[0] || ND, date: b.date || ND,
      certificateURL: urlFor(b.seg), description: b.lines.slice(1).join(" ") || ND
    }));
    const responsibilities = sec.responsibility.some(s => DATE.test(s.text))
      ? blocks(sec.responsibility).map(b => ({ designation: b.title, organization: b.lines[0] || ND, ...dates(b.date), contributions: b.lines.slice(1).join(" ") || ND, rawText: b.lines.join("\n") }))
      : sec.responsibility.map(s => {
          const text = clean(s.text.replace(/^[•●▪-]\s*/, ""));
          const m = text.match(/^(.*?)\s+of\s+(?:the\s+)?(.*?\bclub\b|.*?\bsociety\b)/i);
          return { designation: m ? m[1] : ND, organization: m ? m[2] : ND, startDate: ND, endDate: ND, contributions: text, rawText: text };
        });
    const achievements = sec.achievements.map(s => ({ achievementName: clean(s.text.replace(/^[•●▪-]\s*/, "")), awardingBody: ND, date: ND, description: ND }));
    const extra = sec.additional.map(s => s.text).join(" ");
    const labelValue = re => (sec.additional.map(s => s.text.match(re)).find(Boolean) || [])[1] || ND;

    return {
      ...personalDetails, personalDetails, summary: sec.summary.map(s => s.text).join(" "),
      education: education(sec.education), skills: skills(sec.skills), projects, openSource, experience, responsibilities, certifications, achievements,
      additionalInformation: { languagesKnown: labelValue(/languages(?: known)?\s*:\s*(.+)/i), areasOfInterest: labelValue(/interests?\s*:\s*(.+)/i), otherInformation: extra || ND },
      sections: sec
    };
  }

  if (typeof module !== "undefined") { module.exports = parse; return; }

  // ---------- Browser: storage, PDF.js and page display ----------
  const CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
  const el = id => document.getElementById(id);

  const getUpload = () => new Promise((resolve, reject) => {
    const open = indexedDB.open("CareerFitModifyResume");
    open.onupgradeneeded = () => open.result.createObjectStore("uploads");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains("uploads")) { db.close(); return reject(new Error("Please upload your PDF again.")); }
      const req = db.transaction("uploads").objectStore("uploads").get("currentResume");
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        db.close();
        const r = req.result;
        let file = r instanceof Blob ? r : r && (r.file || r.blob || r.resume || r.data);
        if (file instanceof ArrayBuffer || ArrayBuffer.isView(file)) file = new Blob([file], { type: "application/pdf" });
        if (!(file instanceof Blob) || !file.size) return reject(new Error("No readable upload found. Please upload your PDF again."));
        resolve({ file, fileName: r.fileName || r.name || file.name || "Uploaded Resume.pdf" });
      };
    };
  });

  const loadPdfJs = () => new Promise((resolve, reject) => {
    const ready = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = CDN + "pdf.worker.min.js"; resolve(window.pdfjsLib); };
    if (window.pdfjsLib) return ready();
    const s = document.createElement("script");
    s.src = CDN + "pdf.min.js";
    s.onload = ready;
    s.onerror = () => reject(new Error("Unable to load the PDF library. Check your internet connection."));
    document.head.appendChild(s);
  });

  async function readPages(file) {
    const lib = await loadPdfJs();
    const pdf = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const links = (await page.getAnnotations()).filter(a => a.url).map(a => ({ url: a.url, rect: a.rect, page: n - 1 }));
      pages.push({ items: (await page.getTextContent()).items, links });
    }
    return pages;
  }

  const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const show = v => (Array.isArray(v) ? v.join(", ") : v) || ND;
  const field = ([label, value]) => `<div class="extracted-field"><strong>${esc(label)}:</strong> <span>${esc(show(value))}</span></div>`;
  // fields: [label, key]; an empty list still shows every field as "Not detected".
  const records = (list, name, fields) => (list.length ? list : [{}]).map((r, i) =>
    `<div class="extracted-record"><h4>${name} ${i + 1}</h4>${fields.map(([l, k]) => field([l, r[k]])).join("")}</div>`).join("");
  const section = (title, body) => `<section class="standard-section"><h3><strong>${title}</strong></h3>${body}</section>`;

  function render(d) {
    const p = d.personalDetails, s = d.skills, a = d.additionalInformation;
    let box = el("standardizedExtractionOutput");
    if (!box) {
      box = document.createElement("div");
      box.id = "standardizedExtractionOutput";
      box.className = "standardized-extraction-output";
      (document.querySelector(".extraction-content, .details-container") || document.querySelector("main") || document.body).appendChild(box);
    }
    box.style.overflowWrap = "anywhere";
    box.innerHTML = [
      section("1. PERSONAL DETAILS", [["Full Name", p.fullName], ["Email Address", p.email], ["Phone Number", p.phone], ["Location", p.location],
        ["LinkedIn Profile (Optional)", p.linkedin], ["GitHub Profile (Optional)", p.github], ["Portfolio Website (Optional)", p.portfolio],
        ["Personal Blog (Optional)", p.blog], ["Profile Photo (Optional)", p.profilePhoto]].map(field).join("")),
      section("2. CAREER OBJECTIVE / PROFESSIONAL SUMMARY", field(["Description", d.summary])),
      section("3. EDUCATION", records(d.education, "Education", [["Education Level", "educationLevel"], ["Institution Name", "institutionName"], ["Board / University", "boardUniversity"], ["Course / Degree", "courseDegree"], ["Specialization", "specialization"], ["Start Year", "startYear"], ["End / Completion Year", "endYear"], ["CGPA / Percentage", "cgpaPercentage"]])),
      section("4. SKILLS", [["Programming Languages", s.programmingLanguages], ["Web Technologies", s.webTechnologies], ["Databases", s.databases], ["Frameworks & Libraries", s.frameworksLibraries], ["Tools & Platforms", s.toolsPlatforms], ["Soft Skills", s.softSkills], ["Other Skills / Strengths", s.otherSkills]].map(field).join("")),
      section("5. PROJECTS", "<h4><strong>Projects</strong></h4>" + records(d.projects, "Project", [["Project Name", "projectName"], ["Project Type", "projectType"], ["Technologies Used", "technologiesUsed"], ["Project URL (Optional)", "projectURL"], ["Project Description", "projectDescription"], ["Role / Individual Contribution", "role"], ["Outcome / Results (Optional)", "outcome"]]) +
        "<h4><strong>Open-Source Projects &amp; Contributions</strong></h4>" + records(d.openSource, "Contribution", [["Repository / Project Name", "repositoryName"], ["Organization", "organization"], ["Project URL", "projectURL"], ["Contribution Type", "contributionType"], ["Technologies Used", "technologiesUsed"], ["Description", "description"], ["Outcome / Impact", "outcome"]])),
      section("6. PROFESSIONAL / INTERNSHIP EXPERIENCE", records(d.experience, "Experience", [["Company / Organization", "company"], ["Position / Job Title", "position"], ["Employment Type", "employmentType"], ["Start Date", "startDate"], ["End Date", "endDate"], ["Responsibilities & Achievements", "responsibilities"]]) + "<p class=\"extraction-helper\">STAR method: describe the Situation, Task, Action and measurable Result.</p>"),
      section("7. POSITIONS OF RESPONSIBILITY", records(d.responsibilities, "Position", [["Designation / Position", "designation"], ["Club / Organization", "organization"], ["Start Date", "startDate"], ["End Date", "endDate"], ["Responsibilities & Contributions", "contributions"]]) + "<p class=\"extraction-helper\">STAR method: show your leadership, teamwork and organisational contributions and their results.</p>"),
      section("8. CERTIFICATIONS & ACHIEVEMENTS", "<h4><strong>Certifications</strong></h4>" + records(d.certifications, "Certification", [["Certification Name", "certificationName"], ["Issuing Organization", "issuingOrganization"], ["Date / Year", "date"], ["Certificate URL (Optional)", "certificateURL"]]) +
        "<h4><strong>Achievements &amp; Awards</strong></h4>" + records(d.achievements, "Achievement", [["Achievement / Award Name", "achievementName"], ["Awarding Body", "awardingBody"], ["Date", "date"], ["Description", "description"]])),
      section("9. ADDITIONAL INFORMATION", [["Languages Known", a.languagesKnown], ["Areas of Interest", a.areasOfInterest], ["Other Relevant Information (Optional)", a.otherInformation]].map(field).join(""))
    ].join("");
  }

  function setContinue(on) {
    const link = document.querySelector(".primary-button");
    if (!link) return;
    if (on) link.href = "../edit_resume/edit_resume.html";
    link.setAttribute("aria-disabled", String(!on));
    link.style.pointerEvents = on ? "" : "none";
    link.style.opacity = on ? "" : "0.5";
  }
  const text = (id, v) => { if (el(id)) el(id).textContent = show(v); };

  document.addEventListener("DOMContentLoaded", async () => {
    setContinue(false);
    try {
      const { file, fileName } = await getUpload();
      text("uploadedFileName", fileName);
      text("uploadedFileSize", `${(file.size / 1024).toFixed(1)} KB`);
      const data = parse(await readPages(file));
      if (!data.sections || !Object.values(data.sections).some(x => x.length) && !data.email)
        throw new Error("No readable resume text found. Scanned PDFs need OCR.");
      Object.assign(data, { fileName, extractedAt: new Date().toISOString() });
      sessionStorage.setItem("careerFitModifiedResumeData", JSON.stringify(data));
      render(data);
      const p = data.personalDetails;
      Object.entries({ extractedName: p.fullName, fullName: p.fullName, email: p.email, phone: p.phone, location: p.location, linkedin: p.linkedin, github: p.github, summary: data.summary,
        skillsList: Object.values(data.skills).flat(), educationEntry: data.education.map(e => e.rawText).join("\n"),
        projectEntry: data.projects.map(e => e.rawText).join("\n\n"), experienceEntry: data.experience.map(e => e.rawText).join("\n\n"),
        detailsCount: String(Object.values(p).filter(v => v && v !== ND).length),
        profileStatus: "Extraction completed", extractionMessage: "Resume information has been organized into nine sections." })
        .forEach(([id, v]) => text(id, v));
      setContinue(true);
    } catch (error) {
      console.error("CareerFit extraction:", error);
      text("profileStatus", "Extraction failed");
      text("extractionMessage", error.message);
    }
  });
})();
