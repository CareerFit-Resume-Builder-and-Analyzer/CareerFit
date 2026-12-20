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
        soft: []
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
        { category: "soft", input: "softSkill", button: "addSoftSkill" }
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