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
        return value(item, [
            "period", "duration", "employmentPeriod", "date", "year"
        ]);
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

            const degree = value(item, [
                "degree", "qualification", "title", "course"
            ]);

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

            setHeading(clone.querySelector("h3, strong"), degree);

            const paragraphs = clone.querySelectorAll("p");

            if (paragraphs[0]) text(paragraphs[0], institution);
            if (paragraphs[1]) text(paragraphs[1], university);
            if (paragraphs[2]) text(paragraphs[2], specialization);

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

    // 17. POPULATE TEMPLATE
    function populateTemplateDocument(doc) {

        removeGuides(doc);

        populatePersonal(doc);
        populateSummary(doc);
        populateEducation(doc);
        populateSkills(doc);
        populateProjects(doc);

        populateEntries(
            doc,
            "#experience",
            getEntries("experience"),
            "experience"
        );

        populateEntries(
            doc,
            "#positions-of-responsibility",
            getEntries("responsibilities", ["responsibility"]),
            "responsibility"
        );

        populateOpenSource(doc);

        populateSimpleEntries(
            doc,
            "#certifications",
            getEntries("certifications"),
            ["certificationName", "title", "name"]
        );

        populateSimpleEntries(
            doc,
            "#achievements",
            getEntries("achievements"),
            ["achievement", "award", "title", "name"]
        );

        populateAdditional(doc);

        applyHeadingColour(doc);

        removeEmptyFields(doc);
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
    const correctedColors = {
        burgundy: "#800020",
        wine: "#5B2333",
        "deep purple": "#4B0082"
    };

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

    // 23. BACK BUTTONS
    document.addEventListener("click", function (event) {

        const button = event.target.closest(
            "button, a, [role='button']"
        );

        if (!button) return;

        const label = button.textContent.trim().toLowerCase();

        if (
            label === "back" ||
            label === "back to template" ||
            label === "back to templates"
        ) {

            event.preventDefault();

            showSection(templateSection);
        }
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

    // 24. PDF DOWNLOAD
    if (downloadButton) {

        downloadButton.type = "button";

        downloadButton.addEventListener(
            "click",
            async function (event) {

                event.preventDefault();

                const doc = finalFrame?.contentDocument;

                if (!doc || !doc.body) {
                    alert(
                        "Please confirm your resume before downloading."
                    );
                    return;
                }

                if (typeof html2pdf === "undefined") {
                    alert(
                        "PDF download library could not be loaded."
                    );
                    return;
                }

                const resumeElement = doc.querySelector(".resume");

                if (!resumeElement) {
                    alert(
                        "The resume content could not be found."
                    );
                    return;
                }

                try {

                    await html2pdf()
                        .set({
                            margin: 0,
                            filename: "CareerFit_Resume.pdf",

                            image: {
                                type: "jpeg",
                                quality: 0.98
                            },

                            html2canvas: {
                                scale: 2,
                                useCORS: true,
                                logging: false
                            },

                            jsPDF: {
                                unit: "mm",
                                format: "a4",
                                orientation: "portrait"
                            },

                            pagebreak: {
                                mode: ["css", "legacy"]
                            }
                        })
                        .from(resumeElement)
                        .save();

                } catch (error) {

                    console.error(
                        "PDF download error:",
                        error
                    );

                    alert(
                        "Unable to download the resume. Please try again."
                    );
                }
            }
        );
    }

    // 25. INITIAL SCREEN
    showSection(templateSection);

});