document.addEventListener("DOMContentLoaded", function () {

    // =========================================
    // 1. ADD REPEATING ENTRIES
    // =========================================

    const repeatSections = [
        { container: "educationEntries", title: "Education Entry", button: "addEducation" },
        { container: "projectEntries", title: "Project Entry", button: "addProject" },
        { container: "openSourceEntries", title: "Open-Source Contribution", button: "addOpenSource" },
        { container: "experienceEntries", title: "Experience Entry", button: "addExperience" },
        { container: "responsibilityEntries", title: "Position Entry", button: "addResponsibility" },
        { container: "certificationEntries", title: "Certification Entry", button: "addCertification" },
        { container: "achievementEntries", title: "Achievement Entry", button: "addAchievement" }
    ];

    repeatSections.forEach(function (section) {

        const container = document.getElementById(section.container);

        if (!container) return;

        const addButton =
            document.getElementById(section.button) ||
            container.querySelector(".add-button");

        if (!addButton) return;

        addButton.type = "button";

        addButton.addEventListener("click", function (event) {

            event.preventDefault();

            const originalEntry = container.querySelector(".entry-card");

            if (!originalEntry) {
                console.warn("Entry card not found:", section.container);
                return;
            }

            const newEntry = originalEntry.cloneNode(true);

            newEntry.querySelectorAll("input, textarea, select").forEach(function (field) {

                if (field.type === "checkbox" || field.type === "radio") {
                    field.checked = false;
                } else {
                    field.value = "";
                }

            });

            newEntry.querySelectorAll(".selected").forEach(function (element) {
                element.classList.remove("selected");
            });

            const entries = container.querySelectorAll(".entry-card");
            const heading = newEntry.querySelector(".entry-heading");

            if (heading) {
                heading.textContent = section.title + " " + (entries.length + 1);
            }

            const removeButton = document.createElement("button");

            removeButton.type = "button";
            removeButton.className = "remove-entry-button";
            removeButton.textContent = "Remove Entry";

            removeButton.addEventListener("click", function () {
                newEntry.remove();
                updateEntryNumbers(container, section.title);
                updateProgress();
            });

            newEntry.appendChild(removeButton);

            if (addButton.parentElement === container) {
                container.insertBefore(newEntry, addButton);
            } else {
                container.appendChild(newEntry);
            }

            updateProgress();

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


    // =========================================
    // 2. SIX SKILL CATEGORIES
    // =========================================

    const skillCategories = {
        programming: [],
        web: [],
        databases: [],
        frameworks: [],
        tools: [],
        soft: [],
        other: []
    };

    const selectedSkillsContainer =
        document.getElementById("selectedSkills");


    function isSkillSelected(category, skill) {

        if (!skillCategories[category]) return false;

        return skillCategories[category].some(function (item) {
            return item.toLowerCase() === skill.toLowerCase();
        });

    }


    function addSkill(category, skill) {

        skill = skill.trim();

        if (!skill || !skillCategories[category]) return;

        if (isSkillSelected(category, skill)) return;

        skillCategories[category].push(skill);

        displaySelectedSkills();

    }


    function removeSkill(category, skill) {

        if (!skillCategories[category]) return;

        skillCategories[category] =
            skillCategories[category].filter(function (item) {
                return item !== skill;
            });

        document.querySelectorAll(".skill-chip").forEach(function (button) {

            const categoryContainer =
                button.closest("[data-skill-category]");

            if (
                categoryContainer &&
                categoryContainer.dataset.skillCategory === category &&
                button.textContent.trim().toLowerCase() === skill.toLowerCase()
            ) {
                button.classList.remove("selected");
            }

        });

        displaySelectedSkills();

    }


    // Handle predefined and custom skill buttons
    document.addEventListener("click", function (event) {

        const button = event.target.closest(".skill-chip");

        if (!button) return;

        const categoryContainer =
            button.closest("[data-skill-category]");

        if (!categoryContainer) return;

        const category = categoryContainer.dataset.skillCategory;
        const skill = button.textContent.trim();

        if (!skillCategories[category]) return;

        if (isSkillSelected(category, skill)) {

            removeSkill(category, skill);

        } else {

            addSkill(category, skill);
            button.classList.add("selected");

        }

    });


    // =========================================
    // 3. CUSTOM SKILLS
    // =========================================

    const customSkillInputs = [
        { category: "programming", input: "programmingSkill", button: "addProgrammingSkill" },
        { category: "web", input: "webSkill", button: "addWebSkill" },
        { category: "databases", input: "databaseSkill", button: "addDatabaseSkill" },
        { category: "frameworks", input: "frameworkSkill", button: "addFrameworkSkill" },
        { category: "tools", input: "toolsSkill", button: "addToolsSkill" },
        { category: "soft", input: "softSkill", button: "addSoftSkill" },
        { category: "other", input: "otherSkill", button: "addOtherSkill" }
    ];


    customSkillInputs.forEach(function (item) {

        const input = document.getElementById(item.input);
        const button = document.getElementById(item.button);

        if (!input || !button) return;

        button.type = "button";

        function addCustomSkill() {

            const skill = input.value.trim();

            if (!skill) {
                input.focus();
                return;
            }

            const categoryContainer =
                input.closest(".skill-category");

            const skillOptions = categoryContainer
                ? categoryContainer.querySelector(".skill-options")
                : null;

            if (!skillOptions) return;

            const alreadyExists = Array.from(
                skillOptions.querySelectorAll(".skill-chip")
            ).some(function (chip) {
                return chip.textContent.trim().toLowerCase() === skill.toLowerCase();
            });

            if (alreadyExists) {
                alert("This skill is already available in this category.");
                input.value = "";
                return;
            }

            const newSkillButton = document.createElement("button");

            newSkillButton.type = "button";
            newSkillButton.className = "skill-chip";
            newSkillButton.textContent = skill;

            skillOptions.appendChild(newSkillButton);

            addSkill(item.category, skill);
            newSkillButton.classList.add("selected");

            input.value = "";
            input.focus();

        }

        button.addEventListener("click", addCustomSkill);

        input.addEventListener("keydown", function (event) {

            if (event.key === "Enter") {
                event.preventDefault();
                addCustomSkill();
            }

        });

    });


    // =========================================
    // 4. DISPLAY SELECTED SKILLS
    // =========================================

    function displaySelectedSkills() {

        if (!selectedSkillsContainer) return;

        selectedSkillsContainer.innerHTML = "";

        const allSkills = Object.values(skillCategories).flat();

        if (allSkills.length === 0) {

            selectedSkillsContainer.innerHTML =
                '<p class="skills-placeholder">Choose the skills you want to include in your resume.</p>';

            return;
        }

        Object.keys(skillCategories).forEach(function (category) {

            skillCategories[category].forEach(function (skill) {

                const tag = document.createElement("span");

                tag.className = "selected-skill-tag";
                tag.textContent = skill;

                const removeButton = document.createElement("button");

                removeButton.type = "button";
                removeButton.className = "remove-skill";
                removeButton.textContent = "×";
                removeButton.title = "Remove " + skill;

                removeButton.addEventListener("click", function () {
                    removeSkill(category, skill);
                });

                tag.appendChild(removeButton);

                selectedSkillsContainer.appendChild(tag);

            });

        });

    }


    // =========================================
    // 5. COLLECT REPEATING ENTRY DATA
    // =========================================

    function collectEntries(containerId) {

        const container = document.getElementById(containerId);

        if (!container) return [];

        const entries = container.querySelectorAll(".entry-card");

        return Array.from(entries).map(function (entry) {

            const data = {};

            entry.querySelectorAll(
                "input[name], textarea[name], select[name]"
            ).forEach(function (field) {

                const key = field.name.replace(/\[\]$/, "");

                if (field.type === "checkbox") {

                    data[key] = field.checked;

                } else if (field.type === "radio") {

                    if (field.checked) {
                        data[key] = field.value;
                    }

                } else {

                    data[key] = field.value.trim();

                }

            });

            return data;

        }).filter(function (entry) {

            return Object.values(entry).some(function (value) {
                return value !== "" && value !== false;
            });

        });

    }

     // =========================================
    // 6. COLLECT ALL RESUME INFORMATION
    // =========================================

    function collectResumeData() {

        const data = {};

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

            const field =
                document.querySelector('[name="' + name + '"]');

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


        // EXACTLY SIX SKILL CATEGORIES
        // No technical category
        // No other category

        data.skillsByCategory = {
            programming: [...skillCategories.programming],
            web: [...skillCategories.web],
            databases: [...skillCategories.databases],
            frameworks: [...skillCategories.frameworks],
            tools: [...skillCategories.tools],
            soft: [...skillCategories.soft]
        };
        data.otherSkills = [...skillCategories.other];
        data.skillsByCategory.other = [...skillCategories.other];
        data.skills = Object.values(skillCategories).flat();

        return data;

    }


    // =========================================
    // 7. PROFILE PHOTO
    // =========================================

    function readProfilePhoto() {

    return new Promise(function (resolve) {

        const photoInput =
            document.getElementById("profilePhoto");

        // If no new photo is selected, preserve the previous photo.
        if (!photoInput || !photoInput.files.length) {

            let savedData = {};

            try {
                savedData = JSON.parse(
                    sessionStorage.getItem("careerFitResumeData") || "{}"
                );
            } catch (error) {
                console.error(error);
            }

            resolve(savedData.profilePhoto || "");
            return;
        }

        const file = photoInput.files[0];

        if (!file.type.startsWith("image/")) {
            alert("Please select a valid image file.");
            resolve("");
            return;
        }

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

    // =========================================
// RESTORE PREVIOUSLY SAVED RESUME DETAILS
// =========================================

function restoreResumeData() {

    let savedData = {};

    try {
        savedData = JSON.parse(
            sessionStorage.getItem("careerFitResumeData") || "{}"
        );
    } catch (error) {
        console.error("Unable to restore resume data:", error);
        return;
    }

    // Restore personal and additional information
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

        const field = document.querySelector(
            '[name="' + name + '"]'
        );

        if (field && savedData[name] !== undefined) {
            field.value = savedData[name];
        }

    });

    // Restore repeating entries
    const repeatingSections = [
        { container: "educationEntries", data: "education" },
        { container: "projectEntries", data: "projects" },
        { container: "openSourceEntries", data: "openSource" },
        { container: "experienceEntries", data: "experience" },
        { container: "responsibilityEntries", data: "responsibilities" },
        { container: "certificationEntries", data: "certifications" },
        { container: "achievementEntries", data: "achievements" }
    ];

    repeatingSections.forEach(function (section) {

        const container = document.getElementById(section.container);
        const entries = savedData[section.data];

        if (!container || !Array.isArray(entries) || !entries.length) {
            return;
        }

        const addButton =
            document.getElementById(
                section.container.replace("Entries", "")
            );

        const firstEntry = container.querySelector(".entry-card");

        if (!firstEntry) return;

        // Remove extra existing cards before restoring
        const existingEntries = container.querySelectorAll(".entry-card");

        existingEntries.forEach(function (entry, index) {
            if (index > 0) entry.remove();
        });

        entries.forEach(function (entryData, index) {

            let entryCard;

            if (index === 0) {
                entryCard = firstEntry;
            } else {
                entryCard = firstEntry.cloneNode(true);

                entryCard.querySelectorAll(
                    "input, textarea, select"
                ).forEach(function (field) {
                    if (field.type === "checkbox" ||
                        field.type === "radio") {
                        field.checked = false;
                    } else {
                        field.value = "";
                    }
                });

                container.appendChild(entryCard);
            }

            entryCard.querySelectorAll(
                "input[name], textarea[name], select[name]"
            ).forEach(function (field) {

                const key = field.name.replace(/\[\]$/, "");

                if (entryData[key] === undefined) return;

                if (field.type === "checkbox") {
                    field.checked = Boolean(entryData[key]);
                } else if (field.type === "radio") {
                    field.checked = field.value === entryData[key];
                } else {
                    field.value = entryData[key];
                }

            });

        });

    });

    // Restore selected skills
    const savedSkills = savedData.skillsByCategory || {};

    Object.keys(skillCategories).forEach(function (category) {

        skillCategories[category] = Array.isArray(savedSkills[category])
            ? [...savedSkills[category]]
            : [];

        const categoryContainer = document.querySelector(
            '[data-skill-category="' + category + '"]'
        );

        if (!categoryContainer) return;

        const options = categoryContainer.querySelector(".skill-options");

        if (!options) return;

        skillCategories[category].forEach(function (skill) {

            let button = Array.from(
                options.querySelectorAll(".skill-chip")
            ).find(function (item) {
                return item.textContent.trim().toLowerCase() ===
                    skill.toLowerCase();
            });

            if (!button) {
                button = document.createElement("button");
                button.type = "button";
                button.className = "skill-chip";
                button.textContent = skill;
                options.appendChild(button);
            }

            button.classList.add("selected");

        });

    });

    displaySelectedSkills();

    // Restore profile photo preview
    if (savedData.profilePhoto) {

        const photoPreview = document.getElementById("photoPreview");

        if (photoPreview) {
            photoPreview.src = savedData.profilePhoto;
            photoPreview.style.display = "block";
            photoPreview.hidden = false;
        }

    }

    updateProgress();

}

    // =========================================
    // 8. CONTINUE TO TEMPLATES
    // =========================================

    const continueButton =
        document.getElementById("continueButton");

    if (continueButton) {

        continueButton.addEventListener("click", async function (event) {

            event.preventDefault();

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

                const savedData =
                    sessionStorage.getItem("careerFitResumeData");

                if (!savedData) {
                    throw new Error("Resume data was not saved.");
                }

                JSON.parse(savedData);

                window.location.href = "resume.html";

            } catch (error) {

                console.error("Resume saving error:", error);

                alert("Resume Error: " + error.message);

                continueButton.disabled = false;

                continueButton.innerHTML =
                    '✦ Continue to Templates <span>→</span>';

            }

        });

    }


    // =========================================
    // 9. DISPLAY LOGGED-IN USERNAME
    // =========================================

    let loggedInUser = null;

    try {

        loggedInUser = JSON.parse(
            localStorage.getItem("loggedInUser") || "null"
        );

    } catch (error) {

        console.error("Unable to read logged-in user:", error);

    }

    const userName = document.getElementById("userName");

    if (loggedInUser && userName) {
        userName.textContent = loggedInUser.fullname || "";
    }


    // =========================================
    // 10. LOGOUT BUTTON
    // =========================================

    const resumeLogout =
        document.getElementById("resumeLogout");

    if (resumeLogout) {

        resumeLogout.addEventListener("click", function () {

            localStorage.removeItem("loggedInUser");

            window.location.href = "../index.html";

        });

    }


    // =========================================
    // 11. PROGRESS TRACKER
    // =========================================

    const progressSections = document.querySelectorAll(
        "[data-progress-section]"
    );

    const progressBar =
        document.getElementById("progressBar");

    const progressCount =
        document.getElementById("progressCount");

    const progressPercentage =
        document.getElementById("progressPercentage");


    function updateProgress() {

        let completedSections = 0;

        progressSections.forEach(function (section) {

            const fields = section.querySelectorAll(
                "input:not([type='file']), select, textarea"
            );

            const hasEnteredValue =
                Array.from(fields).some(function (field) {

                    if (field.type === "checkbox" || field.type === "radio") {
                        return field.checked;
                    }

                    return field.value.trim() !== "";

                });

            const hasSelectedSkill =
                section.querySelector(".skill-chip.selected");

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
            progressCount.textContent =
                completedSections + " / " + totalSections + " Sections";
        }

        if (progressPercentage) {
            progressPercentage.textContent = percentage + "%";
        }

    }


    document.addEventListener("input", updateProgress);

    document.addEventListener("change", updateProgress);

    document.addEventListener("click", updateProgress);


    const progressObserver = new MutationObserver(updateProgress);

    progressSections.forEach(function (section) {

        progressObserver.observe(section, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["class"]
        });

    });

    updateProgress();


    // =========================================
    // 12. DISPLAY / VALIDATE / REMOVE PROFILE PHOTO
    // The button is placed OUTSIDE the wrapping label to prevent the file picker
    // from opening when the user clicks Remove Photo.
    const profilePhoto = document.getElementById("profilePhoto");
    const photoPreview = document.getElementById("photoPreview");

    if (profilePhoto && photoPreview) {
        const photoLabel = profilePhoto.closest("label") || profilePhoto.parentElement;
        let caution = document.getElementById("profilePhotoCaution");
        if (!caution) {
            caution = document.createElement("small");
            caution.id = "profilePhotoCaution";
            caution.textContent = "Supported formats: JPG, JPEG and PNG. Maximum file size: 2 MB.";
            caution.style.cssText = "display:block; margin-top:6px;";
            profilePhoto.insertAdjacentElement("afterend", caution);
        }

        let removePhotoButton = document.getElementById("removeProfilePhotoButton");
        if (!removePhotoButton) {
            removePhotoButton = document.createElement("button");
            removePhotoButton.id = "removeProfilePhotoButton";
            removePhotoButton.type = "button";
            removePhotoButton.textContent = "Remove Photo";
            removePhotoButton.className = "remove-photo-button";
            removePhotoButton.style.cssText = "display:none; margin:10px 0 0; padding:9px 16px; border:1px solid #b42318; border-radius:8px; background:#fff; color:#b42318; font-weight:600; cursor:pointer;";
            if (photoLabel) photoLabel.insertAdjacentElement("afterend", removePhotoButton);
            else photoPreview.insertAdjacentElement("afterend", removePhotoButton);
        }

        function showRemovePhotoButton(show) {
            removePhotoButton.style.display = show ? "inline-flex" : "none";
        }

        function clearPhoto() {
            profilePhoto.value = "";
            photoPreview.removeAttribute("src");
            photoPreview.style.display = "none";
            photoPreview.hidden = true;
            showRemovePhotoButton(false);
            try {
                const saved = JSON.parse(sessionStorage.getItem("careerFitResumeData") || "{}");
                delete saved.profilePhoto;
                sessionStorage.setItem("careerFitResumeData", JSON.stringify(saved));
            } catch (error) {
                console.error("Could not update saved profile photo:", error);
            }
        }

        removePhotoButton.addEventListener("click", function (event) {
            event.preventDefault();
            event.stopPropagation();
            clearPhoto();
        });

        profilePhoto.addEventListener("change", function () {
            const file = this.files && this.files[0];
            if (!file) return;
            const validType = ["image/jpeg", "image/png"].includes(file.type);
            if (!validType || file.size > 2 * 1024 * 1024) {
                alert("Please choose a JPG, JPEG or PNG image under 2 MB.");
                clearPhoto();
                return;
            }
            const reader = new FileReader();
            reader.onload = function (event) {
                photoPreview.src = event.target.result;
                photoPreview.style.display = "block";
                photoPreview.hidden = false;
                showRemovePhotoButton(true);
            };
            reader.onerror = function () {
                alert("The selected photo could not be read. Please choose another image.");
                clearPhoto();
            };
            reader.readAsDataURL(file);
        });

        // Show the remove control for a photo restored from saved resume data.
        showRemovePhotoButton(Boolean(photoPreview.getAttribute("src") && !photoPreview.hidden));
    }

restoreResumeData();
});