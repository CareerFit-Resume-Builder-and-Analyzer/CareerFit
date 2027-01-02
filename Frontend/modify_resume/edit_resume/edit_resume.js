/* =========================================================
   CAREERFIT - PAGE 4: EDIT RESUME
   Data model v2. Storage key is unchanged:
   localStorage "careerfit_edit_resume_data".
   Page 3 data: sessionStorage "careerFitModifiedResumeData".

   Rules of this page:
   - Nothing is mandatory. Incomplete information never blocks saving or navigation.
   - Format problems (email, links, dates) are shown as warnings, never as blockers.
   - Only a real storage failure stops "Save Changes" / "Save Changes & Continue".
   ========================================================= */
(function () {
  "use strict";

  /* ---------------------------------------------------------
     1. CONSTANTS
  --------------------------------------------------------- */
  const STORAGE_KEY = "careerfit_edit_resume_data";
  const EXTRACTED_KEY = "careerFitModifiedResumeData";
  const BACK_URL = "../extract_resume/extract_resume.html";
  const NEXT_URL = "../template_selection/template_selection.html";
  const DATA_VERSION = 2;
  const ND = "Not detected";

  const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
  const PHOTO_MAX_BYTES = 3 * 1024 * 1024;
  const PHOTO_MAX_SIDE = 420;

  const LEVELS = ["10th / Secondary", "12th / Higher Secondary", "Diploma", "Undergraduate", "Postgraduate", "PhD / Doctorate", "Other"];
  const PROJECT_TYPES = ["Personal Project", "Academic Project", "Team Project", "Other"];
  const CONTRIBUTION_TYPES = ["Bug Fix", "Feature Development", "Documentation", "Code Contribution", "Testing", "Other"];
  const EMPLOYMENT_TYPES = ["Internship", "Full-Time", "Part-Time", "Contract", "Freelance", "Other"];

  const LEVEL_RULES = [
    [/ph\.?d|doctor/i, "PhD / Doctorate"], [/post|master|m\.?tech|mca|mba|m\.?sc/i, "Postgraduate"],
    [/under|bachelor|b\.?tech|b\.?e\b|bca|b\.?sc/i, "Undergraduate"], [/diploma/i, "Diploma"],
    [/12|xii|higher|senior|plus two/i, "12th / Higher Secondary"], [/10|sslc|secondary/i, "10th / Secondary"]
  ];
  const PROJECT_TYPE_RULES = [[/personal/i, "Personal Project"], [/academic|college|university/i, "Academic Project"], [/team|group/i, "Team Project"]];
  const CONTRIBUTION_RULES = [[/bug/i, "Bug Fix"], [/feature/i, "Feature Development"], [/doc/i, "Documentation"], [/test/i, "Testing"], [/code/i, "Code Contribution"]];
  const EMPLOYMENT_RULES = [[/intern/i, "Internship"], [/full/i, "Full-Time"], [/part/i, "Part-Time"], [/contract/i, "Contract"], [/free/i, "Freelance"]];

  const ICON = {
    link: '<path d="M10 13a5 5 0 0 0 7.1 0l3-3A5 5 0 0 0 13 2.9l-1.7 1.7M14 11a5 5 0 0 0-7.1 0l-3 3A5 5 0 0 0 11 21.1l1.7-1.7"/>',
    github: '<path d="M9 19c-4 1.2-4-2-5-2m10 4v-3.2c0-.9.1-1.5-.5-2 3.3-.4 6.5-1.6 6.5-7A5.4 5.4 0 0 0 18.5 5 5 5 0 0 0 18.4 1S17.2.6 14 2.5a13.5 13.5 0 0 0-7 0C3.8.6 2.6 1 2.6 1A5 5 0 0 0 2.5 5 5.4 5.4 0 0 0 1 8.8c0 5.4 3.2 6.6 6.5 7-.6.5-.6 1.2-.5 2V21"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
    blog: '<path d="M5 3h11l4 4v14H5zM15 3v5h5M8 12h8M8 16h5"/><circle cx="9" cy="8" r="1"/>'
  };

  /* ---------------------------------------------------------
     2. SECTION CONFIGURATION
     kind "form"  : one set of fields stored on an object
     kind "chips" : managed lists of single items (+ optional fields)
     kind "list"  : repeated entries (add / edit / delete)
  --------------------------------------------------------- */
  const SECTIONS = {
    personal: {
      title: "Personal Information", subtitle: "Update your basic details", kind: "form",
      target: r => r.personalDetails,
      fields: [
        { key: "fullName", label: "Full Name" },
        { key: "email", label: "Email Address", type: "email" },
        { key: "phone", label: "Phone Number", type: "tel" },
        { key: "location", label: "Location" },
        { key: "linkedin", label: "LinkedIn Profile (Optional)", type: "url", icon: ICON.link, placeholder: "https://linkedin.com/in/username" },
        { key: "github", label: "GitHub Profile (Optional)", type: "url", icon: ICON.github, placeholder: "https://github.com/username" },
        { key: "portfolio", label: "Portfolio Website (Optional)", type: "url", icon: ICON.globe, placeholder: "https://yourportfolio.com" },
        { key: "blog", label: "Personal Blog (Optional)", type: "url", icon: ICON.blog, placeholder: "https://yourblog.com" }
      ]
    },
    summary: {
      title: "Career Objective / Professional Summary", subtitle: "Describe your strengths and career goals", kind: "form",
      target: r => r,
      fields: [
        { key: "careerObjectiveSummary", label: "Career Objective / Professional Summary", type: "textarea", tall: true, placeholder: "Write your career objective or professional summary" }
      ]
    },
    education: {
      title: "Education", subtitle: "Add all your academic qualifications", kind: "list",
      lists: [{
        key: "education", heading: "Education",
        fields: [
          { key: "educationLevel", label: "Education Level", type: "select", options: LEVELS },
          { key: "degree", label: "Degree / Qualification" },
          { key: "institutionName", label: "Institution" },
          { key: "boardUniversity", label: "University / Board" },
          { key: "specialization", label: "Specialization / Branch" },
          { key: "startYear", label: "Start Year" },
          { key: "endYear", label: "Completion Year" },
          { key: "cgpaPercentage", label: "CGPA / Percentage" }
        ],
        card: e => [e.degree || e.institutionName, [e.degree ? e.institutionName : "", years(e.startYear, e.endYear)].filter(Boolean).join(" · ")],
        check: v => rangeCheck(v.startYear, v.endYear, "endYear", "Completion year is earlier than the start year.")
      }]
    },
    skills: {
      title: "Skills", subtitle: "Add the skills that best represent you", kind: "chips",
      target: r => r.skills,
      groups: [
        { key: "programmingLanguages", label: "Programming Languages" }, { key: "webTechnologies", label: "Web Technologies" },
        { key: "databases", label: "Databases" }, { key: "frameworksLibraries", label: "Frameworks & Libraries" },
        { key: "toolsPlatforms", label: "Tools & Platforms" }, { key: "softSkills", label: "Soft Skills" },
        { key: "otherSkills", label: "Other Skills / Strengths" }
      ]
    },
    projects: {
      title: "Projects", subtitle: "Showcase your projects", kind: "list",
      lists: [{
        key: "projects", heading: "Project",
        fields: [
          { key: "projectName", label: "Project Name" },
          { key: "projectType", label: "Project Type", type: "select", options: PROJECT_TYPES },
          { key: "technologiesUsed", label: "Technologies Used" },
          { key: "projectUrl", label: "Project URL / GitHub URL", type: "url" },
          { key: "timeline", label: "Project Timeline / Date" },
          { key: "role", label: "Your Role / Contribution" },
          { key: "description", label: "Project Description", type: "textarea" },
          { key: "outcome", label: "Outcome / Results", type: "textarea" }
        ],
        card: e => [e.projectName, [e.technologiesUsed, e.timeline].filter(Boolean).join(" · ")]
      }]
    },
    openSource: {
      title: "Open-Source Projects & Contributions", subtitle: "Add your open-source work", kind: "list",
      lists: [{
        key: "openSourceProjects", heading: "Open-Source Contribution",
        fields: [
          { key: "repositoryName", label: "Repository / Project Name" },
          { key: "organization", label: "Organization" },
          { key: "repositoryUrl", label: "Repository URL", type: "url" },
          { key: "contributionType", label: "Contribution Type", type: "select", options: CONTRIBUTION_TYPES },
          { key: "technologiesUsed", label: "Technologies Used" },
          { key: "description", label: "Description of Contribution", type: "textarea" },
          { key: "outcome", label: "Outcome / Impact", type: "textarea" }
        ],
        card: e => [e.repositoryName, [e.organization, e.contributionType].filter(Boolean).join(" · ")]
      }]
    },
    experience: {
      title: "Experience", subtitle: "Add internships and professional experience", kind: "list",
      lists: [{
        key: "experience", heading: "Experience",
        fields: [
          { key: "position", label: "Job Title / Role" },
          { key: "company", label: "Company / Organization" },
          { key: "employmentType", label: "Employment Type", type: "select", options: EMPLOYMENT_TYPES },
          { key: "startDate", label: "Start Date", placeholder: "e.g. Jun 2025" },
          { key: "endDate", label: "End Date", placeholder: "e.g. Aug 2025" },
          { key: "currentlyWorking", label: "I currently work here", type: "checkbox" },
          { key: "responsibilities", label: "Responsibilities & Achievements", type: "textarea" }
        ],
        card: e => [e.position || e.company, [e.position ? e.company : "", e.employmentType, dates(e)].filter(Boolean).join(" · ")],
        check: v => v.currentlyWorking ? [] : rangeCheck(v.startDate, v.endDate, "endDate", "End date is earlier than the start date.")
      }]
    },
    responsibility: {
      title: "Positions of Responsibility", subtitle: "Highlight leadership and team responsibilities", kind: "list",
      lists: [{
        key: "positionsOfResponsibility", heading: "Position",
        fields: [
          { key: "designation", label: "Designation / Role" },
          { key: "organization", label: "Club / Organization" },
          { key: "startDate", label: "Start Date", placeholder: "e.g. Aug 2023" },
          { key: "endDate", label: "End Date", placeholder: "e.g. May 2024" },
          { key: "currentlyWorking", label: "I currently hold this position", type: "checkbox" },
          { key: "contributions", label: "Responsibilities & Contributions", type: "textarea" }
        ],
        card: e => [e.designation || e.organization, [e.designation ? e.organization : "", dates(e)].filter(Boolean).join(" · ")],
        check: v => v.currentlyWorking ? [] : rangeCheck(v.startDate, v.endDate, "endDate", "End date is earlier than the start date.")
      }]
    },
    certifications: {
      title: "Certifications", subtitle: "Add relevant courses and certifications", kind: "list",
      lists: [{
        key: "certifications", heading: "Certification",
        fields: [
          { key: "name", label: "Certification Name" },
          { key: "issuingOrganization", label: "Issuing Organization" },
          { key: "date", label: "Date / Year" },
          { key: "credentialUrl", label: "Credential URL (Optional)", type: "url" }
        ],
        card: e => [e.name, [e.issuingOrganization, e.date].filter(Boolean).join(" · ")]
      }]
    },
    achievements: {
      title: "Achievements & Awards", subtitle: "Mention awards and accomplishments", kind: "list",
      lists: [{
        key: "achievements", heading: "Achievement",
        fields: [
          { key: "name", label: "Achievement / Award" },
          { key: "awardingBody", label: "Awarding Organization / Body" },
          { key: "date", label: "Date / Year" },
          { key: "description", label: "Description", type: "textarea" }
        ],
        card: e => [e.name, [e.awardingBody, e.date].filter(Boolean).join(" · ")]
      }]
    },
    additional: {
      title: "Additional Information", subtitle: "Include other relevant details", kind: "chips",
      target: r => r.additionalInfo,
      groups: [{ key: "languages", label: "Languages Known" }, { key: "interests", label: "Areas of Interest" }],
      fields: [{ key: "otherInformation", label: "Other Information", type: "textarea" }]
    }
  };
  const LIST_KEYS = ["education", "projects", "openSourceProjects", "experience", "positionsOfResponsibility", "certifications", "achievements"];

  /* ---------------------------------------------------------
     3. SMALL HELPERS
  --------------------------------------------------------- */
  const $ = id => document.getElementById(id);
  const nav = $("sectionNav"), fields = $("fields"), titleEl = $("sectionTitle"), subtitleEl = $("sectionSubtitle");
  const statusEl = $("status"), photoBox = document.querySelector(".photo"), form = $("editForm");
  const photoInput = $("photoInput"), photoRemove = $("photoRemove"), saveBtn = $("saveBtn"), continueBtn = form.querySelector(".continue");

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function safeParse(text) { try { return text ? JSON.parse(text) : null; } catch (e) { return null; } }
  const isObject = v => !!v && typeof v === "object" && !Array.isArray(v);

  // Any reasonable value (string, number, array, {name:..}) -> trimmed text. "Not detected" and null -> "".
  function clean(v) {
    if (v == null) return "";
    if (Array.isArray(v)) return v.map(clean).filter(Boolean).join(", ");
    if (typeof v === "object") return clean(v.name != null ? v.name : v.title != null ? v.title : v.value != null ? v.value : v.label != null ? v.label : v.text);
    const s = String(v).trim();
    return s === ND ? "" : s;
  }
  const toObjects = v => (Array.isArray(v) ? v : isObject(v) ? [v] : []).filter(isObject);
  function pick(o, ...keys) {
    for (const k of keys) { const t = clean(o && o[k]); if (t) return t; }
    return "";
  }
  // Empty arrays/objects are truthy in JavaScript; skip them when resolving aliases.
  function pickData(o, ...keys) {
    for (const k of keys) {
      const v = o && o[k];
      if (Array.isArray(v) && v.length) return v;
      if (isObject(v) && Object.keys(v).length) return v;
      if (typeof v === "string" && v.trim()) return v;
    }
    return [];
  }
  function uniqList(list) {
    const seen = new Set(), out = [];
    (list || []).forEach(x => { const s = clean(x); if (s && !seen.has(s.toLowerCase())) { seen.add(s.toLowerCase()); out.push(s); } });
    return out;
  }
  // Splits on , ; | bullets and new lines, but not inside brackets: "React (Hooks, Router)" stays together.
  function splitItems(str) {
    const out = []; let depth = 0, cur = "";
    for (const ch of String(str)) {
      if (ch === "(" || ch === "[") depth++;
      if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
      if (depth === 0 && /[,;|\n•·]/.test(ch)) { out.push(cur); cur = ""; } else cur += ch;
    }
    out.push(cur);
    return out;
  }
  // string | array | array of objects | object of arrays -> clean unique list
  function toItems(v) {
    if (v == null) return [];
    if (typeof v === "string") return uniqList(splitItems(v));
    if (Array.isArray(v)) return uniqList(v.flatMap(x => typeof x === "string" ? splitItems(x) : [clean(x)]));
    if (typeof v === "object") return uniqList(Object.values(v).flatMap(toItems));
    return uniqList([String(v)]);
  }
  // Known option -> that option. Unknown but real text -> kept as typed (shown as a custom choice), never dropped.
  function matchOption(options, v, rules) {
    const s = clean(v);
    if (!s) return "";
    const exact = options.find(o => o.toLowerCase() === s.toLowerCase());
    if (exact) return exact;
    const hit = (rules || []).find(r => r[0].test(s));
    return hit ? hit[1] : s;
  }
  function years(a, b) { return [a, b].filter(Boolean).join(" - "); }
  function dates(e) { return years(e.startDate, e.currentlyWorking ? "Present" : e.endDate); }
  function isBlank(obj) { return Object.values(obj).every(v => v === "" || v === false || v == null); }
  function hashText(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  // Sortable number, Infinity for "Present", null when the text is not a recognisable date.
  function parseDate(text, asEnd) {
    const s = clean(text).replace(/^expected\s*(in|by)?\s*/i, "");
    if (!s) return null;
    if (/^(present|current|ongoing|now|till date)$/i.test(s)) return Infinity;
    let m = s.match(/^([A-Za-z]{3,9})\.?,?\s*((?:19|20)\d{2})$/);
    if (m && MONTHS[m[1].slice(0, 3).toLowerCase()]) return +m[2] * 12 + MONTHS[m[1].slice(0, 3).toLowerCase()];
    m = s.match(/^(\d{1,2})[\/.\-]((?:19|20)\d{2})$/);
    if (m && +m[1] >= 1 && +m[1] <= 12) return +m[2] * 12 + +m[1];
    m = s.match(/^((?:19|20)\d{2})[\/\-](\d{1,2})$/);
    if (m && +m[2] >= 1 && +m[2] <= 12) return +m[1] * 12 + +m[2];
    m = s.match(/^((?:19|20)\d{2})$/);
    if (m) return +m[1] * 12 + (asEnd ? 12 : 1);
    return null;
  }
  function rangeCheck(start, end, endKey, message) {
    const a = parseDate(start, false), b = parseDate(end, true);
    return a !== null && b !== null && b < a ? [{ key: endKey, message }] : [];
  }
  // "" -> "", valid -> normalised URL, invalid -> null
  function normalizeUrl(value) {
    const v = clean(value);
    if (!v) return "";
    const full = /^[a-z][a-z0-9+.\-]*:\/\//i.test(v) ? v : "https://" + v;
    try {
      const u = new URL(full);
      if (!/^https?:$/.test(u.protocol)) return null;
      if (!/\.[a-z]{2,}$/i.test(u.hostname) && u.hostname !== "localhost") return null;
      return full;
    } catch (e) { return null; }
  }
  const tidyUrl = v => { const n = normalizeUrl(v); return n === null ? clean(v) : n; };   // never throws away what the user typed

  /* ---------------------------------------------------------
     4. DATA MODEL, MIGRATION AND LOADING
  --------------------------------------------------------- */
  function blank() {
    return {
      personalDetails: { fullName: "", email: "", phone: "", location: "", linkedin: "", github: "", portfolio: "", blog: "", profilePhoto: null },
      careerObjectiveSummary: "",
      education: [],
      skills: { programmingLanguages: [], webTechnologies: [], databases: [], frameworksLibraries: [], toolsPlatforms: [], softSkills: [], otherSkills: [] },
      projects: [], openSourceProjects: [], experience: [], positionsOfResponsibility: [],
      certifications: [], achievements: [],
      additionalInfo: { languages: [], interests: [], otherInformation: "" },
      _meta: { version: DATA_VERSION, sourceId: "", updatedAt: "" }
    };
  }
  const isV2 = x => !!(isObject(x) && isObject(x._meta) && x._meta.version === DATA_VERSION);
  const isLegacy = x => !!(isObject(x) && !x._meta && (x.personal || x.education || x.skills));

  // Makes any stored object safe to use: right shapes, no nulls, old two-field summary merged into one.
  function normalize(stored) {
    const r = blank();
    Object.assign(r.personalDetails, isObject(stored.personalDetails) ? stored.personalDetails : {});
    Object.keys(r.personalDetails).forEach(k => { if (k !== "profilePhoto") r.personalDetails[k] = clean(r.personalDetails[k]); });
    r.personalDetails.profilePhoto = typeof r.personalDetails.profilePhoto === "string" && r.personalDetails.profilePhoto.startsWith("data:image/") ? r.personalDetails.profilePhoto : null;

    r.careerObjectiveSummary = clean(stored.careerObjectiveSummary) ||
      uniqList([stored.careerObjective, stored.professionalSummary, stored.summary]).join("\n\n");   // earlier builds kept two fields

    LIST_KEYS.forEach(k => { r[k] = toObjects(stored[k]); });
    Object.keys(r.skills).forEach(k => { r.skills[k] = toItems(isObject(stored.skills) ? stored.skills[k] : null); });
    const a = isObject(stored.additionalInfo) ? stored.additionalInfo : {};
    r.additionalInfo = { languages: toItems(a.languages), interests: toItems(a.interests), otherInformation: clean(a.otherInformation) };
    r._meta = Object.assign(r._meta, isObject(stored._meta) ? stored._meta : {}, { version: DATA_VERSION });
    return r;
  }

  function canonicalSkillKey(label) {
    const k = String(label);
    if (/programming|language/i.test(k)) return "programmingLanguages";
    if (/web|front|back/i.test(k)) return "webTechnologies";
    if (/database|\bdb\b|sql/i.test(k)) return "databases";
    if (/framework|librar/i.test(k)) return "frameworksLibraries";
    if (/tool|platform|devops|cloud|\bos\b|operating/i.test(k)) return "toolsPlatforms";
    if (/soft|interpersonal|people/i.test(k)) return "softSkills";
    return "otherSkills";
  }

  // Page 3 result (careerFitModifiedResumeData) -> v2. Nothing is invented: missing stays "".
  function fromExtraction(d) {
    const r = blank();
    const p = isObject(d.personalDetails) ? d.personalDetails : d;
    r.personalDetails = {
      fullName: pick(p, "fullName", "name"), email: pick(p, "email"), phone: pick(p, "phone"), location: pick(p, "location"),
      linkedin: pick(p, "linkedin"), github: pick(p, "github"), portfolio: pick(p, "portfolio"), blog: pick(p, "blog"),
      profilePhoto: typeof p.profilePhoto === "string" && p.profilePhoto.startsWith("data:image/") ? p.profilePhoto : null
    };
    // Career Objective and Professional Summary are one field now. Page 3 provides one "summary".
    r.careerObjectiveSummary = uniqList([pick(d, "summary", "careerObjectiveSummary"), pick(d, "careerObjective", "objective"), pick(d, "professionalSummary")]).join("\n\n");

    r.education = toObjects(d.education).map(e => ({
      educationLevel: matchOption(LEVELS, pick(e, "educationLevel", "level"), LEVEL_RULES), degree: pick(e, "courseDegree", "degree"),
      institutionName: pick(e, "institutionName", "institution"), boardUniversity: pick(e, "boardUniversity", "board", "university"),
      specialization: pick(e, "specialization", "branch"), startYear: pick(e, "startYear"), endYear: pick(e, "endYear", "completionYear"),
      cgpaPercentage: pick(e, "cgpaPercentage", "cgpa", "percentage")
    }));

    const skills = d.skills;
    if (isObject(skills)) Object.keys(skills).forEach(k => { const key = canonicalSkillKey(k); r.skills[key] = uniqList(r.skills[key].concat(toItems(skills[k]))); });
    else r.skills.otherSkills = toItems(skills);                       // a plain list or string: keep every item

    r.projects = toObjects(d.projects).map(e => ({
      projectName: pick(e, "projectName", "name", "title"), projectType: matchOption(PROJECT_TYPES, pick(e, "projectType", "type"), PROJECT_TYPE_RULES),
      technologiesUsed: pick(e, "technologiesUsed", "technologies", "techStack"), projectUrl: pick(e, "projectURL", "projectUrl", "url", "githubURL", "githubUrl"),
      timeline: pick(e, "date", "timeline", "duration"), role: pick(e, "role"), description: pick(e, "projectDescription", "description"), outcome: pick(e, "outcome")
    }));
    r.openSourceProjects = toObjects(pickData(d, "openSource", "openSourceProjects", "openSourceContributions",
      "openSourceProjectsAndContributions", "openSourceProjectContributions")).map(e => ({
      repositoryName: pick(e, "repositoryName", "projectName", "name", "title", "repository"), organization: pick(e, "organization", "organisation", "maintainer"), repositoryUrl: pick(e, "projectURL", "repositoryUrl", "url"),
      contributionType: matchOption(CONTRIBUTION_TYPES, pick(e, "contributionType"), CONTRIBUTION_RULES), technologiesUsed: pick(e, "technologiesUsed"),
      description: pick(e, "description", "projectDescription"), outcome: pick(e, "outcome")
    }));
    r.experience = toObjects(d.experience).map(e => {
      const end = pick(e, "endDate"), current = /^(present|current|ongoing|till date)$/i.test(end);
      return {
        position: pick(e, "position", "role", "title", "jobTitle", "designation"), company: pick(e, "company", "organization", "organisation", "employer"),
        employmentType: matchOption(EMPLOYMENT_TYPES, pick(e, "employmentType"), EMPLOYMENT_RULES),
        startDate: pick(e, "startDate"), endDate: current ? "Present" : end, currentlyWorking: current, responsibilities: pick(e, "responsibilities", "description")
      };
    });
    r.positionsOfResponsibility = toObjects(pickData(d, "responsibilities", "positionsOfResponsibility", "positions_of_responsibility",
      "leadershipPositions", "leadershipExperience", "responsibility")).map(e => {
      const end = pick(e, "endDate"), current = /^(present|current|ongoing|till date)$/i.test(end);
      return {
        designation: pick(e, "designation", "role", "position", "title"), organization: pick(e, "organization", "organisation", "club", "institution"),
        startDate: pick(e, "startDate"), endDate: current ? "Present" : end, currentlyWorking: current, contributions: pick(e, "contributions", "description")
      };
    });
    r.certifications = toObjects(d.certifications).map(e => ({
      name: pick(e, "certificationName", "name", "title"), issuingOrganization: pick(e, "issuingOrganization", "issuer"), date: pick(e, "date", "year"),
      credentialUrl: pick(e, "certificateURL", "credentialUrl", "url")
    }));
    r.achievements = toObjects(d.achievements).map(e => ({
      name: pick(e, "achievementName", "name", "title"), awardingBody: pick(e, "awardingBody", "issuingOrganization", "issuer"), date: pick(e, "date", "year"),
      description: pick(e, "description")
    }));
    const a = [d.additionalInformation, d.additionalInfo, d.additional]
      .find(value => isObject(value) && Object.keys(value).length) || {};
    const languages = pickData(a, "languagesKnown", "languages", "languageSkills");
    const interests = pickData(a, "areasOfInterest", "interests", "interestAreas");
    const hasData = value => Array.isArray(value) ? value.length > 0 :
      (isObject(value) ? Object.keys(value).length > 0 : !!clean(value));
    r.additionalInfo = {
      languages: toItems(hasData(languages) ? languages : pickData(d, "languagesKnown", "languages")),
      interests: toItems(hasData(interests) ? interests : pickData(d, "areasOfInterest", "interests")),
      otherInformation: pick(a, "otherInformation", "other", "additionalDetails", "miscellaneous") ||
        pick(d, "otherInformation", "additionalDetails")
    };
    return pruneEmpty(r);
  }

  // Old flat Page 4 format (written by the earlier Page 3) -> v2.
  function fromLegacy(f) {
    const r = blank(), g = (o, ...k) => pick(o, ...k);
    const p = isObject(f.personal) ? f.personal : {};
    r.personalDetails = {
      fullName: g(p, "full_name"), email: g(p, "email_address"), phone: g(p, "phone_number"), location: g(p, "location"),
      linkedin: g(p, "linkedin_profile_optional"), github: g(p, "github_profile_optional"),
      portfolio: g(p, "portfolio_website_optional", "portfolio"), blog: g(p, "personal_blog_optional", "blog"),
      profilePhoto: typeof p.profilePhoto === "string" && p.profilePhoto.startsWith("data:image/") ? p.profilePhoto : null
    };
    r.careerObjectiveSummary = g(f.summary, "professional_summary", "career_objective");
    r.education = toObjects(f.education).map(e => ({
      educationLevel: "", degree: g(e, "degree_qualification"), institutionName: g(e, "institution"), boardUniversity: g(e, "university_board"),
      specialization: g(e, "specialization"), startYear: g(e, "start_year"), endYear: g(e, "completion_year"), cgpaPercentage: g(e, "cgpa_percentage")
    }));
    const s = isObject(f.skills) ? f.skills : {};
    r.skills = {
      programmingLanguages: toItems(s.programming_languages), webTechnologies: toItems(s.web_technologies), databases: toItems(s.databases),
      frameworksLibraries: toItems(s.frameworks_libraries), toolsPlatforms: toItems(s.tools_platforms), softSkills: toItems(s.soft_skills),
      otherSkills: toItems(s.other_skills_strengths)
    };
    r.projects = toObjects(f.projects).map(e => ({
      projectName: g(e, "project_name"), projectType: "", technologiesUsed: g(e, "technologies_used"), projectUrl: g(e, "project_url"),
      timeline: "", role: g(e, "your_role"), description: g(e, "project_description"), outcome: ""
    }));
    const split = t => { const m = clean(t).split(/\s+(?:-|–|—|to)\s+/i); return [m[0] || "", m[1] || ""]; };
    r.experience = toObjects(f.experience).map(e => {
      const [a, b] = split(e.employment_period), current = /^(present|current|ongoing)$/i.test(b);
      return { position: g(e, "job_title_role"), company: g(e, "company_organization"), employmentType: "", startDate: a, endDate: b, currentlyWorking: current, responsibilities: g(e, "responsibilities") };
    });
    r.positionsOfResponsibility = toObjects(f.responsibility).map(e => {
      const [a, b] = split(e.duration), current = /^(present|current|ongoing)$/i.test(b);
      return { designation: g(e, "position_role"), organization: g(e, "organization"), startDate: a, endDate: b, currentlyWorking: current, contributions: g(e, "description") };
    });
    r.certifications = toObjects(f.certifications).map(e => ({
      name: g(e, "certification_name"), issuingOrganization: g(e, "issuing_organization"), date: g(e, "date_year"), credentialUrl: g(e, "credential_url")
    }));
    r.achievements = toObjects(f.achievements).map(e => ({
      name: g(e, "achievement_award"), awardingBody: g(e, "issuing_organization"), date: g(e, "year"), description: g(e, "description")
    }));
    const a = isObject(f.additional) ? f.additional : {};
    r.additionalInfo = { languages: toItems(a.languages_known), interests: toItems(a.areas_of_interest), otherInformation: g(a, "other_information") };
    return pruneEmpty(r);
  }

  // Remove repeated entries in which every field is empty (accidental empty records).
  function pruneEmpty(r) {
    LIST_KEYS.forEach(k => { r[k] = r[k].filter(e => !isBlank(e)); });
    return r;
  }

  /*
    Which resume is this? Page 3 gives no upload ID, so it is built from the extraction itself:
    file name + extraction time + a fingerprint of the extracted content. Two different resumes
    with the same file name therefore never share an identity, and a refresh of Page 4 keeps it.
  */
  function identityOf(extracted) {
    if (!extracted) return "";
    if (extracted.sourceId) return String(extracted.sourceId);
    const content = Object.assign({}, extracted);
    delete content.extractedAt; delete content.sections;
    return [clean(extracted.fileName), clean(extracted.extractedAt), hashText(JSON.stringify(content))].join("|");
  }

  /*
    Priority:
    1. Page 4 data that belongs to the resume currently extracted (or any Page 4 data when no extraction is present).
    2. Otherwise Page 3's extraction starts the form again, so an old resume never leaks into a new one.
    3. Old flat data from the earlier Page 3 is migrated when nothing better exists.
  */
  function loadResume() {
    let stored = null, parsed = null, storageReadFailed = false;
    try { stored = safeParse(localStorage.getItem(STORAGE_KEY)); }
    catch (e) {
      storageReadFailed = true;
      if (window.console) console.error("CareerFit Page 4: localStorage read failed", e);
    }
    try { parsed = safeParse(sessionStorage.getItem(EXTRACTED_KEY)); }
    catch (e) {
      storageReadFailed = true;
      if (window.console) console.error("CareerFit Page 4: sessionStorage read failed", e);
    }
    const extracted = isObject(parsed) ? parsed : null;
    const id = identityOf(extracted);
    try {
      if (isV2(stored) && (!extracted || String(stored._meta.sourceId || "") === id)) return { resume: normalize(stored), notice: "" };
      if (extracted) { const r = fromExtraction(extracted); r._meta.sourceId = id; return { resume: r, notice: "" }; }
      if (isLegacy(stored)) return { resume: fromLegacy(stored), notice: "" };
      if (isV2(stored)) return { resume: normalize(stored), notice: "" };
    } catch (e) {
      if (window.console) console.error("CareerFit Page 4: could not read saved data", e);
      const r = blank(); r._meta.sourceId = id;
      return { resume: r, notice: "Some saved information could not be read, so the form was reset. You can enter your details again." };
    }
    return {
      resume: blank(),
      notice: storageReadFailed ? "Browser storage could not be read. Your extracted details may not have loaded; check browser storage permissions before continuing." : ""
    };
  }

  /* ---------------------------------------------------------
     5. STATE AND SAVING
  --------------------------------------------------------- */
  const loaded = loadResume();
  let resume = loaded.resume;
  let currentSection = "personal";
  let editor = null;            // { list, index, initial } while an entry editor is open
  let saveTimer = null;

  function setStatus(message, type) {
    statusEl.textContent = message || "";
    statusEl.className = type || "";
  }
  // Writes the resume and reads it back. Returns false only on a genuine storage failure.
  function persist(quiet) {
    resume._meta.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(resume));
      if (!isV2(safeParse(localStorage.getItem(STORAGE_KEY)))) throw new Error("read-back failed");
      return true;
    } catch (e) {
      if (!quiet) setStatus("Your changes could not be saved because browser storage is full or blocked. Please free some space and try again.", "error");
      return false;
    }
  }
  function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(() => persist(true), 400); }

  /* ---------------------------------------------------------
     6. FIELD RENDERING
  --------------------------------------------------------- */
  function fieldHTML(f, value) {
    const v = value == null ? "" : value;
    const label = `<span class="field-label">${esc(f.label)}</span>`;
    const err = `<small class="field-error" data-error-for="${f.key}"></small>`;
    if (f.type === "checkbox") {
      return `<label class="check-row"><input type="checkbox" name="${f.key}"${v ? " checked" : ""}><span>${esc(f.label)}</span></label>`;
    }
    if (f.type === "select") {
      const opts = f.options.slice();
      if (v && !opts.includes(v)) opts.push(v);                    // a value from the resume that is not in the list is kept as its own choice
      return `<label>${label}<select name="${f.key}"><option value="">Select...</option>${opts.map(o => `<option value="${esc(o)}"${o === v ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>${err}</label>`;
    }
    if (f.type === "textarea") {
      return `<label class="full">${label}<textarea name="${f.key}"${f.tall ? ' class="tall"' : ""} placeholder="${esc(f.placeholder || f.label)}">${esc(v)}</textarea>${err}</label>`;
    }
    const input = `<input name="${f.key}" type="${f.type || "text"}" value="${esc(v)}" placeholder="${esc(f.placeholder || f.label)}">`;
    if (f.icon) {
      return `<label class="with-icon">${label}<span class="input-wrap"><svg viewBox="0 0 24 24">${f.icon}</svg>${input}</span>${err}</label>`;
    }
    return `<label>${label}${input}${err}</label>`;
  }

  function readFields(container, defs) {
    const out = {};
    defs.forEach(f => {
      const el = container.querySelector(`[name="${f.key}"]`);
      if (!el) return;
      out[f.key] = f.type === "checkbox" ? el.checked : el.value.trim();
    });
    return out;
  }
  // Shows warnings under the fields. They never block anything.
  function showWarnings(container, warnings) {
    container.querySelectorAll(".invalid").forEach(el => el.classList.remove("invalid"));
    container.querySelectorAll(".field-error").forEach(el => { el.textContent = ""; });
    warnings.forEach(w => {
      const slot = container.querySelector(`[data-error-for="${w.key}"]`);
      const input = container.querySelector(`[name="${w.key}"]`);
      if (slot) slot.textContent = w.message;
      if (input) (input.closest(".input-wrap") || input).classList.add("invalid");
    });
  }

  /* ---------------------------------------------------------
     7. WARNINGS (format checks only; nothing here blocks saving or navigating)
  --------------------------------------------------------- */
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function urlWarnings(defs, values) {
    return defs.filter(f => f.type === "url" && values[f.key] && normalizeUrl(values[f.key]) === null)
      .map(f => ({ key: f.key, message: "This web address doesn't look valid. Check it or leave it as it is." }));
  }
  function personalWarnings(values) {
    const w = urlWarnings(SECTIONS.personal.fields, values);
    if (values.email && !EMAIL_RE.test(values.email)) w.push({ key: "email", message: "This email address doesn't look valid." });
    if (values.phone) {
      const digits = values.phone.replace(/\D/g, "");
      if (!/^[+\d\s().\-]+$/.test(values.phone) || digits.length < 7 || digits.length > 15) w.push({ key: "phone", message: "This phone number doesn't look valid." });
    }
    return w;
  }
  function entryWarnings(list, values) {
    return urlWarnings(list.fields, values).concat(list.check ? list.check(values) : []);
  }
  function collectWarnings() {
    const out = personalWarnings(resume.personalDetails).map(w => `Personal Information: ${w.message}`);
    Object.keys(SECTIONS).forEach(key => {
      const cfg = SECTIONS[key];
      if (cfg.kind !== "list") return;
      cfg.lists.forEach(list => resume[list.key].forEach((entry, i) => {
        entryWarnings(list, entry).forEach(w => out.push(`${cfg.title}, entry ${i + 1}: ${w.message}`));
      }));
    });
    return out;
  }

  /* ---------------------------------------------------------
     8. SECTION RENDERING
  --------------------------------------------------------- */
  const currentList = sectionKey => SECTIONS[sectionKey].lists[0];

  function showSection(sectionKey, options) {
    options = options || {};
    if (!SECTIONS[sectionKey]) return;
    currentSection = sectionKey;
    editor = null;
    const cfg = SECTIONS[sectionKey];
    titleEl.textContent = cfg.title;
    subtitleEl.textContent = cfg.subtitle;
    if (photoBox) photoBox.style.display = sectionKey === "personal" ? "flex" : "none";
    updatePhotoUI();
    nav.querySelectorAll("button").forEach(b => {
      const on = b.dataset.section === sectionKey;
      b.classList.toggle("selected", on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    if (cfg.kind === "form") renderForm(cfg);
    else if (cfg.kind === "chips") renderChips(cfg);
    else renderList(sectionKey);
    if (!options.keepStatus) setStatus("");
  }

  function renderForm(cfg) {
    const values = cfg.target(resume);
    fields.innerHTML = cfg.fields.map(f => fieldHTML(f, values[f.key])).join("");
  }

  function chipListHTML(items) {
    if (!items.length) return '<span class="chip-empty">Nothing added yet</span>';
    return items.map((s, i) => `<span class="chip" data-index="${i}"><button type="button" class="chip-text" title="Click to edit">${esc(s)}</button><button type="button" class="chip-del" aria-label="Remove ${esc(s)}">&times;</button></span>`).join("");
  }
  function renderChips(cfg) {
    const target = cfg.target(resume);
    const groups = cfg.groups.map(g => `
      <div class="chip-group" data-group="${g.key}">
        <span class="field-label">${esc(g.label)}</span>
        <div class="chip-list">${chipListHTML(target[g.key])}</div>
        <div class="chip-add"><input type="text" placeholder="Type and press Enter to add" aria-label="Add to ${esc(g.label)}"><button type="button" class="chip-add-btn">Add</button></div>
      </div>`).join("");
    const extra = (cfg.fields || []).map(f => fieldHTML(f, target[f.key])).join("");
    fields.innerHTML = groups + extra;
  }

  function renderList(sectionKey) {
    const cfg = SECTIONS[sectionKey], list = currentList(sectionKey);
    fields.innerHTML = `<div class="multiple-entry-area"><div class="multiple-entry-heading"><h3>${esc(cfg.title)} Entries</h3><button type="button" id="addEntryBtn" class="add-entry-btn">+ Add New</button></div><div id="entryList">${cardsHTML(list)}</div><div id="entryEditor"></div></div>`;
  }
  function cardsHTML(list) {
    const entries = resume[list.key];
    if (!entries.length) return '<p class="empty-entry-message">No entries added yet. Click Add New to add your first entry. You can also continue without adding any.</p>';
    return entries.map((entry, i) => {
      const card = list.card(entry);
      return `<div class="entry-card"><div class="entry-card-content"><h3>${esc(card[0] || "Untitled entry")}</h3><p>${esc(card[1] || "")}</p><span>Entry ${i + 1}</span></div><div class="entry-card-actions"><button type="button" data-action="edit" data-index="${i}">Edit</button><button type="button" data-action="delete" data-index="${i}">Delete</button></div></div>`;
    }).join("");
  }

  /* ---------------------------------------------------------
     9. ENTRY EDITOR (add / edit one repeated entry)
  --------------------------------------------------------- */
  function openEditor(index) {
    const list = currentList(currentSection);
    if (editor) { resolveEditor(); scheduleSave(); $("entryList").innerHTML = cardsHTML(list); }   // keep whatever was typed in the previous entry
    const existing = index === null ? {} : resume[list.key][index];
    const box = $("entryEditor");
    box.innerHTML = `
      <div class="entry-editor">
        <h3>${index === null ? "Add New Entry" : "Edit Entry"}</h3>
        <div class="entry-editor-fields">${list.fields.map(f => fieldHTML(f, existing[f.key])).join("")}</div>
        <div class="entry-editor-actions"><button type="button" id="cancelEntryBtn">Cancel</button><button type="button" id="saveEntryBtn">Save Entry</button></div>
      </div>`;
    syncCurrentlyWorking(box);
    editor = { list, index, initial: JSON.stringify(readFields(box, list.fields)) };
    const first = box.querySelector("input:not([type=checkbox]), select, textarea");
    if (first) { first.focus(); box.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
  }
  function closeEditor() {
    editor = null;
    const box = $("entryEditor");
    if (box) box.innerHTML = "";
  }
  function syncCurrentlyWorking(box) {
    const check = box.querySelector('[name="currentlyWorking"]'), end = box.querySelector('[name="endDate"]');
    if (!check || !end) return;
    end.readOnly = check.checked;
    if (check.checked) end.value = "Present";
    else if (/^present$/i.test(end.value)) end.value = "";
  }

  function commitEntry(values) {
    const list = editor.list, index = editor.index;
    list.fields.forEach(f => { if (f.type === "url") values[f.key] = tidyUrl(values[f.key]); });
    if (index === null) resume[list.key].push(values); else resume[list.key][index] = values;
    editor = null;
    return index === null ? "add" : "update";
  }

  // Called before leaving a section or saving: whatever the user typed in an open entry is kept.
  function resolveEditor() {
    if (!editor) return;
    const box = $("entryEditor"), values = readFields(box, editor.list.fields);
    if (JSON.stringify(values) !== editor.initial && !isBlank(values)) commitEntry(values);
    else closeEditor();
  }

  function saveEditorEntry() {
    if (!editor) return;
    const box = $("entryEditor"), values = readFields(box, editor.list.fields);
    if (isBlank(values)) { setStatus("Enter at least one detail before saving this entry, or click Cancel.", "error"); return; }
    const warnings = entryWarnings(editor.list, values);
    const kind = commitEntry(values);
    const saved = persist();
    showSection(currentSection, { keepStatus: true });
    if (!saved) return;
    const done = kind === "add" ? "New entry added successfully." : "Entry updated successfully.";
    setStatus(warnings.length ? `${done} Please double-check: ${warnings[0].message}` : done, warnings.length ? "warn" : "ok");
  }

  /* ---------------------------------------------------------
     10. COMMITTING THE CURRENT SECTION
  --------------------------------------------------------- */
  function writeForm() {
    const cfg = SECTIONS[currentSection], target = cfg.target(resume);
    Object.assign(target, readFields(fields, cfg.fields));
  }
  function addChips(group, text) {
    const arr = SECTIONS[currentSection].target(resume)[group];
    const have = new Set(arr.map(s => s.toLowerCase()));
    let added = 0;
    splitItems(text).map(s => s.trim()).filter(Boolean).forEach(s => {
      s = s.slice(0, 60);
      if (!have.has(s.toLowerCase())) { arr.push(s); have.add(s.toLowerCase()); added++; }
    });
    return added;
  }
  function flushChipInputs() {
    fields.querySelectorAll(".chip-group").forEach(g => {
      const input = g.querySelector(".chip-add input");
      if (input && input.value.trim()) { addChips(g.dataset.group, input.value); input.value = ""; }
    });
  }

  // Puts everything on screen into the resume object. Never fails because of missing information.
  function commitCurrent() {
    const cfg = SECTIONS[currentSection];
    if (cfg.kind === "form") writeForm();
    else if (cfg.kind === "chips") {
      flushChipInputs();
      Object.assign(cfg.target(resume), readFields(fields, cfg.fields || []));
    } else resolveEditor();
  }

  function goTo(sectionKey) {
    if (!SECTIONS[sectionKey] || sectionKey === currentSection) return;
    commitCurrent();
    if (!persist()) return;
    showSection(sectionKey);
  }

  // Shared by both save buttons: collect, tidy and store everything.
  function saveEverything() {
    commitCurrent();
    pruneEmpty(resume);
    ["linkedin", "github", "portfolio", "blog"].forEach(k => { resume.personalDetails[k] = tidyUrl(resume.personalDetails[k]); });
    return persist();
  }

  /* ---------------------------------------------------------
     11. PROFILE PHOTO
  --------------------------------------------------------- */
  function updatePhotoUI() {
    if (!photoBox) return;
    const photo = resume.personalDetails.profilePhoto;
    const img = photoBox.querySelector(".photo-preview"), icon = photoBox.querySelector(":scope > svg");
    const bold = photoBox.querySelector("b"), small = photoBox.querySelector("small");
    if (img) { img.hidden = !photo; if (photo) img.src = photo; }
    if (icon) icon.hidden = !!photo;
    if (bold) bold.textContent = photo ? "Change Photo" : "Update Photo";
    if (small) small.textContent = photo ? "(Photo added)" : "(Optional)";
    if (photoRemove) photoRemove.hidden = !photo || currentSection !== "personal";
  }
  function readAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }
  // Shrinks the image so the saved photo stays small (about 20-60 KB) and fits in localStorage.
  function shrinkImage(dataUrl) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.85));
        } catch (e) { resolve(dataUrl.length < 900000 ? dataUrl : null); }
      };
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    });
  }
  async function handlePhoto(file) {
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) { setStatus("Please choose a JPG, PNG or WebP image.", "error"); return; }
    if (file.size > PHOTO_MAX_BYTES) { setStatus("That image is larger than 3 MB. Please choose a smaller one.", "error"); return; }
    try {
      const small = await shrinkImage(await readAsDataURL(file));
      if (!small) { setStatus("That image could not be read. Please try another one.", "error"); return; }
      const previous = resume.personalDetails.profilePhoto;
      resume.personalDetails.profilePhoto = small;
      if (persist()) { updatePhotoUI(); setStatus(previous ? "Profile photo replaced." : "Profile photo added.", "ok"); }
      else { resume.personalDetails.profilePhoto = previous; updatePhotoUI(); }
    } catch (e) { setStatus("That image could not be read. Please try another one.", "error"); }
  }

  /* ---------------------------------------------------------
     12. EVENTS (each listener is registered exactly once)
  --------------------------------------------------------- */
  nav.addEventListener("click", event => {
    const button = event.target.closest("button[data-section]");
    if (button && button.dataset.section !== currentSection) goTo(button.dataset.section);
  });

  fields.addEventListener("click", event => {
    const t = event.target;
    if (t.closest("#addEntryBtn")) { openEditor(null); return; }
    const entryBtn = t.closest(".entry-card-actions button");
    if (entryBtn) {
      const index = Number(entryBtn.dataset.index), list = currentList(currentSection);
      if (entryBtn.dataset.action === "edit") openEditor(index);
      else {
        resolveEditor();
        if (window.confirm("Are you sure you want to delete this entry?")) {
          resume[list.key].splice(index, 1);
          const saved = persist();
          showSection(currentSection, { keepStatus: true });
          if (saved) setStatus("Entry deleted successfully.", "ok");
        } else showSection(currentSection, { keepStatus: true });
      }
      return;
    }
    if (t.closest("#cancelEntryBtn")) { closeEditor(); setStatus(""); return; }
    if (t.closest("#saveEntryBtn")) { saveEditorEntry(); return; }

    const group = t.closest(".chip-group");
    if (group) {
      const key = group.dataset.group, arr = SECTIONS[currentSection].target(resume)[key];
      const chip = t.closest(".chip");
      if (t.closest(".chip-del") && chip) { arr.splice(Number(chip.dataset.index), 1); refreshChips(group); scheduleSave(); }
      else if (t.closest(".chip-text") && chip) beginChipEdit(group, chip);
      else if (t.closest(".chip-add-btn")) {
        const input = group.querySelector(".chip-add input");
        if (addChips(key, input.value)) { input.value = ""; refreshChips(group); scheduleSave(); }
        input.focus();
      }
    }
  });

  function refreshChips(group) {
    const arr = SECTIONS[currentSection].target(resume)[group.dataset.group];
    group.querySelector(".chip-list").innerHTML = chipListHTML(arr);
  }
  function beginChipEdit(group, chip) {
    const arr = SECTIONS[currentSection].target(resume)[group.dataset.group], index = Number(chip.dataset.index);
    const input = document.createElement("input");
    input.type = "text"; input.className = "chip-edit"; input.value = arr[index]; input.setAttribute("aria-label", "Edit item");
    chip.replaceChildren(input);
    input.focus(); input.select();
    let done = false;
    const finish = save => {
      if (done) return;
      done = true;
      const value = input.value.trim().slice(0, 60);
      if (save) {
        const dup = arr.some((s, i) => i !== index && s.toLowerCase() === value.toLowerCase());
        if (!value || dup) arr.splice(index, 1); else arr[index] = value;
        scheduleSave();
      }
      refreshChips(group);
    };
    input.addEventListener("blur", () => finish(true));
    input.addEventListener("keydown", e => {
      if (e.key === "Enter") { e.preventDefault(); finish(true); }
      if (e.key === "Escape") { e.preventDefault(); finish(false); }
    });
  }

  // Typing: keep memory and storage up to date; clear old warnings on that field.
  fields.addEventListener("input", event => {
    const el = event.target;
    if (el.classList && el.classList.contains("invalid")) el.classList.remove("invalid");
    if (el.closest && el.closest(".input-wrap")) el.closest(".input-wrap").classList.remove("invalid");
    const slot = el.name && fields.querySelector(`[data-error-for="${el.name}"]`);
    if (slot) slot.textContent = "";
    const cfg = SECTIONS[currentSection];
    if (cfg.kind === "form") { writeForm(); scheduleSave(); }
    else if (cfg.kind === "chips" && el.name) { Object.assign(cfg.target(resume), readFields(fields, cfg.fields || [])); scheduleSave(); }
  });
  // Leaving a field: show format warnings (soft, never blocking).
  fields.addEventListener("change", event => {
    const el = event.target, cfg = SECTIONS[currentSection];
    if (el.name === "currentlyWorking") { const box = $("entryEditor"); if (box) syncCurrentlyWorking(box); }
    if (cfg.kind === "form" && currentSection === "personal") showWarnings(fields, personalWarnings(readFields(fields, cfg.fields)));
    else if (cfg.kind === "list" && editor) { const box = $("entryEditor"); showWarnings(box, entryWarnings(editor.list, readFields(box, editor.list.fields))); }
  });

  // Enter never submits the page by accident: it adds a skill, saves an open entry, or does nothing.
  form.addEventListener("keydown", event => {
    if (event.key !== "Enter" || event.target.tagName !== "INPUT" || event.target.type === "checkbox") return;
    event.preventDefault();
    if (event.target.closest(".chip-add")) {
      const group = event.target.closest(".chip-group");
      if (addChips(group.dataset.group, event.target.value)) { event.target.value = ""; refreshChips(group); scheduleSave(); }
    } else if (event.target.closest(".entry-editor")) saveEditorEntry();
  });

  /* ---- Button 1: Save Changes (stays on Page 4) ---- */
  saveBtn.addEventListener("click", () => {
    if (!saveEverything()) return;                         // persist() already explained the failure
    if (SECTIONS[currentSection].kind === "list") showSection(currentSection, { keepStatus: true });
    const warnings = collectWarnings();
    if (warnings.length) setStatus(`Changes saved. Please double-check: ${warnings[0]}${warnings.length > 1 ? ` (+${warnings.length - 1} more)` : ""}`, "warn");
    else setStatus("Changes saved successfully.", "ok");
  });

  /* ---- Button 2: Save Changes & Continue (the ONE submit handler). Never blocked by incomplete data. ---- */
  form.noValidate = true;
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!saveEverything()) return;                         // only a real save failure stops us
    continueBtn.disabled = true;
    window.location.href = NEXT_URL;
  });

  $("backBtn").addEventListener("click", () => {
    commitCurrent();
    if (!persist()) return;
    window.location.href = BACK_URL;
  });

  photoInput.addEventListener("change", event => { handlePhoto(event.target.files[0]); event.target.value = ""; });
  if (photoRemove) photoRemove.addEventListener("click", () => {
    resume.personalDetails.profilePhoto = null;
    if (persist()) { updatePhotoUI(); setStatus("Profile photo removed.", "ok"); }
  });

  // Never lose typing if the tab is closed or refreshed.
  window.addEventListener("pagehide", () => {
    try { commitCurrent(); persist(true); }
    catch (e) { if (window.console) console.error("CareerFit Page 4: final save attempt failed", e); }
  });

  /* ---------------------------------------------------------
     13. START
  --------------------------------------------------------- */
  persist(true);                   // keeps the very first (extracted) state, so a refresh restores it
  showSection("personal");
  if (loaded.notice) setStatus(loaded.notice, "warn");
  window.CareerFitEditResume = { storageKey: STORAGE_KEY, version: DATA_VERSION };
})();
