document.addEventListener("DOMContentLoaded", function () {

    // =========================================
    // 1. ELEMENTS
    // =========================================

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

    // =========================================
    // 2. RESUME DATA
    // =========================================

    let resumeData = {};

    try {
        resumeData = JSON.parse(
            sessionStorage.getItem("careerFitResumeData") || "{}"
        );
    } catch (error) {
        console.error("Resume data error:", error);
        alert("Your saved resume information could not be read.");
    }

    let selectedTemplate = null;
    let selectedColor = "#244A73";

    const colorTemplates = [1, 2, 3];

    // =========================================
    // 3. SECTION NAVIGATION
    // =========================================

    function showSection(section) {

        [
            templateSection,
            colorSection,
            previewSection,
            finalSection
        ].forEach(function (item) {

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
        return new Promise(function (resolve) {
            setTimeout(resolve, 1000);
        });
    }

    // =========================================
    // 4. TEMPLATE PATH
    // =========================================

    function getTemplatePath() {
        return "./templates/template " + selectedTemplate + ".html";
    }

    // =========================================
    // 5. BASIC FIELD POPULATION
    // =========================================

    function setText(doc, id, value) {

        const element = doc.getElementById(id);

        if (element) {
            element.textContent = value || "";
        }
    }

    function populateBasicFields(doc) {

        const fields = {

            resumeName: resumeData.fullName,
            resumeEmail: resumeData.email,
            resumePhone: resumeData.phone,
            resumeAddress: resumeData.location,
            resumeLocation: resumeData.location,
            resumeLinkedin: resumeData.linkedin,
            resumeGithub: resumeData.github,
            resumePortfolio: resumeData.portfolio,
            resumeBlog: resumeData.blog,
            resumeSummary: resumeData.summary,
            resumeLanguages: resumeData.languages,
            resumeInterests: resumeData.interests,
            resumeOtherInformation: resumeData.otherInformation

        };

        Object.keys(fields).forEach(function (id) {
            setText(doc, id, fields[id]);
        });

        // PHOTO
        const photo = doc.getElementById("resumePhoto");

        if (photo) {

            if (resumeData.profilePhoto) {
                photo.src = resumeData.profilePhoto;
            } else {
                photo.remove();
            }
        }
    }

    // =========================================
    // 6. GENERATE DYNAMIC RESUME SECTIONS
    // =========================================

    function createSection(doc, title, entries, type) {

        if (!entries || !entries.length) return;

        const section = doc.createElement("section");

        section.className = "careerfit-generated-section";
        section.dataset.careerfitGenerated = type;

        const heading = doc.createElement("h2");
        heading.textContent = title;

        section.appendChild(heading);

        entries.forEach(function (entry) {

            const item = doc.createElement("div");
            item.className = "careerfit-generated-entry";

            Object.entries(entry).forEach(function ([key, value]) {

                if (
                    value === "" ||
                    value === null ||
                    value === undefined ||
                    value === false
                ) return;

                const line = doc.createElement("p");

                const label = key
                    .replace(/([A-Z])/g, " $1")
                    .replace(/[_-]/g, " ")
                    .replace(/\b\w/g, function (letter) {
                        return letter.toUpperCase();
                    });

                if (typeof value === "boolean") {
                    line.textContent = label;
                } else {
                    line.textContent = label + ": " + value;
                }

                item.appendChild(line);

            });

            if (item.children.length) {
                section.appendChild(item);
            }

        });

        doc.body.appendChild(section);
    }

    // =========================================
    // 7. SKILLS
    // =========================================

    function populateSkills(doc) {

        const categories = resumeData.skillsByCategory || {};

        const categoryNames = {
            programming: "Programming Languages",
            web: "Web Technologies",
            databases: "Databases",
            frameworks: "Frameworks",
            tools: "Tools",
            soft: "Soft Skills"
        };

        const skillEntries = [];

        Object.keys(categoryNames).forEach(function (category) {

            const skills = categories[category] || [];

            if (skills.length) {

                skillEntries.push({
                    category: categoryNames[category],
                    skills: skills.join(", ")
                });

            }

        });

        // Fallback if only the combined skills array is available.
        if (!skillEntries.length && resumeData.skills?.length) {

            skillEntries.push({
                category: "Skills",
                skills: resumeData.skills.join(", ")
            });

        }

        createSection(doc, "Skills", skillEntries, "skills");
    }

    // =========================================
    // 8. ALL REPEATING SECTIONS
    // =========================================

    function populateAllSections(doc) {

        createSection(
            doc,
            "Education",
            resumeData.education,
            "education"
        );

        populateSkills(doc);

        createSection(
            doc,
            "Projects",
            resumeData.projects,
            "projects"
        );

        createSection(
            doc,
            "Open-Source Contributions",
            resumeData.openSource,
            "openSource"
        );

        createSection(
            doc,
            "Experience",
            resumeData.experience,
            "experience"
        );

        createSection(
            doc,
            "Positions of Responsibility",
            resumeData.responsibilities,
            "responsibilities"
        );

        createSection(
            doc,
            "Certifications",
            resumeData.certifications,
            "certifications"
        );

        createSection(
            doc,
            "Achievements",
            resumeData.achievements,
            "achievements"
        );

        // Additional information
        const additional = [];

        if (resumeData.languages) {
            additional.push({ languages: resumeData.languages });
        }

        if (resumeData.interests) {
            additional.push({ interests: resumeData.interests });
        }

        if (resumeData.otherInformation) {
            additional.push({
                otherInformation: resumeData.otherInformation
            });
        }

        createSection(
            doc,
            "Additional Information",
            additional,
            "additional"
        );
    }

    // =========================================
    // 9. HEADING COLOUR
    // =========================================

    function applyHeadingColour(doc) {

        if (!colorTemplates.includes(Number(selectedTemplate))) {
            return;
        }

        let style = doc.getElementById("careerFitHeadingColor");

        if (!style) {

            style = doc.createElement("style");
            style.id = "careerFitHeadingColor";

            doc.head.appendChild(style);
        }

        style.textContent = `
            h1,
            h2,
            h3,
            .section-title,
            .heading,
            .resume-heading {
                color: ${selectedColor} !important;
            }
        `;
    }

    // =========================================
    // 10. POPULATE TEMPLATE
    // =========================================

    function populateTemplateDocument(doc) {

        populateBasicFields(doc);

        populateAllSections(doc);

        applyHeadingColour(doc);
    }

    // =========================================
    // 11. LOAD TEMPLATE WITH ORIGINAL CSS
    // =========================================

    function loadTemplateIntoFrame(frame) {

        return new Promise(function (resolve, reject) {

            if (!selectedTemplate || !frame) {
                reject(new Error("Template or preview frame is missing."));
                return;
            }

            frame.onload = async function () {

                try {

                    const doc = frame.contentDocument;

                    if (!doc || !doc.body || !doc.head) {
                        throw new Error("Template could not be accessed.");
                    }

                    populateTemplateDocument(doc);

                    if (doc.fonts && doc.fonts.ready) {
                        await doc.fonts.ready;
                    }

                    await Promise.all(
                        Array.from(doc.images).map(function (img) {

                            if (img.complete) {
                                return Promise.resolve();
                            }

                            return new Promise(function (resolveImage) {
                                img.onload = resolveImage;
                                img.onerror = resolveImage;
                            });

                        })
                    );

                    resolve();

                } catch (error) {
                    reject(error);
                }
            };

            frame.onerror = function () {
                reject(new Error("Template file could not be loaded."));
            };

            frame.src = getTemplatePath() + "?v=" + Date.now();

        });
    }

    // =========================================
    // 12. SELECT TEMPLATE
    // =========================================

    templateButtons.forEach(function (button) {

        button.addEventListener("click", function () {

            selectedTemplate = Number(button.dataset.template);

            if (colorTemplates.includes(selectedTemplate)) {
                showSection(colorSection);
            } else {
                showPreview();
            }

        });

    });

    // =========================================
    // 13. SELECT COLOUR
    // =========================================

    const correctedColors = {
        burgundy: "#800020",
        wine: "#5B2333",
        "deep purple": "#4B0082"
    };

    selectedColor =
        sessionStorage.getItem("careerFitSelectedColor") || "#244A73";

    colorButtons.forEach(function (button) {

        const name = button.textContent.trim().toLowerCase();

        const buttonColor =
            correctedColors[name] || button.dataset.color;

        // Restore previously selected colour
        if (buttonColor === selectedColor) {
            button.classList.add("active");
        }

        button.addEventListener("click", function () {

            selectedColor = buttonColor;

            colorButtons.forEach(function (item) {
                item.classList.remove("active");
            });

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

    // =========================================
    // 14. COLOUR PREVIEW AND CONFIRM
    // =========================================

    if (previewColorButton) {

        previewColorButton.addEventListener("click", function () {

            if (colorPreviewHeading) {
                colorPreviewHeading.style.color = selectedColor;
            }

        });

    }

    if (confirmColorButton) {

        confirmColorButton.addEventListener("click", function () {
            showPreview();
        });

    }

    // =========================================
    // 15. RESUME PREVIEW
    // =========================================

    async function showPreview() {

        showProcessing();

        try {

            await loadTemplateIntoFrame(resumeFrame);
            await waitForLoading();

            showSection(previewSection);

        } catch (error) {

            console.error("Preview error:", error);

            alert("Unable to display your resume. Please check the template files.");

        } finally {

            hideProcessing();

        }
    }

    if (previewResumeButton) {
        previewResumeButton.addEventListener("click", showPreview);
    }

    // =========================================
    // 16. CONFIRM AND SHOW FINAL RESUME
    // =========================================

    if (confirmButton) {

        confirmButton.addEventListener("click", async function () {

            showProcessing();

            try {

                await loadTemplateIntoFrame(finalFrame);
                await waitForLoading();

                showSection(finalSection);

            } catch (error) {

                console.error("Final resume error:", error);

                alert("Unable to prepare your final resume.");

            } finally {

                hideProcessing();

            }

        });
    }

    // =========================================
    // 17. BACK BUTTONS
    // =========================================

    document.addEventListener("click", function (event) {

        const button = event.target.closest(
            "button, a, [role='button']"
        );

        if (!button) return;

        const text = button.textContent.trim().toLowerCase();

        if (
            text === "back" ||
            text === "back to template" ||
            text === "back to templates"
        ) {

            event.preventDefault();
            showSection(templateSection);
        }

    });

    // =========================================
// BACK TO ENTER DETAILS
// =========================================

const backToDetails = document.getElementById("backToDetails");

if (backToDetails) {
    backToDetails.addEventListener("click", function () {
        window.location.href = "create_resume.html";
    });
}

    // =========================================
    // 18. DOWNLOAD PDF
    // =========================================

    if (downloadButton) {

        downloadButton.addEventListener("click", function () {

            const doc = finalFrame.contentDocument;

            if (!doc || !doc.body) {
                alert("Please confirm your resume before downloading.");
                return;
            }

            if (typeof html2pdf === "undefined") {
                alert("PDF download library could not be loaded.");
                return;
            }

            const options = {

                margin: 0,

                filename: "CareerFit_Resume.pdf",

                image: {
                    type: "jpeg",
                    quality: 0.98
                },

                html2canvas: {
                    scale: 2,
                    useCORS: true
                },

                jsPDF: {
                    unit: "mm",
                    format: "a4",
                    orientation: "portrait"
                }

            };

            html2pdf()
                .set(options)
                .from(doc.body)
                .save();

        });
    }

    // =========================================
    // 19. INITIAL SCREEN
    // =========================================

    showSection(templateSection);

});