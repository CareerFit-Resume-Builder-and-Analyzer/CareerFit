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
    skills: ["skills", "technical skills", "strengths", "key skills", "core competencies", "skill set"],
    projects: ["projects", "academic projects", "personal projects", "key projects"],
    openSource: ["open source", "open source contributions", "open source projects", "open source projects contributions"],
    experience: ["experience", "work experience", "professional experience", "internship", "internships", "internship experience", "internship training", "internships trainings", "employment history"],
    responsibility: ["positions of responsibility", "position of responsibility", "leadership experience", "leadership", "extracurricular activities", "extra curricular activities", "co curricular activities", "volunteer experience", "volunteering"],
    certifications: ["certifications", "certificates", "certification", "trainings certifications", "training certifications", "trainings and certifications", "training", "trainings", "courses", "courses certifications", "professional certifications"],
    achievements: ["achievements", "awards", "achievements awards", "achievements and awards", "honors and awards"],
    additional: ["additional information", "other information", "additional details", "languages", "languages known", "interests", "areas of interest", "hobbies"]
  };
  // Unknown wording: a short ALL-CAPS line is classified by the key word in it.
  const WORDS = { summary: /OBJECTIVE|SUMMARY|PROFILE/, education: /EDUCATION|ACADEMIC (DETAILS|BACKGROUND|RECORD)|QUALIFICATION/, skills: /SKILL|PROFICIENC|COMPETENC|TECHNOLOGIES/, projects: /PROJECT/, experience: /EXPERIENCE|INTERNSHIP|EMPLOYMENT|WORK HISTORY/, responsibility: /RESPONSIBILIT|LEADERSHIP|ACTIVITIES|VOLUNTEER/, certifications: /CERTIFICA|TRAINING|COURSE/, achievements: /ACHIEVEMENT|AWARD|HONOU?R/, additional: /LANGUAGES|INTEREST|HOBBIES/ };
  const MORE = { summary: ["executive profile"], education: ["learning journey", "education training"], skills: ["skills tools", "technical expertise", "what i can do"],
    projects: ["selected work", "selected projects", "project portfolio", "things i have built", "research projects"], openSource: ["open source", "community open source", "community work", "publications open contributions"],
    experience: ["career history", "work history", "where i have worked"], responsibility: ["positions held", "responsibility", "campus involvement", "leadership service"],
    certifications: ["certificates", "certifications honours", "credentials recognition", "courses recognition"], achievements: ["honours", "recognition", "awards additional", "awards achievements"],
    additional: ["other details", "beyond the classroom", "research interests", "additional details", "personal information"] };
  for (const k in MORE) { for (const other in HEADINGS) HEADINGS[other] = HEADINGS[other].filter(h => !MORE[k].includes(h)); HEADINGS[k].push(...MORE[k]); }
  const headingOf = t => Object.keys(HEADINGS).find(k => HEADINGS[k].includes(norm(t))) ||
    (t === t.toUpperCase() && t.split(/\s+/).length <= 4 && !/[\d–—@.,]|^[•●▪]| - /.test(t) ? Object.keys(WORDS).find(k => WORDS[k].test(t)) : undefined);

  // Split each visual row wherever there is a wide gap, so columns stay apart.
  function toSegments(items, page, gap = 1.8) {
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
        if (seg && x - seg.right <= h * gap) {
          seg.text = clean(seg.text + (x - seg.right > h * 0.15 ? " " : "") + i.str);
          seg.right = x + i.width;
          seg.h = Math.max(seg.h, h);
        } else out.push(seg = { text: clean(i.str), x, right: x + i.width, y: row.y, h, page });
      });
    });
    return out.filter(s => !/^page\s*[-–—:]?\s*\d+(\s*(\/|of)\s*\d+)?$/i.test(s.text));
  }

  // A title is a line with a date directly under it. Each title owns only its own column.
  // Dates may sit under, beside or inside a title. Move them all under the title.
  const TRAILING = new RegExp(`^(.{4,}?)\\s*[(|,]\\s*(${POINT}(?:\\s*(?:[-–—]|to)\\s*${POINT})?)\\)?$`, "i");
  function datesUnder(segs) {
    return segs.flatMap(s => {
      if (DATE.test(s.text)) {
        const above = segs.some(o => o !== s && !DATE.test(o.text) && Math.abs(o.x - s.x) < 8 && o.y > s.y && o.y - s.y < s.h * 2.5);
        const beside = segs.find(o => !DATE.test(o.text) && o.page === s.page && Math.abs(o.y - s.y) <= 2.5 && o.x < s.x);
        return [!above && beside ? { ...s, x: beside.x, y: beside.y - 1 } : s];
      }
      const m = !BULLET.test(s.text) && s.text.match(TRAILING);
      return m ? [{ ...s, text: m[1] }, { ...s, text: m[2], y: s.y - 1 }] : [s];
    });
  }

  const YEAR = /(19|20)\d{2}/, URLRE = /(?:[\w-]+\.)+[a-z]{2,}\/[^\s|]*/i;
  // "Title | Organisation | Type | Date" headers, possibly wrapped over two lines, followed by description lines.
  function pipeRecords(segs) {
    const out = [];
    segs.forEach(s => {
      const last = out[out.length - 1], t = s.text;
      const wrapped = last && !last.body.length && (/\|\s*$|\b[A-Z][a-z]{2}$/.test(last.head) && !YEAR.test(last.head.slice(-6)) || !YEAR.test(last.head) && (t.includes("|") || DATE.test(t)) || URLRE.test(t) && !/\s/.test(t));
      if (wrapped) last.head += " " + t;
      else if (t.includes("|")) out.push({ head: t, body: [], seg: s });
      else if (last) last.body.push(t);
      else out.push({ head: t, body: [], seg: s });
    });
    return out.map(r => {
      const parts = r.head.split("|").map(clean).filter(Boolean), body = r.body.join(" ");
      const date = parts.slice(1).find(x => YEAR.test(x) && !URLRE.test(x)) || "";
      const [name, extra] = parts[0].split(/\s+[—–]\s+/);
      const rest = parts.slice(1).filter(x => x !== date && !URLRE.test(x));
      const say = re => clean(((body.match(re) || [])[1] || ""));
      return { name, extra: extra || "", rest, date, body, head: r.head, url: (r.head + " " + body).match(URLRE)?.[0] || "",
        role: say(/(?:role|(?:my |individual )?contribution)\s*:\s*([^.]+)/i), outcome: say(/(?:outcome|result|impact)\s*:\s*([^.]+)/i) };
    });
  }
  const piped = segs => segs.some(s => s.text.includes("|"));

  function pipeEducation(all) {
    const [first, ...others] = all.split(/[|,]/).map(clean).filter(Boolean);
    const m = first.match(/^([BM]\.?\s?(?:Tech|Sc|Des|Com|E|A)\.?)\s+(.+)$/i);
    const year = others.filter(x => YEAR.test(x)).join(" ").match(/(19|20)\d{2}/g) || [];
    const score = others.find(x => /%|\/\s*10|CGPA/i.test(x)) || "";
    const words = others.filter(x => !YEAR.test(x) && x !== score);
    const inst = words.find(x => /college|school|institute|HSS\b|campus|academy/i.test(x) && !/board/i.test(x)) || "";
    const board = words.find(x => x !== inst && /board|university|DHSE/i.test(x)) || "";
    const spec = m ? m[2] : words.find(x => x !== inst && x !== board && words.indexOf(x) === 0) || (first.match(/\(([^)]*(?:science|commerce|humanities)[^)]*)\)/i) || [])[1] || "";
    return { courseDegree: m ? m[1] : first, specialization: spec || ND, institutionName: inst || (/university/i.test(board) && !/anna/i.test(board) ? board : ND), boardUniversity: board || ND,
      startYear: year.length > 1 ? year[0] : ND, endYear: year[year.length - 1] || ND, cgpaPercentage: clean(score.replace(/CGPA\s*:?/i, "")) || ND };
  }

  function blocks(input) {
    const segs = datesUnder(input);
    const under = (a, b) => a.page === b.page && Math.abs(a.x - b.x) < 8 && a.y - b.y > 0 && a.y - b.y < a.h * 2.5;
    let titles = segs.filter(s => !DATE.test(s.text) && segs.some(d => DATE.test(d.text) && under(s, d)));
    // No dates at all: a bigger gap than usual starts a new entry.
    if (!titles.length) titles = segs.filter((s, i) => !i || segs[i - 1].page !== s.page || segs[i - 1].y - s.y > s.h * 2);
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

  // Sidebar resumes: headings start at two very different x positions, so read each column alone.
  function columns(p, i) {
    const xs = toSegments(p.items, i).filter(s => headingOf(s.text)).map(s => s.x).sort((a, b) => a - b);
    const right = xs.filter(x => x - xs[0] > 150);
    if (right.length < 2 || xs.length - right.length < 2) return [toSegments(p.items, i)];
    const split = right[0] - 12;
    // Anything above the first heading (name, photo area) spans both columns.
    const first = Math.max(...toSegments(p.items, i).filter(s => headingOf(s.text)).map(s => s.y));
    const body = p.items.filter(t => t.transform[5] <= first + 3);
    return [toSegments(p.items.filter(t => t.transform[5] > first + 3), i),
      ...[body.filter(t => t.transform[4] < split), body.filter(t => t.transform[4] >= split)].map(c => toSegments(c, i, 6))];
  }

  const BULLET = /^[•●▪◦\uf0b7]\s*/;
  // Joins wrapped lines. Returns [{ text, bullet }]; indented lines continue the bullet above.
  function entries(segs) {
    const out = [];
    let mark = null;
    segs.forEach(s => {
      const last = out[out.length - 1];
      if (BULLET.test(s.text)) { mark = s.x; out.push({ text: s.text.replace(BULLET, ""), bullet: true }); }
      else if (last && last.bullet && s.x > mark + 8) last.text = clean(last.text + " " + s.text);
      else if (last && !last.bullet && /^\(/.test(s.text)) last.text += " " + s.text;
      else out.push({ text: s.text, bullet: false });
    });
    return out;
  }
  const bulleted = segs => segs.some(s => BULLET.test(s.text));
  const splitName = t => { const m = t.match(/^(.*?)\s*[–—]\s*(.*)$/); return m ? [m[1], m[2]] : [t, ""]; };

  function education(segs) {
    const degree = /b\.?\s?tech|m\.?\s?tech|bachelor|master|\bbca\b|\bmca\b|b\.?sc\b|m\.?sc\b|\bmba\b|ph\.?d|diploma|secondary|sslc|\bxii\b|\b1[02]th\b|plus two|\bhsc\b|pre-university|b\.des|b\.com|b\.e\./i;
    const groups = [];
    segs.forEach(s => {
      if (degree.test(s.text.split(/[|,]/)[0])) groups.push([s]);
      else if (groups.length) groups[groups.length - 1].push(s);
      else groups.push([s]);
    });
    return groups.map(g => {
      const texts = g.map(s => s.text), all = texts.join(" | ");
      const affiliated = (texts.join(" ").match(/Affiliated to ([^)]+)\)?/i) || [])[1] || "";
      const passed = (all.match(/Year of (?:Graduation|Passing)\s*:?\s*((?:19|20)\d{2})/i) || [])[1];
      const head = texts[0], cut = head.indexOf(",");
      let course = cut > 0 ? head.slice(0, cut) : head, rest = cut > 0 ? clean(head.slice(cut + 1)) : "";
      const board = affiliated || (/board|university|department/i.test(rest) ? rest : "");
      const inst = texts.slice(1).find(t => /college|school|institute|university|academy|[A-Z]*HSS\b/i.test(t)) || "";
      const score = (all.match(/(?:CGPA|GPA|Percentage|Score)\s*[:\-]?\s*([\d.]+\s*(?:\/\s*[\d.]+|%)?)/i) || [])[1];
      const other = texts.slice(1).find(t => t !== inst && !DATE.test(t) && !/CGPA|GPA|Percentage|Score|Affiliated|Year of/i.test(t));
      const years = texts.filter(t => DATE.test(t)).concat(passed || []).join(" ").match(/(19|20)\d{2}/g) || [];
      const level = /ph\.?d/i.test(head) ? "PhD" : /m\.?\s?tech|master|\bmca\b|\bmba\b|m\.?sc/i.test(head) ? "Postgraduate"
        : /b\.?\s?tech|bachelor|\bbca\b|b\.?sc/i.test(head) ? "Undergraduate" : /diploma/i.test(head) ? "Diploma"
        : /\bxii\b|12th|senior secondary|higher secondary|plus two|\bhsc\b|pre-university/i.test(head) ? "12th" : /sslc|10th|secondary/i.test(head) ? "10th" : "Other";
      const fromPipes = all.includes("%") || /\|.*\|/.test(all) ? (texts.some(t => (t.match(/\|/g) || []).length > 1) ? pipeEducation(texts.join(" ")) : {}) : {};
      return {
        educationLevel: level, institutionName: inst || ND, boardUniversity: board || ND, courseDegree: course || ND,
        specialization: (!board && rest) || other || ND, startYear: years.length > 1 ? years[0] : ND,
        endYear: years[years.length - 1] || ND, cgpaPercentage: score || ND, rawText: all, ...fromPipes
      };
    });
  }

  function skills(segs) {
    const groups = {
      programmingLanguages: /^(java|python|c|c\+\+|c#|c programming|javascript|typescript|kotlin|go|php|sql)( basics)?$/i,
      webTechnologies: /^(html5?|css3?|react(\.js)?|angular|node\.?js|bootstrap)$/i,
      databases: /dbms|database|sql|mongodb|firebase/i,
      frameworksLibraries: /spring|rest api|junit|react basics|django|flask|express|tensorflow|pytorch|pandas|numpy|streamlit/i,
      toolsPlatforms: /^(git|github|github actions|docker|linux|vs ?code|arduino|aws|azure|figma|postman|jupyter.*|tableau.*)$/i,
      softSkills: /communication|leadership|teamwork|problem.solving|adaptability|time management/i,
      otherSkills: /./
    };
    const out = Object.fromEntries(Object.keys(groups).map(k => [k, []]));
    const labels = [[/programming|languages/i, "programmingLanguages"], [/web|front/i, "webTechnologies"], [/database/i, "databases"], [/framework|librar/i, "frameworksLibraries"], [/tool|platform|operating|ide/i, "toolsPlatforms"], [/soft|people/i, "softSkills"]];
    entries(segs).forEach(({ text }) => {
      const m = text.match(/^([^:]{3,40}):\s*(.*)$/);
      if (!m && /\.$/.test(text) && text.split(" ").length > 3) return out.otherSkills.push(text);
      const key = m && (labels.find(l => l[0].test(m[1])) || [])[1];
      (m ? m[2] : text).replace(/\.$/, "").split(/[,;|•](?![^()]*\))/).map(clean).filter(Boolean)
        .forEach(v => out[key || Object.keys(groups).find(k => groups[k].test(v))].push(v));
    });
    return out;
  }

  // pages: [{ items, links }] as returned by PDF.js
  function parse(pages) {
    const cols = pages.flatMap(columns), segs = cols.flat();
    const sec = Object.fromEntries(Object.keys(HEADINGS).map(k => [k, []]));
    const top = [];
    let now = null;
    // A column that starts without a heading on page 2+ continues the previous section.
    let skillsAside = false;
    cols.forEach(col => {
      if (col[0] && col[0].page === 0) now = null;
      col = col || [];
      col.forEach(s => {
        const raw = s.text.replace(/^\d{1,2}\s+(?=[A-Z])/, ""), h = headingOf(raw);
        if (h) { now = h; if (norm(raw) === "research interests") { now = "additional"; skillsAside = true; } else skillsAside = false; return; }
        if (now && now !== "skills" && /^(languages|interests|areas of interest|other)\s*:/i.test(raw)) sec.additional.push(s);
        else if (now && /^(portfolio|blog)\s*:/i.test(raw)) sec.personal.push(s);
        else if (skillsAside && now === "additional" && !/:/.test(raw)) sec.additional.push({ ...s, text: "Areas of interest: " + raw });
        else (now ? sec[now] : top).push(s);
      });
    });

    const header = top.concat(sec.personal), all = segs.map(s => s.text).join(" \n ");
    const find = re => (all.match(re) || [""])[0];
    const links = pages.flatMap(p => p.links || []);
    const link = re => (headerText.match(new RegExp(`(https?://)?(www\\.)?${re.source}[^\\s|,•]*`, "i")) || [""])[0];
    const biggest = [...header].sort((a, b) => b.h - a.h)[0];
    const headerText = header.map(s => s.text).join(" \n ");
    const contact = header.flatMap(s => s !== biggest ? s.text.split(/[|•]/) : []).map(clean);
    const labelled = (re) => { const c = contact.find(t => re.test(t)); return c ? clean(c.replace(re, "")) : ""; };
    const email = find(/[\w.+-]+@[\w-]+(\.[\w-]+)+/), phone = clean(find(/\+?\d[\d ()-]{8,}\d/));
    const places = contact.filter(t => /^[A-Za-z][A-Za-z .,-]{2,60}$/.test(t) && t !== t.toUpperCase() && !/linkedin|github|portfolio|blog|developer|engineer|student/i.test(t));
    const location = labelled(/^(location|address)\s*:/i) || places.find(t => t.includes(",")) || places[0] || "";
    const site = labelled(/^portfolio\s*:/i) || contact.find(t => /^(?!linkedin|github)[\w-]+(\.[\w-]+)+$/i.test(t)) || "";
    const personalDetails = {
      fullName: biggest ? biggest.text : "", email, phone, location,
      linkedin: link(/linkedin\.com/), github: link(/github\.com/), portfolio: site, blog: labelled(/^blog\s*:/i), profilePhoto: ND
    };

    const urlFor = seg => (links.find(l => l.page === seg.page && seg.y >= l.rect[1] - 4 && seg.y <= l.rect[3] + 2 && seg.x < l.rect[2] && seg.right > l.rect[0]) || {}).url || ND;
    const listed = entries(sec.projects).filter(e => e.bullet).map(e => { const [title, desc] = splitName(e.text); return { title, date: "", lines: desc ? [desc] : [], seg: {} }; });
    const projects = (bulleted(sec.projects) && !sec.projects.some(s => DATE.test(s.text)) ? listed : blocks(sec.projects)).map(b => ({
      projectName: b.title, projectType: ND, technologiesUsed: techIn(b.title + " " + b.lines.join(" ")), projectURL: urlFor(b.seg),
      projectDescription: b.lines.join(" ") || ND, role: ND, outcome: ND, date: b.date || ND, rawText: [b.title, b.date, ...b.lines].join("\n")
    }));
    const openSource = blocks(sec.openSource).map(b => ({
      repositoryName: b.title, organization: ND, projectURL: urlFor(b.seg), contributionType: ND,
      technologiesUsed: techIn(b.lines.join(" ")), description: b.lines.join(" ") || ND, outcome: ND, rawText: b.lines.join("\n")
    }));
    const jobs = [];
    if (bulleted(sec.experience)) entries(sec.experience).forEach(e => {
      if (e.bullet && jobs.length) return jobs[jobs.length - 1].points.push(e.text);
      const duration = (e.text.match(/\(?Duration\s*:\s*([^)]+)\)?/i) || [])[1];
      const [position, company] = splitName(clean(e.text.replace(/\(?Duration\s*:[^)]*\)?/i, "")));
      jobs.push({ position, company, duration, points: [] });
    });
    const experience = jobs.length ? jobs.map(j => ({
      company: j.company || ND, position: j.position, employmentType: /intern/i.test(j.position) ? "Internship" : ND, startDate: ND, endDate: ND,
      responsibilities: [j.duration && `Duration: ${j.duration}.`, ...j.points].filter(Boolean).join(" ") || ND, rawText: [j.position, j.company, ...j.points].join("\n")
    })) : blocks(sec.experience).map(b => ({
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
    if (piped(sec.projects)) projects.splice(0, projects.length, ...pipeRecords(sec.projects).map(r => ({
      projectName: r.name, projectType: (r.head.match(/personal|academic|team/i) || [ND])[0], technologiesUsed: r.rest.find(x => x.includes(",")) || techIn(r.head), projectURL: r.url || ND,
      projectDescription: r.body || ND, role: r.role || ND, outcome: r.outcome || ND, date: r.date || ND, rawText: r.head + "\n" + r.body })));
    // A publication has no "|" details, so it is not an open-source contribution.
    const papers = piped(sec.openSource) ? sec.openSource.slice(0, sec.openSource.findIndex(x => x.text.includes("|"))) : [];
    if (piped(sec.openSource)) openSource.splice(0, openSource.length, ...pipeRecords(sec.openSource.slice(papers.length)).map(r => ({
      repositoryName: r.name, organization: ND, projectURL: r.url || ND, contributionType: (r.head.match(/bug|feature|documentation|testing|triage/i) || [ND])[0],
      technologiesUsed: r.rest.find(x => /git|markdown|python|java/i.test(x)) || ND, description: r.body || r.head, outcome: r.outcome || ND, rawText: r.head + "\n" + r.body })));
    if (piped(sec.experience)) experience.splice(0, experience.length, ...pipeRecords(sec.experience).map(r => ({
      position: r.name, company: r.rest[0] || ND, employmentType: (r.head.match(/full-time|part-time|internship/i) || [ND])[0], ...dates(r.date), responsibilities: r.body || ND, rawText: r.head + "\n" + r.body })));
    if (piped(sec.responsibility)) responsibilities.splice(0, responsibilities.length, ...pipeRecords(sec.responsibility).map(r => ({
      designation: r.name, organization: r.rest[0] || ND, ...dates(r.date), contributions: r.body || ND, rawText: r.head + "\n" + r.body })));
    // Certification lists may contain an "Honours" or "Recognition" sub-heading (routed to achievements above).
    if (piped(sec.certifications)) certifications.splice(0, certifications.length, ...pipeRecords(sec.certifications.filter(s => !/^courses$|^certifications$/i.test(s.text))).map(r => ({
      certificationName: r.name, issuingOrganization: r.extra || r.rest[0] || ND, date: r.date || ND, certificateURL: r.url || ND, description: r.body || ND })));
    const achievements = entries(sec.achievements.filter(s => !/^achievements( (&|and) awards)?$/i.test(s.text))).map(e => ({ achievementName: e.text, awardingBody: ND, date: ND, description: ND }));
    const extra = sec.additional.map(s => s.text).join(" ");
    const labelValue = re => {
      const all = [...extra.matchAll(/(Languages(?: known)?|Areas of interest|Interests|Other|References)\s*:\s*(.*?)(?=\s*(?:Languages(?: known)?|Areas of interest|Interests|Other|References)\s*:|$)/gi)];
      return all.filter(m => re.test(m[1])).map(m => m[2]).join("; ") || ND;
    };

    return {
      ...personalDetails, personalDetails, summary: sec.summary.map(s => s.text).join(" "),
      education: education(sec.education), skills: skills(sec.skills), projects, openSource, experience, responsibilities, certifications, achievements,
      additionalInformation: { languagesKnown: labelValue(/languages/i), areasOfInterest: labelValue(/interest/i), otherInformation: [extra, ...papers.map(x => x.text)].join(" ").trim() || ND },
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
  const field = ([label, value]) => `<div class="detail-field"><label>${esc(label)}</label><p>${esc(show(value))}</p></div>`;
  const grid = list => `<div class="field-grid">${list.map(field).join("")}</div>`;
  // fields: [label, key]; an empty list still shows every field as "Not detected".
  const records = (list, name, fields) => (list.length ? list : [{}]).map((r, i) =>
    `<div class="extracted-record"><h4>${name} ${i + 1}</h4>${grid(fields.map(([l, k]) => [l, r[k]]))}</div>`).join("");
  const section = (title, body) => `<section class="details-card section-card"><div class="card-heading"><h2>${title}</h2></div>${body}</section>`;

  // Edit Resume reads localStorage "careerfit_edit_resume_data" with these field keys.
  function toEditData(d) {
    const v = x => (Array.isArray(x) ? x.join(", ") : x && x !== ND ? x : "");
    const web = x => (v(x) && !/^https?:/i.test(x) ? "https://" + x : v(x));
    const row = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(x)]));
    const span = e => [v(e.startDate), v(e.endDate)].filter(Boolean).join(" - ");
    const p = d.personalDetails, s = d.skills, a = d.additionalInformation;
    return {
      personal: { full_name: p.fullName, email_address: p.email, phone_number: p.phone, location: p.location, portfolio: p.portfolio, blog: p.blog, linkedin_profile_optional: web(p.linkedin), github_profile_optional: web(p.github), portfolio_website_optional: web(p.portfolio), personal_blog_optional: web(p.blog) },
      summary: { professional_summary: d.summary },
      education: d.education.map(e => row({ degree_qualification: e.courseDegree, institution: e.institutionName, university_board: e.boardUniversity, specialization: e.specialization, start_year: e.startYear, completion_year: e.endYear, cgpa_percentage: e.cgpaPercentage })),
      skills: row({ programming_languages: s.programmingLanguages, web_technologies: s.webTechnologies, databases: s.databases, frameworks_libraries: s.frameworksLibraries, tools_platforms: s.toolsPlatforms, soft_skills: s.softSkills, other_skills_strengths: s.otherSkills }),
      projects: [...d.projects, ...d.openSource].map(e => row({ project_name: e.projectName || e.repositoryName, technologies_used: e.technologiesUsed, project_url: e.projectURL, your_role: e.role, project_description: e.projectDescription || e.description })),
      experience: d.experience.map(e => row({ job_title_role: e.position, company_organization: e.company, employment_period: span(e), responsibilities: e.responsibilities })),
      responsibility: d.responsibilities.map(e => row({ position_role: e.designation, organization: e.organization, duration: span(e), description: e.contributions })),
      certifications: d.certifications.map(e => row({ certification_name: e.certificationName, issuing_organization: e.issuingOrganization, date_year: e.date, credential_url: e.certificateURL })),
      achievements: d.achievements.map(e => row({ achievement_award: e.achievementName, issuing_organization: e.awardingBody, year: e.date, description: e.description })),
      additional: row({ languages_known: a.languagesKnown, areas_of_interest: a.areasOfInterest, other_information: a.otherInformation })
    };
  }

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
      section("2. CAREER OBJECTIVE / PROFESSIONAL SUMMARY", grid([["Career Objective / Professional Summary", d.summary]])),
      section("3. EDUCATION", records(d.education, "Education", [["Education Level", "educationLevel"], ["Institution Name", "institutionName"], ["Board / University", "boardUniversity"], ["Course / Degree", "courseDegree"], ["Specialization", "specialization"], ["Start Year", "startYear"], ["End / Completion Year", "endYear"], ["CGPA / Percentage", "cgpaPercentage"]])),
      section("4. SKILLS", grid([["Programming Languages", s.programmingLanguages], ["Web Technologies", s.webTechnologies], ["Databases", s.databases], ["Frameworks & Libraries", s.frameworksLibraries], ["Tools & Platforms", s.toolsPlatforms], ["Soft Skills", s.softSkills], ["Other Skills / Strengths", s.otherSkills]])),
      section("5. PROJECTS", "<h4><strong>Projects</strong></h4>" + records(d.projects, "Project", [["Project Name", "projectName"], ["Project Type", "projectType"], ["Technologies Used", "technologiesUsed"], ["Project URL (Optional)", "projectURL"], ["Project Description", "projectDescription"], ["Role / Individual Contribution", "role"], ["Outcome / Results (Optional)", "outcome"]]) +
        "<h4><strong>Open-Source Projects &amp; Contributions</strong></h4>" + records(d.openSource, "Contribution", [["Repository / Project Name", "repositoryName"], ["Organization", "organization"], ["Project URL", "projectURL"], ["Contribution Type", "contributionType"], ["Technologies Used", "technologiesUsed"], ["Description", "description"], ["Outcome / Impact", "outcome"]])),
      section("6. PROFESSIONAL / INTERNSHIP EXPERIENCE", records(d.experience, "Experience", [["Company / Organization", "company"], ["Position / Job Title", "position"], ["Employment Type", "employmentType"], ["Start Date", "startDate"], ["End Date", "endDate"], ["Responsibilities & Achievements", "responsibilities"]]) + "<p class=\"extraction-helper\">STAR method: describe the Situation, Task, Action and measurable Result.</p>"),
      section("7. POSITIONS OF RESPONSIBILITY", records(d.responsibilities, "Position", [["Designation / Position", "designation"], ["Club / Organization", "organization"], ["Start Date", "startDate"], ["End Date", "endDate"], ["Responsibilities & Contributions", "contributions"]]) + "<p class=\"extraction-helper\">STAR method: show your leadership, teamwork and organisational contributions and their results.</p>"),
      section("8. CERTIFICATIONS & ACHIEVEMENTS", "<h4><strong>Certifications</strong></h4>" + records(d.certifications, "Certification", [["Certification Name", "certificationName"], ["Issuing Organization", "issuingOrganization"], ["Date / Year", "date"], ["Certificate URL (Optional)", "certificateURL"]]) +
        "<h4><strong>Achievements &amp; Awards</strong></h4>" + records(d.achievements, "Achievement", [["Achievement / Award Name", "achievementName"], ["Awarding Body", "awardingBody"], ["Date", "date"], ["Description", "description"]])),
      section("9. ADDITIONAL INFORMATION", grid([["Languages Known", a.languagesKnown], ["Areas of Interest", a.areasOfInterest], ["Other Relevant Information (Optional)", a.otherInformation]]))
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
      localStorage.setItem("careerfit_edit_resume_data", JSON.stringify(toEditData(data)));
      render(data);
      const p = data.personalDetails;
      Object.entries({ extractedName: p.fullName, fullName: p.fullName, email: p.email, phone: p.phone, location: p.location, portfolio: p.portfolio, blog: p.blog, linkedin: p.linkedin, github: p.github, summary: data.summary,
        skillsList: Object.values(data.skills).flat(), educationEntry: data.education.map(e => e.rawText).join("\n"),
        projectEntry: data.projects.map(e => e.rawText).join("\n\n"), experienceEntry: data.experience.map(e => e.rawText).join("\n\n"),
        detailsCount: String(Object.values(p).filter(v => v && v !== ND).length) + " fields",
        profileStatus: "Extraction completed", extractionMessage: "Resume information has been organized into nine sections." })
        .forEach(([id, v]) => text(id, v));
      const state = document.querySelector(".extraction-meta strong");
      if (state) state.textContent = "Completed";
      const avatar = document.querySelector(".avatar-placeholder");
      if (avatar) avatar.textContent = p.fullName.split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase();
      setContinue(true);
    } catch (error) {
      console.error("CareerFit extraction:", error);
      text("profileStatus", "Extraction failed");
      text("extractionMessage", error.message);
    }
  });
})();
