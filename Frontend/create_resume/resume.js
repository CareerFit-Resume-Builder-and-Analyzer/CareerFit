document.addEventListener("DOMContentLoaded", function () {

    // 1. ELEMENTS
    const templateSection = document.getElementById("templateSection");
    const colorSection = document.getElementById("colorSection");
    const previewSection = document.getElementById("previewSection");
    const finalSection = document.getElementById("finalSection");

    const resumeFrame = document.getElementById("resumeFrame");
    const finalFrame = document.getElementById("finalFrame");

    const processingModal = document.getElementById("processingModal");
    const colorPreviewHeading = document.getElementById("colorPreviewHeading");

    const templateButtons = document.querySelectorAll("[data-template]");
    const colorButtons = document.querySelectorAll("[data-color]");

    const previewColorButton = document.getElementById("previewColorButton");
    const confirmColorButton = document.getElementById("confirmColorButton");
    const previewResumeButton = document.getElementById("previewResumeButton");
    const confirmButton = document.getElementById("confirmButton");
    const downloadButton = document.getElementById("downloadButton");

    // 2. RESUME DATA
    let resumeData = {};

    try {
        resumeData = JSON.parse(
            sessionStorage.getItem("careerFitResumeData") || "{}"
        );
    } catch (error) {
        console.error("Resume data error:", error);
    }

    let selectedTemplate = null;

    let selectedColor =
        sessionStorage.getItem("careerFitSelectedColor") || "#244A73";

    const colorTemplates = [1, 2, 3];

    // Normalize the exact field names saved by create_resume.js.
    // The form keeps its existing names; this layer gives every template
    // one consistent set of values to render.
    function normalizeEntries(items, mapper) {
        return (Array.isArray(items) ? items : [])
            .map(item => mapper(item || {}))
            .filter(item => Object.values(item).some(v => String(v ?? "").trim() !== ""));
    }

    function joinPeriod(start, end) {
        return [start, end].filter(Boolean).join(" – ");
    }

    // Convert values from HTML month inputs (YYYY-MM) into readable resume dates.
    function formatMonthYear(value) {
        if (value === undefined || value === null) return "";
        const raw = String(value).trim();
        if (!raw) return "";
        const match = raw.match(/^(\d{4})-(\d{1,2})$/);
        if (!match) return raw;
        const year = Number(match[1]);
        const month = Number(match[2]);
        if (month < 1 || month > 12) return raw;
        return new Date(year, month - 1, 1).toLocaleString("en", { month: "long", year: "numeric" });
    }

    function formatDateRange(value) {
        if (value === undefined || value === null) return "";
        return String(value).split(/\s+[–—-]\s+/).map(part => formatMonthYear(part)).join(" – ");
    }

    function firstFilled(item, keys) {
        for (const key of keys) {
            const candidate = item && item[key];
            if (candidate !== undefined && candidate !== null && String(candidate).trim() !== "") return candidate;
        }
        return "";
    }

    function educationDuration(item) {
        const direct = firstFilled(item, ["duration", "period", "educationPeriod"]);
        if (direct) return formatDateRange(direct);
        const start = firstFilled(item, ["educationStartDate", "startDate", "educationStart", "startMonth", "startYear"]);
        const end = firstFilled(item, ["educationEndDate", "endDate", "educationEnd", "endMonth", "endYear"]);
        return formatDateRange(joinPeriod(start, end));
    }

    function educationCategory(item) {
        const level = normalizedText(item && (item.educationLevel || item.level || item.qualificationLevel || item.educationType));
        const degree = normalizedText(item && (item.degree || item.qualification || item.course || item.title));
        const source = (level + " " + degree).toLowerCase().replace(/[._-]/g, " ").replace(/\s+/g, " ").trim();
        if (/postgraduate|post graduate|\bpg\b|master|m ?tech|mtech|m ?sc|mba|mca|ph ?d/.test(source)) return "Postgraduate";
        if (/undergraduate|under graduate|\bug\b|bachelor|b ?tech|btech|b ?sc|bca|bba|degree/.test(source)) return "Undergraduate";
        if (/higher secondary|senior secondary|12th|class 12|plus two|plus 2/.test(source)) return "Higher Secondary";
        if (/secondary|10th|class 10|sslc/.test(source)) return "Secondary";
        return level || degree;
    }

    function educationDegree(item) {
        const category = educationCategory(item);
        if (category !== "Undergraduate" && category !== "Postgraduate") return "";
        return normalizedText(item && (item.degree || item.qualification || item.course || item.title));
    }

    resumeData.education = normalizeEntries(resumeData.education, item => ({
        ...item,
        degree: educationDegree(item),
        educationLevel: educationCategory(item),
        institution: item.institution || "",
        university: item.board || item.university || "",
        specialization: item.specialization || "",
        period: educationDuration(item),
        score: item.grade || item.cgpa || item.percentage || item.score || ""
    }));

    resumeData.projects = normalizeEntries(resumeData.projects, item => ({
        ...item,
        title: item.projectName || item.title || item.name || "",
        type: item.projectType || item.type || "",
        technologies: item.projectTechnologies || item.technologies || item.technologiesUsed || "",
        url: item.projectURL || item.projectUrl || item.url || "",
        description: item.projectDescription || item.description || "",
        role: item.projectRole || item.role || item.yourRole || "",
        outcome: item.projectOutcome || item.outcome || item.result || ""
    }));

    resumeData.openSource = normalizeEntries(
        resumeData.openSource || resumeData.openSourceContributions || resumeData.openSourceProjects,
        item => ({
            ...item,
            title: item.openSourceName || item.title || item.name || item.repository || "",
            organization: item.openSourceOrganization || item.organization || "",
            url: item.openSourceURL || item.repositoryUrl || item.url || "",
            contributionType: item.contributionType || "",
            technologies: item.openSourceTechnologies || item.technologies || item.technologiesUsed || "",
            description: item.openSourceDescription || item.description || item.contribution || "",
            outcome: item.openSourceOutcome || item.outcome || item.impact || ""
        })
    );

    resumeData.experience = normalizeEntries(resumeData.experience, item => ({
        ...item,
        title: item.jobTitle || item.title || item.role || "",
        company: item.company || item.organization || "",
        employmentType: item.employmentType || item.type || "",
        period: formatDateRange(item.period || joinPeriod(item.experienceStart, item.experienceEnd)),
        description: item.experienceDescription || item.description || item.responsibilities || ""
    }));

    resumeData.responsibilities = normalizeEntries(
        resumeData.responsibilities || resumeData.responsibility,
        item => ({
            ...item,
            title: item.designation || item.position || item.title || item.role || "",
            organization: item.clubOrganization || item.organization || item.company || "",
            period: formatDateRange(item.period || joinPeriod(item.responsibilityStart, item.responsibilityEnd)),
            description: item.responsibilityDescription || item.description || item.responsibilities || ""
        })
    );

    resumeData.certifications = normalizeEntries(resumeData.certifications, item => ({
        ...item,
        title: item.certificationName || item.title || item.name || "",
        organization: item.certificationOrganization || item.issuingOrganization || item.organization || "",
        date: item.certificationDate || item.date || item.year || "",
        url: item.certificationURL || item.credentialUrl || item.url || ""
    }));

    resumeData.achievements = normalizeEntries(resumeData.achievements, item => ({
        ...item,
        title: item.achievementName || item.achievement || item.award || item.title || item.name || "",
        organization: item.awardingBody || item.organization || "",
        date: item.achievementDate || item.date || item.year || "",
        description: item.achievementDescription || item.description || ""
    }));

    // 3. NAVIGATION
    function showSection(section) {
        [
            templateSection,
            colorSection,
            previewSection,
            finalSection
        ].forEach(item => {
            if (item) item.classList.add("hidden");
        });

        if (section) section.classList.remove("hidden");
    }

    function showProcessing() {
        if (processingModal) {
            processingModal.classList.remove("hidden");
        }
    }

    function hideProcessing() {
        if (processingModal) {
            processingModal.classList.add("hidden");
        }
    }

    function waitForLoading() {
        return new Promise(resolve => setTimeout(resolve, 500));
    }

    function getTemplatePath() {
        return "./templates/template " + selectedTemplate + ".html";
    }

    // 4. DATA HELPERS
    function value(obj, keys) {
        if (!obj) return "";

        for (const key of keys) {
            const result = obj[key];

            if (
                result !== undefined &&
                result !== null &&
                String(result).trim() !== ""
            ) {
                return result;
            }
        }

        return "";
    }

    function text(element, content) {
        if (!element) return;

        element.textContent =
            content === undefined || content === null ? "" : content;
    }

    function setById(doc, id, content) {
        text(doc.getElementById(id), content);
    }

    function clean(value) {
        if (Array.isArray(value)) return value.join(", ");
        return value || "";
    }

    function formatPeriod(item) {
        return formatDateRange(value(item, [
            "period", "duration", "employmentPeriod", "date", "year"
        ]));
    }

    function getEntries(key, aliases = []) {
        const entries = value(resumeData, [key, ...aliases]);

        if (!Array.isArray(entries)) return [];

        return entries.filter(item =>
            item && typeof item === "object"
        );
    }

    // 5. REMOVE TEMPLATE SAMPLE ENTRIES AND HELPER TEXT
    function removeGuides(doc) {
        doc.querySelectorAll(
            ".helper-note, .guide, .writing-guide, .placeholder-text"
        ).forEach(element => element.remove());
    }

    function clearAndClone(container, selector, entries, createContent) {
        if (!container) return;

        const original = container.querySelector(selector);

        if (!original) return;

        const parent = original.parentElement;

        if (!parent) return;

        parent.querySelectorAll(selector).forEach(item => item.remove());

        if (!entries.length) return;

        entries.forEach(entry => {
            const clone = original.cloneNode(true);
            createContent(clone, entry);
            parent.appendChild(clone);
        });
    }

    function fillParagraphs(element, values) {
        if (!element) return;

        const paragraphs = element.querySelectorAll("p");

        values.forEach((item, index) => {
            if (paragraphs[index]) {
                text(paragraphs[index], item);
            }
        });
    }

    function setHeading(element, content) {
        if (element) text(element, content);
    }

    function fillList(element, items) {
        if (!element) return;

        element.innerHTML = "";

        items.forEach(item => {
            if (!item) return;

            const li = element.ownerDocument.createElement("li");
            li.textContent = item;
            element.appendChild(li);
        });
    }

    // IMPORTANT FIX:
    // This function was missing in your previous code.
    function removeSectionIfEmpty(doc, sectionId, headingWords = []) {

        let section = doc.querySelector(sectionId);

        // If the section has no ID in a template, find it by its heading.
        if (!section && headingWords.length) {

            const headings = doc.querySelectorAll("h1, h2, h3, h4");

            for (const heading of headings) {

                const headingText =
                    heading.textContent.trim().toLowerCase();

                if (headingWords.some(word =>
                    headingText.includes(word.toLowerCase())
                )) {

                    section = heading.closest(
                        ".section, .resume-section, .subsection, section, article"
                    ) || heading.parentElement;

                    break;
                }
            }
        }

        if (section) {
            section.remove();
        }
    }

    // 6. PERSONAL DETAILS
    function populatePersonal(doc) {

        const name = value(resumeData, ["fullName", "name"]);
        const email = value(resumeData, ["email"]);
        const phone = value(resumeData, ["phone"]);
        const location = value(resumeData, ["location", "address"]);
        const linkedin = value(resumeData, ["linkedin", "linkedinProfile"]);
        const github = value(resumeData, ["github", "githubProfile"]);
        const portfolio = value(resumeData, ["portfolio", "portfolioWebsite"]);
        const blog = value(resumeData, ["blog", "personalBlog"]);

        setById(doc, "resumeName", name);
        setById(doc, "resumeEmail", email);
        setById(doc, "resumePhone", phone);
        setById(doc, "resumeAddress", location);
        setById(doc, "resumeLocation", location);
        setById(doc, "resumeLinkedin", linkedin);
        setById(doc, "resumeGithub", github);
        setById(doc, "resumePortfolio", portfolio);
        setById(doc, "resumeBlog", blog);

        doc.querySelectorAll(
            ".full-name, .identity h1"
        ).forEach(element => text(element, name));

        const photo = doc.querySelector(
            "#resumePhoto, .profile-photo, .photo img, .photo-placeholder img"
        );

        if (photo && resumeData.profilePhoto) {
            photo.src = resumeData.profilePhoto;
        }

        const personal = doc.querySelector("#personal-details");

        if (personal) {

            const lines = personal.querySelectorAll("p");

            const details = [
                phone, email, location,
                linkedin, github, portfolio, blog
            ];

            lines.forEach((line, index) => {
                text(line, details[index]);

                if (!details[index]) {
                    line.remove();
                }
            });
        }

        doc.querySelectorAll(
            ".contact-line span, .contact-list span, .contacts span, .contact-item span"
        ).forEach(element => {

            const old = element.textContent.toLowerCase();

            if (old.includes("email")) text(element, email);
            else if (old.includes("phone")) text(element, phone);
            else if (old.includes("location")) text(element, location);
            else if (old.includes("linkedin")) text(element, linkedin);
            else if (old.includes("github")) text(element, github);
            else if (old.includes("portfolio")) text(element, portfolio);
        });
    }

    // 7. SUMMARY AND OBJECTIVE
    function populateSummary(doc) {

        const summary = value(resumeData, [
            "summary", "professionalSummary"
        ]);

        const objective = value(resumeData, [
            "careerObjective", "objective"
        ]);

        const career = doc.querySelector("#career-objective");

        if (career) {
            const paragraph = career.querySelector("p");
            text(paragraph, objective || summary);
        }

        doc.querySelectorAll(
            ".objective-section p, .objective p"
        ).forEach(p => {
            text(p, objective || summary);
        });

        const summarySection = doc.querySelector(
            ".summary, #professional-summary, .summary-card"
        );

        if (summarySection) {
            const paragraph = summarySection.querySelector("p");
            text(paragraph, summary);
        }
    }

    // 8. EDUCATION
    function populateEducation(doc) {

        const entries = getEntries("education");

        const section = doc.querySelector("#education");

        if (!section) return;

        const template = section.querySelector(
            ".entry, .side-item, .side-entry, .detail-list > li"
        );

        if (!template) return;

        const parent = template.parentElement;
        template.remove();

        entries.forEach(item => {

            const clone = template.cloneNode(true);

            const category = educationCategory(item);
            const degree = educationDegree(item);

            const institution = value(item, [
                "institution", "college", "school"
            ]);

            const university = value(item, ["university", "board"]);
            const specialization = value(item, ["specialization"]);

            const period = formatPeriod(item) ||
                [
                    value(item, ["startYear"]),
                    value(item, ["completionYear", "endYear"])
                ].filter(Boolean).join(" - ");

            const score = value(item, [
                "cgpa", "percentage", "score", "result"
            ]);

            setHeading(clone.querySelector("h3, strong"), category);

            const paragraphs = clone.querySelectorAll("p");

            if (paragraphs[0]) text(paragraphs[0], institution);
            if (paragraphs[1]) text(paragraphs[1], university);
            if (paragraphs[2]) text(paragraphs[2], specialization);
            if (degree) {
                const degreeLine = doc.createElement("p");
                const label = doc.createElement("strong");
                label.textContent = "Degree: ";
                degreeLine.append(label, doc.createTextNode(degree));
                const anchor = clone.querySelector("p");
                if (anchor) anchor.insertAdjacentElement("beforebegin", degreeLine);
                else clone.appendChild(degreeLine);
            }

            text(
                clone.querySelector(".date, .period, .muted"),
                period
            );

            text(
                clone.querySelector(".result, .score"),
                score
            );

            parent.appendChild(clone);
        });
    }

    // 9. SKILLS
    function populateSkills(doc) {

        const section = doc.querySelector("#skills") ||
            Array.from(doc.querySelectorAll(".section")).find(section =>
                /skills/i.test(
                    section.querySelector("h2, h3")?.textContent || ""
                )
            );

        if (!section) return;

        const categories = resumeData.skillsByCategory || {};

        const names = {
            programming: "Programming Languages",
            web: "Web Technologies",
            databases: "Databases",
            frameworks: "Frameworks & Libraries",
            tools: "Tools & Platforms",
            soft: "Soft Skills"
        };

        const values = Object.keys(names).map(key => ({
            name: names[key],
            skills: clean(categories[key])
        })).filter(item => item.skills);

        if (!values.length && Array.isArray(resumeData.skills)) {
            values.push({
                name: "Skills",
                skills: resumeData.skills.join(", ")
            });
        }

        const list = section.querySelector(
            ".skills-list, .bullet-list"
        );

        if (list) {

            const oldItems = Array.from(list.children);
            list.innerHTML = "";

            values.forEach((item, index) => {

                const li = oldItems[index]?.cloneNode(true) ||
                    doc.createElement("li");

                const strong = li.querySelector("strong");

                if (strong) {

                    text(strong, item.name);

                    const remaining = Array.from(li.childNodes)
                        .filter(node => node !== strong);

                    remaining.forEach(node => node.remove());

                    li.appendChild(
                        doc.createTextNode(" " + item.skills)
                    );

                } else {
                    text(li, item.name + ": " + item.skills);
                }

                list.appendChild(li);
            });

            return;
        }

        const lines = Array.from(
            section.querySelectorAll(".skill-line, .skill")
        );

        lines.forEach((line, index) => {

            if (!values[index]) {
                line.remove();
                return;
            }

            const strong = line.querySelector("strong, h3");
            const paragraph = line.querySelector("p");

            text(strong, values[index].name);
            text(paragraph, values[index].skills);
        });
    }

    // 10. PROJECTS
    function populateProjects(doc) {

        const section = doc.querySelector("#projects");

        if (!section) return;

        const entries = getEntries("projects");

        const original = section.querySelector(
            ".entry, .side-entry, .detail-list > li"
        );

        if (!original) return;

        const parent = original.parentElement;
        original.remove();

        entries.forEach(item => {

            const clone = original.cloneNode(true);

            text(
                clone.querySelector("h3, h4, strong"),
                value(item, ["projectName", "title", "name"])
            );

            const paragraphs = clone.querySelectorAll("p");

            const details = [
                value(item, ["technologies", "technologiesUsed"]),
                value(item, ["projectUrl", "url"]),
                value(item, ["description", "projectDescription"]),
                value(item, ["role", "yourRole"]),
                value(item, ["outcome", "result"])
            ];

            paragraphs.forEach((p, index) => {
                if (details[index] !== undefined) {
                    text(p, details[index]);
                }
            });

            text(
                clone.querySelector(".project-type, .label"),
                value(item, ["type", "projectType"])
            );

            parent.appendChild(clone);
        });
    }

    // 11. EXPERIENCE AND RESPONSIBILITIES
    function populateEntries(doc, sectionId, data, type) {

        const section = doc.querySelector(sectionId);

        if (!section) return;

        const original = section.querySelector(
            ".entry, .side-entry, .side-item, .main-entry, .detail-list > li"
        );

        if (!original) return;

        const parent = original.parentElement;
        original.remove();

        data.forEach(item => {

            const clone = original.cloneNode(true);

            const heading = clone.querySelector("h3, h4, strong");

            text(
                heading,
                type === "experience"
                    ? value(item, ["jobTitle", "title", "role"])
                    : value(item, ["position", "title", "role"])
            );

            text(
                clone.querySelector(".institution, .entry-emphasis"),
                value(item, ["company", "organization"])
            );

            text(
                clone.querySelector(".date, .period, .muted"),
                formatPeriod(item)
            );

            const list = clone.querySelector("ul");

            const description = value(item, [
                "responsibilities", "description"
            ]);

            if (list) {

                const lines = Array.isArray(description)
                    ? description
                    : String(description || "")
                        .split(/\n/)
                        .filter(Boolean);

                fillList(list, lines);

            } else {
                text(clone.querySelector("p"), description);
            }

            parent.appendChild(clone);
        });
    }

    // 12. CERTIFICATIONS AND ACHIEVEMENTS
    function populateSimpleEntries(doc, sectionId, entries, titleKeys) {

        const section = doc.querySelector(sectionId);

        if (!entries.length) {

            const words = sectionId === "#certifications"
                ? ["certifications", "trainings"]
                : ["achievements", "awards"];

            removeSectionIfEmpty(doc, sectionId, words);
            return;
        }

        if (!section) return;

        const original = section.querySelector(
            ".entry, .compact-entry, .side-item, .side-entry, li"
        );

        if (!original) return;

        const parent = original.parentElement;
        original.remove();

        entries.forEach(item => {

            const clone = original.cloneNode(true);

            const title = value(item, titleKeys);

            const details = [
                ["Organization", value(item, [
                    "issuingOrganization", "organization", "awardingBody"
                ])],
                ["Date", value(item, ["date", "year", "period"])],
                ["Description", value(item, ["description"])],
                ["Credential", value(item, ["credentialUrl", "url"])]
            ];

            clone.innerHTML = "";

            const heading = doc.createElement("h3");
            heading.textContent = title;
            clone.appendChild(heading);

            details.forEach(([label, content]) => {

                if (!content) return;

                const paragraph = doc.createElement("p");
                const strong = doc.createElement("strong");

                strong.textContent = label + ": ";

                paragraph.appendChild(strong);
                paragraph.appendChild(
                    doc.createTextNode(content)
                );

                clone.appendChild(paragraph);
            });

            parent.appendChild(clone);
        });
    }

    // 13. OPEN-SOURCE CONTRIBUTIONS
    function populateOpenSource(doc) {

        const entries = getEntries("openSource", [
            "openSourceContributions",
            "openSourceProjects"
        ]);

        const section = doc.querySelector(
            "#open-source-contributions"
        );

        if (!entries.length) {

            removeSectionIfEmpty(
                doc,
                "#open-source-contributions",
                ["open-source projects", "open-source contributions"]
            );

            return;
        }

        if (!section) return;

        const original = section.querySelector(
            ".entry, .main-entry"
        );

        if (!original) return;

        const parent = original.parentElement;
        original.remove();

        entries.forEach(item => {

            const clone = original.cloneNode(true);

            const title = value(item, [
                "title", "name", "repository", "projectName"
            ]);

            const details = [
                ["Organization", value(item, ["organization"])],
                ["Repository", value(item, ["repositoryUrl", "url"])],
                ["Contribution Type", value(item, ["contributionType"])],
                ["Technologies Used", clean(value(item, [
                    "technologies", "technologiesUsed"
                ]))],
                ["Contribution", value(item, [
                    "description", "contribution"
                ])],
                ["Outcome / Impact", value(item, [
                    "outcome", "impact"
                ])]
            ];

            clone.innerHTML = "";

            const heading = doc.createElement("h3");
            heading.textContent = title;
            clone.appendChild(heading);

            details.forEach(([label, content]) => {

                if (!content) return;

                const paragraph = doc.createElement("p");
                const strong = doc.createElement("strong");

                strong.textContent = label + ": ";

                paragraph.appendChild(strong);
                paragraph.appendChild(
                    doc.createTextNode(content)
                );

                clone.appendChild(paragraph);
            });

            parent.appendChild(clone);
        });
    }

    // 14. ADDITIONAL INFORMATION
    function populateAdditional(doc) {

        const data = resumeData;

        let section = doc.getElementById(
            "additional-information"
        );

        if (!section) {

            const headings = doc.querySelectorAll("h2, h3, h4");

            for (const heading of headings) {

                if (
                    heading.textContent.trim()
                        .toLowerCase()
                        .includes("additional information")
                ) {
                    section = heading.parentElement;
                    break;
                }
            }
        }

        if (!section) return;

        const heading = section.querySelector("h2, h3, h4");

        section.innerHTML = "";

        if (heading) {
            section.appendChild(heading);
        }

        const additionalItems = [
            ["Languages Known", data.languages],
            ["Areas of Interest", data.interests],
            ["Other Relevant Information", data.otherInformation]
        ];

        let hasInformation = false;

        additionalItems.forEach(([label, content]) => {

            if (content && String(content).trim()) {

                hasInformation = true;

                const paragraph = doc.createElement("p");
                const strong = doc.createElement("strong");
                const span = doc.createElement("span");

                strong.textContent = label + ": ";
                span.textContent = String(content).trim();

                paragraph.appendChild(strong);
                paragraph.appendChild(span);

                section.appendChild(paragraph);
            }
        });

        section.style.display = hasInformation ? "" : "none";
    }

    // 15. REMOVE EMPTY FIELDS
    function removeEmptyFields(doc) {

        doc.querySelectorAll("p").forEach(paragraph => {

            if (
                !paragraph.textContent.trim() &&
                !paragraph.querySelector("img")
            ) {
                paragraph.remove();
            }
        });

        doc.querySelectorAll("li").forEach(item => {

            if (!item.textContent.trim()) {
                item.remove();
            }
        });

        doc.querySelectorAll(
            ".section, .resume-section, .subsection"
        ).forEach(section => {

            const content = Array.from(section.children).filter(child => {

                return !/^H[1-6]$/.test(child.tagName) &&
                    child.textContent.trim() !== "";
            });

            if (content.length === 0) {
                section.style.display = "none";
            }
        });
    }

    // 16. APPLY COLOUR
    function applyHeadingColour(doc) {

        if (!colorTemplates.includes(Number(selectedTemplate))) {
            return;
        }

        let style = doc.getElementById(
            "careerFitHeadingColor"
        );

        if (!style) {
            style = doc.createElement("style");
            style.id = "careerFitHeadingColor";
            doc.head.appendChild(style);
        }

        style.textContent = `
            h1, h2, h3,
            .section-title,
            .heading,
            .resume-heading {
                color: ${selectedColor} !important;
            }
        `;
    }
// ==========================================
// TEMPLATE 1 - SPECIFIC DATA HANDLING
// ==========================================

// 1. PERSONAL DETAILS
function populateTemplate1Personal(doc) {

    const name = value(resumeData, ["fullName", "name"]);

    doc.querySelectorAll(".identity h1, .full-name")
        .forEach(el => text(el, name));

    // Remove sample job title when user has not entered one.
    const role = doc.querySelector(".role");

    const userRole = value(resumeData, [
        "jobTitle", "professionalTitle", "designation", "headline"
    ]);

    if (role) {
        if (userRole) text(role, userRole);
        else role.remove();
    }

    // Contact details in Template 1 HTML order.
    const contacts = [
        value(resumeData, ["email"]),
        value(resumeData, ["phone"]),
        value(resumeData, ["location", "address"]),
        value(resumeData, ["linkedin", "linkedinProfile"]),
        value(resumeData, ["github", "githubProfile"]),
        value(resumeData, ["portfolio", "portfolioWebsite"]),
        value(resumeData, ["blog", "personalBlog"])
    ];

    const list = doc.querySelector(".contact-list");

    if (list) {
        const items = Array.from(list.querySelectorAll(":scope > li"));

        items.forEach((item, index) => {
            const content = contacts[index];

            if (!content || !String(content).trim()) {
                item.remove();
            } else {
                const span = item.querySelector("span");
                if (span) text(span, content);
            }
        });
    }

    // Profile photograph
    const photo = doc.querySelector(".profile-photo");
    const frame = doc.querySelector(".photo-frame");
    const fallback = doc.querySelector(".photo-fallback");

    const savedPhoto = value(resumeData, [
        "profilePhoto", "photo", "profileImage"
    ]);

    if (photo && savedPhoto) {
        photo.src = savedPhoto;
        photo.hidden = false;

        if (fallback) fallback.hidden = true;
        if (frame) frame.hidden = false;

    } else {
        if (photo) photo.hidden = true;
        if (fallback) fallback.hidden = true;
        if (frame) frame.hidden = true;
    }

    // Keep ID-based contact fields supported if present.
    setById(doc, "resumeName", name);
    setById(doc, "resumeEmail", contacts[0]);
    setById(doc, "resumePhone", contacts[1]);
    setById(doc, "resumeAddress", contacts[2]);
    setById(doc, "resumeLocation", contacts[2]);
    setById(doc, "resumeLinkedin", contacts[3]);
    setById(doc, "resumeGithub", contacts[4]);
    setById(doc, "resumePortfolio", contacts[5]);
    setById(doc, "resumeBlog", contacts[6]);
}


// 2. EDUCATION
function populateTemplate1Education(doc) {

    const section = doc.querySelector("#education");
    if (!section) return;

    const entries = getEntries("education");
    const list = section.querySelector(".detail-list");
    if (!list) return;

    const original = list.querySelector(":scope > li");
    if (!original) return;

    original.remove();

    entries.forEach(item => {
        const clone = original.cloneNode(true);
        const level = value(item, [
            "educationLevel", "level", "qualificationLevel", "educationType"
        ]);
        const category = educationCategory(item) || level;
        const degree = educationDegree(item);

        const institution = value(item, [
            "institution", "institutionName", "college", "school", "schoolName"
        ]);
        const university = value(item, [
            "university", "board", "boardUniversity"
        ]);
        const specialization = value(item, [
            "specialization", "fieldOfStudy", "major"
        ]);
        const start = value(item, ["startYear", "startDate", "fromYear"]);
        const end = value(item, ["endYear", "completionYear", "endDate", "toYear"]);
        const period = formatPeriod(item) || [start, end].filter(Boolean).join(" - ");
        const cgpa = value(item, ["cgpa", "CGPA", "gpa", "grade"]);
        const percentage = value(item, ["percentage", "percent", "marks"]);
        const score = cgpa
            ? "CGPA: " + cgpa
            : percentage
                ? "Percentage: " + percentage
                : value(item, ["score", "result"]);

        // The category is the heading. Degree is a separate detail only for UG/PG.
        text(clone.querySelector("strong"), category);
        const spans = Array.from(clone.querySelectorAll(":scope > span"));
        const details = [
            degree ? "Degree: " + degree : "",
            institution,
            university ? "Board / University: " + university : "",
            specialization ? "Specialization: " + specialization : "",
            period ? "Duration: " + period : "",
            score
        ].filter(Boolean);

        while (spans.length < details.length) {
            const span = doc.createElement("span");
            clone.appendChild(span);
            spans.push(span);
        }
        spans.forEach((span, index) => {
            if (details[index]) text(span, details[index]);
            else span.remove();
        });
        list.appendChild(clone);
    });
}

// 3. PROJECTS
function populateTemplate1Projects(doc) {

    const section = doc.querySelector("#projects");
    if (!section) return;

    const entries = getEntries("projects");
    const list = section.querySelector(".detail-list");
    if (!list) return;

    const original = list.querySelector(":scope > li");
    if (!original) return;

    original.remove();

    entries.forEach(item => {

        const clone = original.cloneNode(true);

        const projectName = value(item, [
            "projectName", "title", "name"
        ]);

        const projectType = value(item, [
            "type", "projectType", "projectCategory"
        ]);

        const titleElement = clone.querySelector("strong");

        if (titleElement) {
            titleElement.textContent = projectType
                ? projectName + " (" + projectType + ")"
                : projectName;
        }

        const findValue = (patterns) => {
            const key = Object.keys(item).find(k =>
                patterns.some(pattern =>
                    pattern.test(k.replace(/\[\]$/, ""))
                )
            );
            return key ? clean(item[key]) : "";
        };

        const details = {
            "Technologies Used": findValue([
                /^technologies?$/i,
                /^technologies?Used$/i,
                /^tools?$/i,
                /^tools?Used$/i,
                /^techStack$/i,
                /^projectTechnologies$/i,
                /^technologyStack$/i
            ]),
            "Project URL": value(item, [
                "projectUrl", "url", "githubUrl"
            ]),
            "Description": value(item, [
                "description", "projectDescription"
            ]),
            "Role / Individual Contribution": value(item, [
                "role", "yourRole",
                "individualContribution", "contribution"
            ]),
            "Outcome / Results": value(item, [
                "outcome", "result", "results"
            ])
        };

        const spans = Array.from(
            clone.querySelectorAll(":scope > span")
        );

        spans.forEach(span => {
            const labelElement = span.querySelector("b, strong");
            if (!labelElement) return;

            const label = labelElement.textContent
                .replace(":", "")
                .trim();

            const content = details[label];

            if (content) {
                span.replaceChildren(
                    labelElement,
                    doc.createTextNode(" " + content)
                );
            } else {
                span.remove();
            }
        });

        const note = clone.querySelector(".inline-note");
        if (note) note.remove();

        list.appendChild(clone);
    });
}

// 4. POSITIONS OF RESPONSIBILITY
function populateTemplate1Responsibilities(doc) {

    const section = doc.querySelector("#positions-of-responsibility");
    if (!section) return;

    const entries = getEntries("responsibilities");
    const list = section.querySelector(".detail-list");

    if (!list) return;

    const original = list.querySelector(":scope > li");
    if (!original) return;

    original.remove();

    entries.forEach(item => {

        const clone = original.cloneNode(true);
        const fields = Object.entries(item);

        function normalize(key) {
            return key.toLowerCase().replace(/[^a-z0-9]/g, "");
        }

        function getValue(patterns) {

            const found = fields.find(([key, val]) => {
                const name = normalize(key);

                return patterns.some(pattern => pattern.test(name)) &&
                    String(val ?? "").trim() !== "";
            });

            return found ? clean(found[1]) : "";
        }

        // POSITION / DESIGNATION
        const position = getValue([
            /^designation$/,
            /^position$/,
            /^positiontitle$/,
            /^title$/,
            /^role$/
        ]);

        // CLUB / ORGANIZATION
        const organization = getValue([
            /organization/,
            /institution/,
            /company/,
            /club/
        ]);

        // Convert numeric date values into Month Year
        function formatDate(value) {

            if (!value) return "";

            const date = String(value).trim();

            const months = [
                "January", "February", "March",
                "April", "May", "June",
                "July", "August", "September",
                "October", "November", "December"
            ];

            let match = date.match(/^(\d{4})-(\d{1,2})(?:-\d{1,2})?$/);

            if (match) {
                const monthNumber = Number(match[2]);

                if (monthNumber >= 1 && monthNumber <= 12) {
                    return months[monthNumber - 1] + " " + match[1];
                }
            }

            match = date.match(/^(\d{1,2})[\/-](\d{4})$/);

            if (match) {
                const monthNumber = Number(match[1]);

                if (monthNumber >= 1 && monthNumber <= 12) {
                    return months[monthNumber - 1] + " " + match[2];
                }
            }

            return date;
        }

        // Read start and end dates
        function getDate(side) {

            const sidePattern = side === "start"
                ? /(start|from)/
                : /(end|to)/;

            const matchingFields = fields.filter(([key, val]) => {

                const name = normalize(key);

                return sidePattern.test(name) &&
                    String(val ?? "").trim() !== "";
            });

            // Separate month and year fields
            const monthField = matchingFields.find(([key]) =>
                /month/.test(normalize(key))
            );

            const yearField = matchingFields.find(([key]) =>
                /year/.test(normalize(key))
            );

            if (monthField || yearField) {

                const month = monthField
                    ? formatDate(clean(monthField[1]))
                    : "";

                const year = yearField
                    ? clean(yearField[1])
                    : "";

                return [month, year].filter(Boolean).join(" ");
            }

            // Combined date field
            const dateField = matchingFields.find(([key]) =>
                /(date|start|end|from|to)/.test(normalize(key))
            );

            return dateField
                ? formatDate(clean(dateField[1]))
                : "";
        }

        const startDate = getDate("start");
        const endDate = getDate("end");

        const period = [
            startDate,
            endDate
        ].filter(Boolean).join(" - ");

        // UPDATE POSITION
        const titleElement = clone.querySelector("strong");

        if (titleElement) {
            titleElement.textContent = position;
        }

        // UPDATE ORGANIZATION AND DATE
        const spans = Array.from(
            clone.querySelectorAll(":scope > span")
        );

        if (spans[0]) {
            if (organization) {
                spans[0].textContent = organization;
            } else {
                spans[0].remove();
            }
        }

        if (spans[1]) {
            if (period) {
                spans[1].textContent = period;
            } else {
                spans[1].remove();
            }
        }

        // GET CONTRIBUTION / RESPONSIBILITY DESCRIPTION
        const descriptionField = fields.find(([key, val]) => {

            const name = normalize(key);

            // Exclude date fields
            if (/(start|end|from|to|date|month|year)/.test(name)) {
                return false;
            }

            return (
                name === "responsibility" ||
                name === "responsibilities" ||
                name === "contribution" ||
                name === "individualcontribution" ||
                name === "responsibilitydescription" ||
                name === "responsibilitiesdescription" ||
                name === "description" ||
                name === "details"
            ) && String(val ?? "").trim() !== "";
        });

        const description = descriptionField
            ? clean(descriptionField[1])
            : "";

        // DISPLAY DESCRIPTION
        const nestedList = clone.querySelector("ul");

        if (nestedList) {

            nestedList.replaceChildren();

            if (description) {

                const lines = description
                    .split(/\r?\n/)
                    .map(line => line.trim())
                    .filter(Boolean);

                lines.forEach(line => {

                    const li = doc.createElement("li");
                    li.textContent = line;

                    nestedList.appendChild(li);
                });

            } else {
                nestedList.remove();
            }
        }

        list.appendChild(clone);
    });
}
// 5. OPEN-SOURCE CONTRIBUTIONS
function populateTemplate1OpenSource(doc) {

    const headings = Array.from(
        doc.querySelectorAll("h2, h3, h4")
    );

    const heading = headings.find(el =>
        /open-source projects|open-source contributions/i
            .test(el.textContent)
    );

    if (!heading) return;

    const list = heading.nextElementSibling;

    if (!list || list.tagName !== "UL") return;

    const entries = getEntries("openSource", [
        "openSourceContributions",
        "openSourceProjects"
    ]);

    const original = list.querySelector(":scope > li");
    if (!original) return;

    original.remove();

    if (!entries.length) {
        heading.remove();
        list.remove();
        return;
    }

    entries.forEach(item => {

        const clone = original.cloneNode(true);

        text(
            clone.querySelector("strong"),
            value(item, [
                "title", "name", "repository", "projectName"
            ])
        );

        const details = {
            "Organization": value(item, ["organization"]),
            "Project URL": value(item, ["repositoryUrl", "url"]),
            "Contribution Type": value(item, ["contributionType"]),
            "Technologies Used": clean(value(item, [
                "technologies", "technologiesUsed"
            ])),
            "Description": value(item, [
                "description", "contribution"
            ]),
            "Outcome / Impact": value(item, ["outcome", "impact"])
        };

        const spans = Array.from(
            clone.querySelectorAll(":scope > span")
        );

        spans.forEach(span => {

            const labelElement = span.querySelector("b, strong");
            if (!labelElement) return;

            const label = labelElement.textContent
                .replace(":", "")
                .trim();

            const content = details[label];

            if (!content) {
                span.remove();
            } else {
                span.replaceChildren(
                    labelElement,
                    doc.createTextNode(" " + content)
                );
            }
        });

        list.appendChild(clone);
    });
}
    // 17. POPULATE EVERY TEMPLATE FROM THE SAME NORMALIZED DATA
    // Each template keeps its own HTML/CSS layout. This renderer fills the
    // existing section and entry structures instead of assuming all templates
    // use the same IDs or field names.

    function normalizedText(value) {
        if (Array.isArray(value)) return value.filter(Boolean).join(", ");
        return value == null ? "" : String(value).trim();
    }

    function findSection(doc, ids, headingPattern) {
        for (const id of ids || []) {
            const found = doc.getElementById(id);
            if (found) return found;
        }
        const headings = Array.from(doc.querySelectorAll("h2, h3, h4"));
        const heading = headings.find(item => headingPattern.test(
            item.textContent.replace(/\s+/g, " ").trim()
        ));
        if (!heading) return null;
        return heading.closest("section") || heading.parentElement;
    }


    // Projects must never resolve to Open-Source merely because its heading
    // contains the word "projects".
    function findProjectsSection(doc) {
        const byId = doc.getElementById("projects");
        if (byId) {
            const heading = sectionHeading(byId);
            if (!heading || !/open[ -]?source/i.test(heading.textContent)) return byId;
        }

        const accepted = /^(projects|academic\s*\/\s*personal projects|academic and personal projects|academic\/personal projects)$/i;
        const heading = Array.from(doc.querySelectorAll("h2, h3, h4")).find(item => {
            const label = item.textContent.replace(/\\s+/g, " ").trim();
            return accepted.test(label) && !/open[ -]?source/i.test(label);
        });
        return heading ? (heading.closest("section") || heading.parentElement) : null;
    }

    function openSourceRecordLines(item) {
        const lines = [
            { label: "Organization", value: item.organization },
            { label: "Repository", value: item.url }
        ];

        // Template 6 retains its existing circular contribution-type badge.
        if (Number(selectedTemplate) !== 6) {
            lines.push({ label: "Contribution Type", value: item.contributionType });
        }

        lines.push(
            { label: "Technologies Used", value: item.technologies },
            { label: "Description", value: item.description },
            { label: "Outcome / Impact", value: item.outcome }
        );
        return lines;
    }

    function sectionHeading(section) {
        return section ? section.querySelector(":scope > h2, :scope > h3, :scope > h4") : null;
    }

    function createTextLine(doc, label, content, className) {
        if (!content) return null;
        const p = doc.createElement("p");
        if (className) p.className = className;
        if (label) {
            const strong = doc.createElement("strong");
            strong.textContent = label + ": ";
            p.appendChild(strong);
        }
        p.appendChild(doc.createTextNode(content));
        return p;
    }

    function directEntryNodes(section) {
        if (!section) return [];
        const nodes = [];
        for (const child of Array.from(section.children)) {
            // In Templates 1 and 4, the Open-Source heading is a subsection
            // inside the Projects section, so stop before collecting project rows.
            // In Templates 2, 3, 5 and 6, however, that heading belongs to the
            // Open-Source container itself; skip the heading and keep its entry
            // prototype so the template's original article styling is preserved.
            if (/^H[2-4]$/.test(child.tagName) && /open.source/i.test(child.textContent)) {
                if (sectionHeading(section) === child) continue;
                break;
            }
            if (child.matches("article, li")) nodes.push(child);
            if (child.matches("ul, ol")) {
                Array.from(child.children).forEach(item => {
                    if (item.matches("li")) nodes.push(item);
                });
            }
        }
        return nodes;
    }

    function makeRecord(doc, prototype, title, lines, typeLabel) {
        const node = prototype ? prototype.cloneNode(false) : doc.createElement("article");
        node.replaceChildren();

        const isListItem = node.tagName === "LI";
        const heading = doc.createElement(isListItem ? "strong" : "h3");
        heading.textContent = title || "";
        if (title) node.appendChild(heading);

        if (typeLabel) {
            const tag = doc.createElement("span");
            tag.className = "project-type tag pill";
            tag.textContent = typeLabel;
            if (title) heading.appendChild(doc.createTextNode(" "));
            if (title) heading.appendChild(tag);
            else node.appendChild(tag);
        }

        lines.forEach(line => {
            const content = normalizedText(line.value);
            if (!content) return;
            if (isListItem) {
                const span = doc.createElement("span");
                if (line.label) {
                    const b = doc.createElement("b");
                    b.textContent = line.label + ": ";
                    span.appendChild(b);
                }
                span.appendChild(doc.createTextNode(content));
                node.appendChild(span);
            } else {
                const p = createTextLine(doc, line.label, content, line.className);
                if (p) node.appendChild(p);
            }
        });
        return node;
    }

    function renderRecords(section, entries, builder) {
        if (!section) return false;
        const heading = sectionHeading(section);
        const prototypes = directEntryNodes(section);
        const prototype = prototypes[0] || null;
        const parent = prototype ? prototype.parentElement : section;
        // Keep generated Projects in the original Projects position. In
        // Templates 2/3 the Open-Source container follows the project article;
        // in Template 4 the Open-Source heading follows it. Appending to the
        // section would place new project records after Open Source.
        const insertionPoint = prototypes.length
            ? prototypes[prototypes.length - 1].nextElementSibling
            : null;

        prototypes.forEach(node => node.remove());
        if (!entries.length) {
            // Keep a parent section when it contains a nested subsection with data.
            const nestedHasContent = Array.from(section.querySelectorAll("article, li"))
                .some(node => node.closest("section") !== section && node.textContent.trim());
            const hasOpenSourceSubsection = /projects/i.test(sectionHeading(section)?.textContent || "") &&
                (resumeData.openSource || []).length > 0 &&
                Array.from(section.querySelectorAll("h3, h4")).some(h => /open.source/i.test(h.textContent));
            if (!nestedHasContent && !hasOpenSourceSubsection) section.style.display = "none";
            return true;
        }
        section.style.display = "";
        entries.forEach(entry => {
            const record = builder(entry, prototype);
            if (insertionPoint && insertionPoint.parentElement === parent) {
                parent.insertBefore(record, insertionPoint);
            } else {
                parent.appendChild(record);
            }
        });
        return true;
    }

    function renderNestedOpenSource(doc) {
        const entries = resumeData.openSource || [];
        const build = (item, prototype) => makeRecord(
            doc,
            prototype,
            item.title,
            openSourceRecordLines(item),
            Number(selectedTemplate) === 6 ? item.contributionType : ""
        );

        // Templates with a dedicated Open-Source container (including Template 2/3).
        const byId = doc.getElementById("open-source-contributions");
        if (byId) {
            renderRecords(byId, entries, build);
            return;
        }

        const topLevel = Array.from(doc.querySelectorAll("section")).find(sec =>
            /^open.source projects & contributions$/i.test(
                sectionHeading(sec)?.textContent.replace(/\\s+/g, " ").trim() || ""
            )
        );
        if (topLevel) {
            renderRecords(topLevel, entries, build);
            return;
        }

        // Templates 1 and 4 place Open-Source below a subsection heading
        // inside the Projects section. Keep it separate from project records.
        const heading = Array.from(doc.querySelectorAll("h3, h4")).find(h =>
            /open[ -]?source/i.test(h.textContent)
        );
        if (!heading) return;

        let sibling = heading.nextElementSibling;
        const oldNodes = [];
        while (sibling && !/^H[1-4]$/.test(sibling.tagName)) {
            if (sibling.matches("ul, ol, article, .entry")) oldNodes.push(sibling);
            sibling = sibling.nextElementSibling;
        }

        const list = oldNodes.find(node => node.matches("ul, ol"));
        const article = oldNodes.find(node => node.matches("article, .entry"));
        const prototype = list ? list.querySelector("li") : article;
        oldNodes.forEach(node => node.remove());

        if (!entries.length) {
            heading.style.display = "none";
            return;
        }

        heading.style.display = "";
        if (list) {
            const newList = list.cloneNode(false);
            entries.forEach(item => newList.appendChild(build(item, prototype)));
            heading.insertAdjacentElement("afterend", newList);
        } else {
            let cursor = heading;
            entries.forEach(item => {
                const record = build(item, prototype);
                cursor.insertAdjacentElement("afterend", record);
                cursor = record;
            });
        }
    }

    function renderPersonal(doc) {
        const name = normalizedText(resumeData.fullName || resumeData.name);
        doc.querySelectorAll("header h1, .full-name").forEach(el => {
            if (name) el.textContent = name;
        });
        doc.querySelectorAll("header .role").forEach(el => el.remove());

        const contacts = [
            ["Email", resumeData.email], ["Phone", resumeData.phone],
            ["Location", resumeData.location], ["LinkedIn", resumeData.linkedin],
            ["GitHub", resumeData.github], ["Portfolio", resumeData.portfolio],
            ["Blog", resumeData.blog]
        ].filter(item => normalizedText(item[1]));

        // Template 1 contact list.
        const iconList = doc.querySelector(".contact-list");
        if (iconList) {
            const old = Array.from(iconList.children);
            iconList.replaceChildren();
            contacts.forEach((item, index) => {
                const li = old[index] ? old[index].cloneNode(false) : doc.createElement("li");
                const icon = old[index]?.querySelector("svg") || old[0]?.querySelector("svg");
                if (icon) li.appendChild(icon.cloneNode(true));
                const span = doc.createElement("span");
                span.textContent = normalizedText(item[1]);
                li.appendChild(span);
                iconList.appendChild(li);
            });
        }

        // Templates 2 and 3.
        const contactLine = doc.querySelector(".contact-line");
        if (contactLine) {
            contactLine.replaceChildren();
            [resumeData.email, resumeData.phone, resumeData.location].filter(Boolean).forEach(value => {
                const span = doc.createElement("span");
                span.textContent = normalizedText(value);
                contactLine.appendChild(span);
            });
            if (!contactLine.children.length) contactLine.remove();
        }
        const profileLinks = Array.from(doc.querySelectorAll(".profile-link"));
        const linkValues = [["LinkedIn", resumeData.linkedin], ["GitHub", resumeData.github], ["Portfolio", resumeData.portfolio], ["Blog", resumeData.blog]]
            .filter(item => normalizedText(item[1]));
        const profilePrototype = profileLinks[0] || null;
        profileLinks.forEach(p => p.remove());
        const headerTarget = doc.querySelector(".header-details") || doc.querySelector(".resume-header") || doc.querySelector("header");
        if (profileLinks.length && headerTarget) linkValues.forEach(item => {
            const p = profilePrototype ? profilePrototype.cloneNode(false) : doc.createElement("p");
            p.className = "profile-link";
            p.textContent = item[0] + ": " + normalizedText(item[1]);
            headerTarget.appendChild(p);
        });

        // Template 4 labelled contact block.
        const personal = doc.getElementById("personal-details");
        if (personal) {
            const map = { phone: resumeData.phone, email: resumeData.email, location: resumeData.location,
                linkedin: resumeData.linkedin, github: resumeData.github, portfolio: resumeData.portfolio, blog: resumeData.blog };
            personal.querySelectorAll("p").forEach(p => {
                const label = p.textContent.split(":")[0].trim().toLowerCase();
                const key = Object.keys(map).find(k => label.includes(k));
                if (key && normalizedText(map[key])) p.textContent = label.replace(/^./, c => c.toUpperCase()) + ": " + normalizedText(map[key]);
                else p.remove();
            });
        }

        // Templates 5 and 6 use icon-bearing contact spans.
        const contactSpans = Array.from(doc.querySelectorAll(".contacts > span, .contact-bar .contact-item"));
        const contactValues = [resumeData.email, resumeData.phone, resumeData.location, resumeData.linkedin, resumeData.github, resumeData.portfolio || resumeData.blog];
        contactSpans.forEach((container, index) => {
            const val = contactValues[index];
            if (!normalizedText(val)) { container.remove(); return; }
            const svg = container.querySelector("svg");
            container.replaceChildren();
            if (svg) container.appendChild(svg);
            const span = doc.createElement("span");
            span.textContent = normalizedText(val);
            container.appendChild(span);
        });
        // If both a portfolio and a blog were entered, keep both rather than
        // silently dropping the second link from the six-slot contact bar.
        if (normalizedText(resumeData.portfolio) && normalizedText(resumeData.blog) && contactSpans.length) {
            const source = contactSpans[contactSpans.length - 1];
            if (source.parentElement) {
                const extra = source.cloneNode(true);
                const valueNode = extra.querySelector("span");
                if (valueNode) valueNode.textContent = normalizedText(resumeData.blog);
                source.insertAdjacentElement("afterend", extra);
            }
        }

        // Profile photo is used only in templates whose design includes a photo area.
        const photo = normalizedText(resumeData.profilePhoto);
        const photoImg = doc.querySelector("img.profile-photo, .photo img");
        if (photoImg) {
            if (photo) {
                // Template 1's starter image (profile.jpg) can fail before the
                // saved Data URL is applied. Its inline onerror then sets the
                // hidden attribute, which display:block alone cannot override.
                // Remove that stale handler and explicitly restore the image.
                photoImg.removeAttribute("onerror");
                photoImg.hidden = false;
                photoImg.style.display = "block";
                photoImg.src = photo;
                const frame = photoImg.closest(".photo-frame, .photo");
                if (frame) frame.hidden = false;
                const fallback = frame?.querySelector(".photo-fallback");
                if (fallback) fallback.hidden = true;
                photoImg.onerror = function () {
                    photoImg.hidden = true;
                    if (fallback) fallback.hidden = false;
                };
            } else photoImg.closest(".photo-frame, .photo")?.remove();
        } else if (photo && Number(selectedTemplate) === 3) {
            const frame = doc.querySelector(".photo-frame");
            if (frame) {
                frame.replaceChildren();
                const img = doc.createElement("img"); img.className = "profile-photo"; img.src = photo; img.alt = "Profile photograph";
                frame.appendChild(img);
            }
        } else if (photo && Number(selectedTemplate) === 4) {
            const frame = doc.querySelector(".photo-placeholder");
            if (frame) {
                frame.replaceChildren();
                const img = doc.createElement("img"); img.src = photo; img.alt = "Profile photograph";
                img.style.width = "100%"; img.style.height = "100%"; img.style.objectFit = "cover";
                frame.appendChild(img);
            }
        } else if (!photo && Number(selectedTemplate) === 3) {
            doc.querySelector(".photo-frame")?.remove();
        } else if (!photo && Number(selectedTemplate) === 4) {
            doc.querySelector(".photo-placeholder")?.remove();
        }

        // Template 4 must keep the uploaded portrait circular even if its
        // original HTML/CSS defines a square photo container.
        if (photo && Number(selectedTemplate) === 4) {
            const image = doc.querySelector("#resumePhoto, img.profile-photo, .photo-placeholder img, .photo-frame img, .photo img");
            const frame = image?.closest(".photo-placeholder, .photo-frame, .photo, [class*=photo]") ||
                doc.querySelector(".photo-placeholder, .photo-frame, .photo, [class*=photo]");
            [frame, image].filter(Boolean).forEach(element => {
                element.style.borderRadius = "50%";
                element.style.overflow = "hidden";
                element.style.aspectRatio = "1 / 1";
            });
            if (image) {
                image.style.width = "100%";
                image.style.height = "100%";
                image.style.objectFit = "cover";
                image.style.display = "block";
            }
        }

        // Template 5 has a second decorative ADD circle. Remove the complete
        // placeholder element (not just its text) after a real image is set.
        if (photo && Number(selectedTemplate) === 5) {
            doc.querySelectorAll(".photo-placeholder, .add-photo, .photo-add, .add-image, .upload-photo, [aria-label*=add-photo i], [title*=add-photo i]").forEach(node => node.remove());
            doc.querySelectorAll("button, a, span, div, p").forEach(node => {
                if (node.children.length !== 0 || normalizedText(node.textContent).toUpperCase() !== "ADD") return;
                const parent = node.parentElement;
                const photoRelated = /photo|image|upload|avatar|profile/i.test(String(node.className || "") + " " + String(parent?.className || ""));
                if (photoRelated) (parent || node).remove();
            });
        }
    }

    function renderSummary(doc) {
        const summary = normalizedText(resumeData.summary || resumeData.professionalSummary);
        const objective = normalizedText(resumeData.careerObjective || resumeData.objective);
        const objectiveSection = findSection(doc, ["career-objective"], /career objective|professional summary/i);
        const hasSeparateSummary = Array.from(doc.querySelectorAll("section, .section")).some(sec =>
            /professional summary/i.test(sectionHeading(sec)?.textContent || "") && sec !== objectiveSection
        );
        if (objectiveSection) {
            const target = objectiveSection.querySelector("p");
            if (target) target.textContent = objective || (hasSeparateSummary ? "" : summary);
            if (!objective && (hasSeparateSummary || !summary)) objectiveSection.style.display = "none";
        }
        const separateSummary = Array.from(doc.querySelectorAll("section, .section")).find(sec =>
            /professional summary/i.test(sectionHeading(sec)?.textContent || "") && sec !== objectiveSection
        );
        if (separateSummary) {
            const p = separateSummary.querySelector("p");
            if (p && summary) p.textContent = summary;
            else separateSummary.style.display = "none";
        }
    }

    function renderSkills(doc) {
        const section = findSection(doc, ["skills"], /^skills$|technical skills/i);
        if (!section) return;
        const names = {
            programming: "Programming Languages", web: "Web Technologies", databases: "Databases",
            frameworks: "Frameworks & Libraries", tools: "Tools & Platforms", soft: "Soft Skills",
            other: "Other Skills / Strengths"
        };
        const skills = resumeData.skillsByCategory || {};
        const items = Object.keys(names).map(key => ({ name: names[key], values: normalizedText(skills[key]) }))
            .filter(item => item.values);
        const heading = sectionHeading(section);
        const template = section.querySelector(".skill, .skill-line, li");
        const templateClass = template?.className || "";
        const templateIsSkill = template?.classList.contains("skill") || false;
        const templateIsList = !!(template && template.tagName === "LI");
        const templateParentIsList = !!(template && template.parentElement?.matches("ul, ol"));
        const listPrototype = templateParentIsList ? template.parentElement.cloneNode(false) : null;
        Array.from(section.children).forEach(child => { if (child !== heading) child.remove(); });
        if (!items.length) { section.style.display = "none"; return; }
        section.style.display = "";
        const list = template?.parentElement?.matches("ul, ol") ? template.parentElement : null;
        const useSkillDiv = template?.classList.contains("skill");
        items.forEach(item => {
            let node;
            if (templateIsSkill) {
                node = doc.createElement("div"); node.className = templateClass;
                const strong = doc.createElement(template.querySelector("strong") ? "strong" : "h3");
                strong.textContent = item.name;
                const p = doc.createElement("p"); p.textContent = item.values;
                node.append(strong, p);
            } else if (templateIsList && templateParentIsList) {
                node = doc.createElement("li");
                const strong = doc.createElement("strong"); strong.textContent = item.name + ": ";
                node.append(strong, doc.createTextNode(item.values));
            } else {
                node = doc.createElement("p");
                if (templateClass) node.className = templateClass;
                const strong = doc.createElement("strong"); strong.textContent = item.name + ": ";
                node.append(strong, doc.createTextNode(item.values));
            }
            if (templateIsList && templateParentIsList) listPrototype.appendChild(node);
            else section.appendChild(node);
        });
        if (listPrototype) section.appendChild(listPrototype);
    }

    function renderEducation(doc) {
        const section = findSection(doc, ["education"], /^education$/i);
        renderRecords(section, resumeData.education || [], (item, prototype) => makeRecord(doc, prototype,
            educationCategory(item), [
                { label: "Degree", value: educationDegree(item) },
                { label: "Institution", value: item.institution },
                { label: "Board / University", value: item.university },
                { label: "Specialization", value: item.specialization },
                { label: "Duration", value: formatDateRange(item.period), className: "period" },
                { label: "CGPA / Percentage", value: item.score, className: "result" }
            ]));
    }

    function renderProjects(doc) {
        const section = findProjectsSection(doc);
        renderRecords(section, resumeData.projects || [], (item, prototype) => makeRecord(doc, prototype,
            item.title, [
                { label: "Project Type", value: item.type },
                { label: "Technologies Used", value: item.technologies, className: "meta" },
                { label: "Project URL", value: item.url, className: "url" },
                { label: "Description", value: item.description },
                { label: "Role / Contribution", value: item.role },
                { label: "Outcome / Results", value: item.outcome }
            ]));
    }

    function renderExperience(doc) {
        const section = findSection(doc, ["experience"], /professional \/ internship experience|professional experience/i);
        renderRecords(section, resumeData.experience || [], (item, prototype) => makeRecord(doc, prototype,
            item.title, [
                { label: "Organization", value: item.company },
                { label: "Employment Type", value: item.employmentType },
                { label: "Duration", value: formatDateRange(item.period), className: "period" },
                { label: "Responsibilities / Description", value: item.description }
            ], item.employmentType));
    }

    function renderResponsibilities(doc) {
        let section = findSection(doc, ["positions-of-responsibility"], /positions of responsibility/i);
        if (!section && Number(selectedTemplate) === 6 && (resumeData.responsibilities || []).length) {
            const main = doc.querySelector(".main") || doc.querySelector(".columns") || doc.querySelector("main.resume");
            if (main) {
                section = doc.createElement("section"); section.className = "section card";
                const h = doc.createElement("h2"); h.textContent = "Positions of Responsibility"; section.appendChild(h);
                const experience = Array.from(main.querySelectorAll("section")).find(sec => /professional \/ internship experience/i.test(sectionHeading(sec)?.textContent || ""));
                if (experience) experience.insertAdjacentElement("afterend", section); else main.appendChild(section);
            }
        }
        renderRecords(section, resumeData.responsibilities || [], (item, prototype) => makeRecord(doc, prototype,
            item.title, [
                { label: "Organization", value: item.organization },
                { label: "Duration", value: formatDateRange(item.period), className: "period" },
                { label: "Responsibilities / Contributions", value: item.description }
            ]));
    }

    function renderCertifications(doc) {
        const section = findSection(doc, ["certifications"], /^certifications$/i);
        renderRecords(section, resumeData.certifications || [], (item, prototype) => makeRecord(doc, prototype,
            item.title, [
                { label: "Issuing Organization", value: item.organization },
                { label: "Date", value: formatDateRange(item.date), className: "period" },
                { label: "Credential URL", value: item.url, className: "url" }
            ]));
    }

    function renderAchievements(doc) {
        const section = findSection(doc, ["achievements"], /achievements|awards/i);
        renderRecords(section, resumeData.achievements || [], (item, prototype) => makeRecord(doc, prototype,
            item.title, [
                { label: "Awarding Body", value: item.organization },
                { label: "Date", value: formatDateRange(item.date), className: "period" },
                { label: "Description", value: item.description }
            ]));
    }

    function renderAdditional(doc) {
        const section = findSection(doc, ["additional-information"], /additional information/i);
        if (!section) return;
        const heading = sectionHeading(section);
        Array.from(section.children).forEach(child => { if (child !== heading) child.remove(); });
        const rows = [
            ["Languages Known", resumeData.languages],
            ["Areas of Interest", resumeData.interests],
            ["Other Relevant Information", resumeData.otherInformation]
        ].filter(item => normalizedText(item[1]));
        if (!rows.length) { section.style.display = "none"; return; }
        section.style.display = "";
        rows.forEach(([label, value]) => section.appendChild(createTextLine(doc, label, normalizedText(value))));
    }

    function normalizeTemplateLabels(doc) {
        // Some template HTML files still contain the older label "Period".
        // Change only standalone labels, not user-entered text or section titles.
        doc.querySelectorAll("b, strong, span, label, p, div").forEach(element => {
            if (element.children.length === 0) {
                const current = normalizedText(element.textContent);
                if (/^period\s*:?$/i.test(current)) element.textContent = current.replace(/^period/i, "Duration");
            }
        });
    }

    function populateTemplateDocument(doc) {
        removeGuides(doc);
        renderPersonal(doc);
        renderSummary(doc);
        renderEducation(doc);
        renderSkills(doc);
        renderProjects(doc);
        renderNestedOpenSource(doc);
        renderExperience(doc);
        renderResponsibilities(doc);
        renderCertifications(doc);
        renderAchievements(doc);
        renderAdditional(doc);
        normalizeTemplateLabels(doc);
        applyHeadingColour(doc);

        // Remove any remaining instructional placeholder text, but never remove
        // populated entries or headings just because a template uses a different layout.
        doc.querySelectorAll(".helper-note, .guide, .writing-guide, .placeholder-text").forEach(el => el.remove());
    }

    // 18. LOAD TEMPLATE
    function loadTemplateIntoFrame(frame) {

        return new Promise((resolve, reject) => {

            if (!selectedTemplate || !frame) {
                reject(new Error("Template or frame is missing."));
                return;
            }

            let finished = false;

            const fail = error => {
                if (finished) return;
                finished = true;
                reject(error);
            };

            frame.onload = async function () {

                try {

                    const doc = frame.contentDocument;

                    if (!doc || !doc.body) {
                        throw new Error(
                            "Template could not be loaded."
                        );
                    }

                    populateTemplateDocument(doc);

                    if (doc.fonts?.ready) {
                        await doc.fonts.ready;
                    }

                    if (!finished) {
                        finished = true;
                        resolve();
                    }

                } catch (error) {
                    fail(error);
                }
            };

            frame.onerror = function () {
                fail(
                    new Error("Template file could not be loaded.")
                );
            };

            frame.src = getTemplatePath() + "?v=" + Date.now();
        });
    }

    // 19. TEMPLATE SELECTION
    templateButtons.forEach(button => {

        button.addEventListener("click", function () {

            selectedTemplate = Number(button.dataset.template);

            if (colorTemplates.includes(selectedTemplate)) {
                showSection(colorSection);
            } else {
                showPreview();
            }
        });
    });

    // 20. COLOUR SELECTION
    // The HTML data-color value is the single source of truth for every swatch.
    const correctedColors = {};

    colorButtons.forEach(button => {

        const name = button.textContent.trim().toLowerCase();

        const buttonColor =
            correctedColors[name] || button.dataset.color;

        if (buttonColor === selectedColor) {
            button.classList.add("active");
        }

        button.addEventListener("click", function () {

            selectedColor = buttonColor;

            colorButtons.forEach(item =>
                item.classList.remove("active")
            );

            button.classList.add("active");

            sessionStorage.setItem(
                "careerFitSelectedColor",
                selectedColor
            );

            if (colorPreviewHeading) {
                colorPreviewHeading.style.color = selectedColor;
            }
        });
    });

    if (previewColorButton) {

        previewColorButton.addEventListener("click", function () {

            if (colorPreviewHeading) {
                colorPreviewHeading.style.color = selectedColor;
            }
        });
    }

    if (confirmColorButton) {
        confirmColorButton.addEventListener(
            "click",
            showPreview
        );
    }

    // 21. PREVIEW
    async function showPreview() {

        showProcessing();

        try {

            await loadTemplateIntoFrame(resumeFrame);

            await waitForLoading();

            showSection(previewSection);

        } catch (error) {

            console.error("Preview error:", error);

            alert(
                "Unable to display your resume. Please check the template files and browser console."
            );

        } finally {
            hideProcessing();
        }
    }

    if (previewResumeButton) {
        previewResumeButton.addEventListener(
            "click",
            showPreview
        );
    }

    // 22. FINAL RESUME
    if (confirmButton) {

        confirmButton.addEventListener(
            "click",
            async function () {

                showProcessing();

                try {

                    await loadTemplateIntoFrame(finalFrame);

                    await waitForLoading();

                    showSection(finalSection);

                } catch (error) {

                    console.error(
                        "Final resume error:",
                        error
                    );

                    alert(
                        "Unable to prepare your final resume."
                    );

                } finally {
                    hideProcessing();
                }
            }
        );
    }

    // 23. BACK NAVIGATION: each screen returns to its immediate predecessor.
    const backToTemplatesButton = document.getElementById("backToTemplatesButton");
    const backButton = document.getElementById("backButton");
    const finalBackButton = document.getElementById("finalBackButton");

    if (backToTemplatesButton) backToTemplatesButton.addEventListener("click", function () {
        showSection(templateSection);
    });
    if (backButton) backButton.addEventListener("click", function () {
        showSection(colorSection);
    });
    if (finalBackButton) finalBackButton.addEventListener("click", function () {
        showSection(previewSection);
    });

    const backToDetails = document.getElementById(
        "backToDetails"
    );

    if (backToDetails) {

        backToDetails.addEventListener(
            "click",
            function () {
                window.location.href = "create_resume.html";
            }
        );
    }

   
// 24. PDF DOWNLOAD - NATIVE BROWSER PRINT

if (downloadButton) {

    downloadButton.type = "button";

    downloadButton.addEventListener("click", async function (event) {

        event.preventDefault();

        const doc = finalFrame?.contentDocument;
        const printWindow = finalFrame?.contentWindow;

        if (!doc || !doc.body || !printWindow) {
            alert("Please confirm your resume before downloading.");
            return;
        }

        const resumeElement = doc.querySelector(".resume");

        if (!resumeElement) {
            alert("Resume content could not be found.");
            return;
        }

        try {

            showProcessing();

            if (doc.fonts && doc.fonts.ready) {
                await doc.fonts.ready;
            }

            const images = Array.from(
                resumeElement.querySelectorAll("img")
            );

            await Promise.all(images.map(img => {

                if (img.complete) {
                    return Promise.resolve();
                }

                return new Promise(resolve => {
                    img.onload = resolve;
                    img.onerror = resolve;
                });

            }));

            // Give the original resume time to finish rendering.
            await new Promise(resolve => setTimeout(resolve, 300));

            hideProcessing();

            // Print the original iframe document.
            printWindow.focus();
            printWindow.print();

        } catch (error) {

            console.error("PDF printing error:", error);

            hideProcessing();

            alert("Unable to open the PDF printing window.");

        }

    });
}

    // 25. INITIAL SCREEN
    showSection(templateSection);

});
