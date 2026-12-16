document.addEventListener("DOMContentLoaded", function () {

    const continueButton = document.getElementById("continueButton");

    // --------------------------------
    // ADD REPEATING ENTRIES
    // --------------------------------

    const repeatSections = [
        {
            container: "educationEntries",
            title: "Education Entry"
        },
        {
            container: "projectEntries",
            title: "Project Entry"
        },
        {
            container: "openSourceEntries",
            title: "Open-Source Contribution"
        },
        {
            container: "experienceEntries",
            title: "Experience Entry"
        },
        {
            container: "responsibilityEntries",
            title: "Position Entry"
        },
        {
            container: "certificationEntries",
            title: "Certification Entry"
        },
        {
            container: "achievementEntries",
            title: "Achievement Entry"
        }
    ];

    repeatSections.forEach(function (section) {

        const container = document.getElementById(section.container);

        if (!container) return;

        const addButton = container.querySelector(".add-button");

        if (!addButton) return;

        addButton.addEventListener("click", function () {

            const originalEntry = container.querySelector(".entry-card");

            const newEntry = originalEntry.cloneNode(true);

            // Clear all fields in the copied entry
            newEntry.querySelectorAll("input, textarea, select").forEach(function (field) {
                field.value = "";
            });

            // Update entry heading
            const entries = container.querySelectorAll(".entry-card");
            const entryNumber = entries.length + 1;

            const heading = newEntry.querySelector(".entry-heading");

            if (heading) {
                heading.textContent = section.title + " " + entryNumber;
            }

            // Add remove button
            const removeButton = document.createElement("button");

            removeButton.type = "button";
            removeButton.className = "remove-entry-button";
            removeButton.textContent = "Remove Entry";

            removeButton.addEventListener("click", function () {
                newEntry.remove();
                updateEntryNumbers(container, section.title);
            });

            newEntry.appendChild(removeButton);

            container.insertBefore(newEntry, addButton);

        });

    });

    function updateEntryNumbers(container, title) {

        const entries = container.querySelectorAll(".entry-card");

        entries.forEach(function (entry, index) {

            const heading = entry.querySelector(".entry-heading");

            if (heading) {
                heading.textContent = title + " " + (index + 1);
            }

        });

    }

    // --------------------------------
    // SKILL SELECTION
    // --------------------------------

    const selectedSkills = new Set();

    const skillButtons = document.querySelectorAll(".skill-chip");

    const selectedSkillsContainer = document.getElementById("selectedSkills");

    skillButtons.forEach(function (button) {

        button.addEventListener("click", function () {

            const skill = button.textContent.trim();

            if (selectedSkills.has(skill)) {

                selectedSkills.delete(skill);
                button.classList.remove("selected");

            } else {

                selectedSkills.add(skill);
                button.classList.add("selected");

            }

            displaySelectedSkills();

        });

    });

    const addCustomSkillButton = document.getElementById("addCustomSkill");

    const customSkillInput = document.getElementById("customSkill");

    if (addCustomSkillButton && customSkillInput) {

        addCustomSkillButton.addEventListener("click", function () {

            const skill = customSkillInput.value.trim();

            if (!skill) return;

            selectedSkills.add(skill);

            customSkillInput.value = "";

            displaySelectedSkills();

        });

    }

    function displaySelectedSkills() {

        selectedSkillsContainer.innerHTML = "";

        if (selectedSkills.size === 0) {

            selectedSkillsContainer.innerHTML =
                '<p class="skills-placeholder">Choose the skills you want to include in your resume.</p>';

            return;

        }

        selectedSkills.forEach(function (skill) {

            const tag = document.createElement("span");

            tag.className = "selected-skill-tag";
            tag.textContent = skill;

            const removeButton = document.createElement("button");

            removeButton.type = "button";
            removeButton.className = "remove-skill";
            removeButton.textContent = "×";

            removeButton.addEventListener("click", function () {

                selectedSkills.delete(skill);

                skillButtons.forEach(function (button) {
                    if (button.textContent.trim() === skill) {
                        button.classList.remove("selected");
                    }
                });

                displaySelectedSkills();

            });

            tag.appendChild(removeButton);
            selectedSkillsContainer.appendChild(tag);

        });

    }
    // --------------------------------
    // COLLECT REPEATING ENTRY DATA
    // --------------------------------

    function collectEntries(containerId) {

        const container = document.getElementById(containerId);

        if (!container) return [];

        const entries = container.querySelectorAll(".entry-card");

        return Array.from(entries).map(function (entry) {

            const data = {};

            entry.querySelectorAll("input[name], textarea[name], select[name]").forEach(function (field) {

                const key = field.name.replace(/\[\]$/, "");

                data[key] = field.value.trim();

            });

            return data;

        }).filter(function (entry) {

            return Object.values(entry).some(function (value) {
                return value !== "";
            });

        });

    }

    // --------------------------------
    // COLLECT ALL RESUME INFORMATION
    // --------------------------------

    function collectResumeData() {

        const data = {};

        // Personal details and other single fields
        const singleFields = [
            "fullName",
            "email",
            "phone",
            "location",
            "linkedin",
            "github",
            "portfolio",
            "blog",
            "summary",
            "languages",
            "interests",
            "otherInformation"
        ];

        singleFields.forEach(function (name) {

            const field = document.querySelector('[name="' + name + '"]');

            data[name] = field ? field.value.trim() : "";

        });

        // Repeating sections
        data.education = collectEntries("educationEntries");
        data.projects = collectEntries("projectEntries");
        data.openSource = collectEntries("openSourceEntries");
        data.experience = collectEntries("experienceEntries");
        data.responsibilities = collectEntries("responsibilityEntries");
        data.certifications = collectEntries("certificationEntries");
        data.achievements = collectEntries("achievementEntries");

        // Skills
        data.skills = Array.from(selectedSkills);

        return data;

    }

    // --------------------------------
    // PROFILE PHOTO
    // --------------------------------

    function readProfilePhoto() {

        return new Promise(function (resolve) {

            const photoInput = document.getElementById("profilePhoto");

            if (!photoInput || !photoInput.files.length) {
                resolve("");
                return;
            }

            const file = photoInput.files[0];

            const reader = new FileReader();

            reader.onload = function () {
                resolve(reader.result);
            };

            reader.onerror = function () {
                resolve("");
            };

            reader.readAsDataURL(file);

        });

    }

    // --------------------------------
    // CONTINUE TO TEMPLATES
    // --------------------------------

    continueButton.addEventListener("click", async function () {

        // Validate required fields
        const requiredFields = document.querySelectorAll(
            'input[required], select[required], textarea[required]'
        );

        let isValid = true;

        requiredFields.forEach(function (field) {

            if (!field.checkValidity()) {
                field.reportValidity();
                isValid = false;
            }

        });

        if (!isValid) return;

        continueButton.disabled = true;
        continueButton.textContent = "Preparing Your Resume...";

        try {

            const resumeData = collectResumeData();

            resumeData.profilePhoto = await readProfilePhoto();

            sessionStorage.setItem(
                "careerFitResumeData",
                JSON.stringify(resumeData)
            );

            window.location.href = "templates.html";

        } catch (error) {

            alert("Unable to prepare your resume. Please try again.");

            continueButton.disabled = false;
            continueButton.innerHTML =
                '✦ Continue to Templates <span>→</span>';

        }

    });

});

// --------------------------------
// DISPLAY UPLOADED PROFILE PHOTO
// --------------------------------

const profilePhoto = document.getElementById("profilePhoto");
const photoPreview = document.getElementById("photoPreview");

if (profilePhoto && photoPreview) {

    profilePhoto.addEventListener("change", function () {

        const file = this.files[0];

        if (file) {

            if (!file.type.startsWith("image/")) {
                alert("Please select a valid image file.");
                this.value = "";
                photoPreview.src = "";
                photoPreview.style.display = "none";
                return;
            }

            const reader = new FileReader();

            reader.onload = function (event) {
                photoPreview.src = event.target.result;
                photoPreview.style.display = "block";
                photoPreview.hidden = false;
            };

            reader.readAsDataURL(file);

        }

    });
    // ---------------------------------
// 1. DISPLAY LOGGED-IN USERNAME
// ---------------------------------

const loggedInUser = JSON.parse(localStorage.getItem("loggedInUser") || "null");

const userName = document.getElementById("userName");

if (loggedInUser && userName) {
    userName.textContent = loggedInUser.fullname || "";
}


// ---------------------------------
// 2. HOME BUTTON
// ---------------------------------

// Home is an ordinary link to ../index.html.
// It does not clear the login information.


// ---------------------------------
// 3. LOGOUT BUTTON
// ---------------------------------

const resumeLogout = document.getElementById("resumeLogout");

if (resumeLogout) {
    resumeLogout.addEventListener("click", function () {

        localStorage.removeItem("loggedInUser");

        window.location.href = "../index.html";

    });
}


// ---------------------------------
// 4. PROGRESS TRACKER
// ---------------------------------

const progressSections = document.querySelectorAll("[data-progress-section]");

const progressBar = document.getElementById("progressBar");
const progressCount = document.getElementById("progressCount");
const progressPercentage = document.getElementById("progressPercentage");


function updateProgress() {

    let completedSections = 0;

    progressSections.forEach(function(section) {

        const fields = section.querySelectorAll(
            "input:not([type='file']), select, textarea"
        );

        const hasEnteredValue = Array.from(fields).some(function(field) {
            return field.value.trim() !== "";
        });

        const hasSelectedSkill = section.querySelector(".skill-chip.selected");

        if (hasEnteredValue || hasSelectedSkill) {
            completedSections++;
        }

    });

    const totalSections = progressSections.length;

    const percentage = totalSections > 0
        ? Math.round((completedSections / totalSections) * 100)
        : 0;

    if (progressBar) {
        progressBar.style.width = percentage + "%";
    }

    if (progressCount) {
        progressCount.textContent = completedSections + " / " + totalSections + " Sections";
    }

    if (progressPercentage) {
        progressPercentage.textContent = percentage + "%";
    }

}


// Update when the user types or changes a field
document.addEventListener("input", updateProgress);
document.addEventListener("change", updateProgress);

// Update when a skill is selected or an entry is added
document.addEventListener("click", updateProgress);


// Detect dynamically added or changed section content
const progressObserver = new MutationObserver(updateProgress);

progressSections.forEach(function(section) {

    progressObserver.observe(section, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class"]
    });

});


// Initial progress calculation
updateProgress();

}
