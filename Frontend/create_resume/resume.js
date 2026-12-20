document.addEventListener("DOMContentLoaded", function () {

    const templateSection = document.getElementById("templateSection");
    const colorSection = document.getElementById("colorSection");
    const previewSection = document.getElementById("previewSection");
    const finalSection = document.getElementById("finalSection");

    const resumeFrame = document.getElementById("resumeFrame");
    const finalFrame = document.getElementById("finalFrame");
    const processingModal = document.getElementById("processingModal");

    const colorTemplates = [1, 2, 3];

    let selectedTemplate = null;
    let selectedColor = "#5319AA";
    let selectedHTML = "";

    // Read saved resume information
    let resumeData = {};

    try {
        const savedData = sessionStorage.getItem("careerFitResumeData");

        if (!savedData) {
            alert("Your resume details were not found. Please complete the resume form first.");
            window.location.href = "create_resume.html";
            return;
        }

        resumeData = JSON.parse(savedData);

    } catch (error) {
        console.error("Resume data error:", error);
        alert("Unable to read your saved resume details.");
        return;
    }

    // Show one section at a time
    function showSection(section) {

        [
            templateSection,
            colorSection,
            previewSection,
            finalSection
        ].forEach(item => item.classList.add("hidden"));

        section.classList.remove("hidden");

        window.scrollTo(0, 0);
    }

    // Safely insert text
    function setText(doc, id, value) {
        const element = doc.getElementById(id);

        if (element) {
            element.textContent = value || "";
        }
    }

    // Insert image
    function setPhoto(doc) {

        const photo = doc.getElementById("resumePhoto");

        if (!photo) return;

        if (resumeData.profilePhoto) {
            photo.src = resumeData.profilePhoto;
        } else {
            photo.remove();
        }
    }

    // Fill sample details in the selected template
    function fillTemplate(html) {

        const doc = new DOMParser().parseFromString(html, "text/html");

        const fields = {
            resumeName: resumeData.fullName,
            resumeEmail: resumeData.email,
            resumePhone: resumeData.phone,
            resumeAddress: resumeData.address,
            resumeLinkedin: resumeData.linkedin,
            resumeGithub: resumeData.github,
            resumePortfolio: resumeData.portfolio,
            resumeSummary: resumeData.summary,
            resumeLanguages: resumeData.languages,
            resumeInterests: resumeData.interests
        };

        Object.entries(fields).forEach(([id, value]) => {
            setText(doc, id, value);
        });

        setPhoto(doc);

        // Add heading colour for T1, T2 and T3
        if (colorTemplates.includes(selectedTemplate)) {

            const style = doc.createElement("style");

            style.textContent = `
                h1, h2, h3, h4,
                .section-title,
                .heading,
                .resume-heading {
                    color: ${selectedColor} !important;
                }
            `;

            doc.head.appendChild(style);
        }

        return "<!DOCTYPE html>\n" + doc.documentElement.outerHTML;
    }

    // Load the selected HTML template
    async function getTemplateHTML() {

        const path = `./templates/template ${selectedTemplate}.html`;

        const response = await fetch(path);

        if (!response.ok) {
            throw new Error(`${path} could not be found. Check its filename and location.`);
        }

        const html = await response.text();

        if (!html.trim()) {
            throw new Error(`${path} is empty.`);
        }

        return fillTemplate(html);
    }

    // Show actual resume
    async function showPreview() {

        processingModal.classList.remove("hidden");

        try {

            selectedHTML = await getTemplateHTML();

            resumeFrame.srcdoc = selectedHTML;

            showSection(previewSection);

        } catch (error) {

            console.error("Resume preparation error:", error);

            alert("Unable to prepare your resume: " + error.message);

        } finally {

            processingModal.classList.add("hidden");

        }
    }

    // Select template
    document.querySelectorAll(".select-btn").forEach(button => {

        button.addEventListener("click", function () {

            selectedTemplate = Number(this.dataset.template);
            selectedColor = "#5319AA";

            document.querySelectorAll(".color-option").forEach(option => {
                option.classList.remove("active");
            });

            if (colorTemplates.includes(selectedTemplate)) {
                showSection(colorSection);
            } else {
                showPreview();
            }

        });

    });

    // Select colour
    document.querySelectorAll(".color-option").forEach(button => {

        button.addEventListener("click", function () {

            selectedColor = this.dataset.color;

            document.querySelectorAll(".color-option").forEach(option => {
                option.classList.remove("active");
            });

            this.classList.add("active");

        });

    });

    // Preview resume
    document.getElementById("previewResumeButton")
        .addEventListener("click", showPreview);

    // Back to templates
    document.getElementById("backToTemplatesButton")
        .addEventListener("click", function () {
            showSection(templateSection);
        });

    // Back from preview
    document.getElementById("backButton")
        .addEventListener("click", function () {

            if (colorTemplates.includes(selectedTemplate)) {
                showSection(colorSection);
            } else {
                showSection(templateSection);
            }

        });

    // Confirm resume
    document.getElementById("confirmButton")
        .addEventListener("click", function () {

            finalFrame.srcdoc = selectedHTML;

            showSection(finalSection);

        });

    // Download PDF
    document.getElementById("downloadButton")
        .addEventListener("click", async function () {

            try {

                if (typeof html2pdf === "undefined") {
                    throw new Error("PDF library did not load. Check your internet connection.");
                }

                const doc = finalFrame.contentDocument;

                if (!doc || !doc.body) {
                    throw new Error("Resume preview is not ready.");
                }

                await html2pdf()
                    .set({
                        margin: 0,
                        filename: "CareerFit-Resume.pdf",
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
                    })
                    .from(doc.body)
                    .save();

            } catch (error) {

                console.error("PDF download error:", error);
                alert(error.message);

            }

        });

    showSection(templateSection);

});