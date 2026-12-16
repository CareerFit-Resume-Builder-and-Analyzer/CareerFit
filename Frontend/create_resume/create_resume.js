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
