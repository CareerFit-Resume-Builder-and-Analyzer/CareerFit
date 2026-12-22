const sections = {
  personal: {
    title: "Personal Information",
    subtitle: "Update your basic details",
    multiple: false,
    fields: [
      ["Full Name", "text", true],
      ["Email Address", "email"],
      ["Phone Number", "tel", true],
      ["Location"],
      ["LinkedIn Profile (Optional)", "url"],
      ["GitHub Profile (Optional)", "url"],
      ["Portfolio Website (Optional)", "url"],
      ["Personal Blog (Optional)", "url"]
    ]
  },

  summary: {
    title: "Professional Summary",
    subtitle: "Describe your strengths and career goals",
    multiple: false,
    fields: [
      ["Professional Summary", "textarea", true]
    ]
  },

  education: {
    title: "Education",
    subtitle: "Add all your academic qualifications",
    multiple: true,
    fields: [
      ["Degree / Qualification", "text", true],
      ["Institution", "text", true],
      ["University / Board"],
      ["Specialization"],
      ["Start Year"],
      ["Completion Year"],
      ["CGPA / Percentage"]
    ]
  },

  skills: {
    title: "Skills",
    subtitle: "Add the skills that best represent you",
    multiple: false,
    fields: [
      ["Programming Languages", "text", true],
      ["Web Technologies"],
      ["Databases"],
      ["Frameworks & Libraries"],
      ["Tools & Platforms"],
      ["Soft Skills"],
      ["Other Skills / Strengths"]
    ]
  },

  projects: {
    title: "Projects",
    subtitle: "Showcase your projects and contributions",
    multiple: true,
    fields: [
      ["Project Name", "text", true],
      ["Technologies Used"],
      ["Project URL", "url"],
      ["Your Role"],
      ["Project Description", "textarea"]
    ]
  },

  experience: {
    title: "Experience",
    subtitle: "Add internships and professional experience",
    multiple: true,
    fields: [
      ["Job Title / Role", "text", true],
      ["Company / Organization"],
      ["Employment Period"],
      ["Responsibilities", "textarea"]
    ]
  },

  responsibility: {
    title: "Positions of Responsibility",
    subtitle: "Highlight leadership and team responsibilities",
    multiple: true,
    fields: [
      ["Position / Role", "text", true],
      ["Organization"],
      ["Duration"],
      ["Description", "textarea"]
    ]
  },

  certifications: {
    title: "Certifications",
    subtitle: "Add relevant courses and certifications",
    multiple: true,
    fields: [
      ["Certification Name", "text", true],
      ["Issuing Organization"],
      ["Date / Year"],
      ["Credential URL", "url"]
    ]
  },

  achievements: {
    title: "Achievements & Awards",
    subtitle: "Mention awards and accomplishments",
    multiple: true,
    fields: [
      ["Achievement / Award", "text", true],
      ["Issuing Organization"],
      ["Year"],
      ["Description", "textarea"]
    ]
  },

  additional: {
    title: "Additional Information",
    subtitle: "Include other relevant details",
    multiple: false,
    fields: [
      ["Languages Known"],
      ["Areas of Interest"],
      ["Other Information", "textarea"]
    ]
  }
};

const nav = document.getElementById("sectionNav");
const fields = document.getElementById("fields");
const title = document.getElementById("sectionTitle");
const subtitle = document.getElementById("sectionSubtitle");
const status = document.getElementById("status");
const photo = document.querySelector(".photo");

const STORAGE_KEY = "careerfit_edit_resume_data";

let currentSection = "personal";
let editingIndex = null;

let savedData = {};

try {
  savedData = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
} catch (error) {
  savedData = {};
}

// Escape user-entered text before displaying it.
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

// Generate a unique field key.
function fieldKey(label) {
  return label.toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

// Create a form field.
function renderField(field, value = "") {
  const [name, type = "text", required = false] = field;
  const key = fieldKey(name);

  const control = type === "textarea"
    ? `<textarea name="${key}" placeholder="${escapeHTML(name)}"
         ${required ? "required" : ""}>${escapeHTML(value)}</textarea>`
    : `<input name="${key}" type="${type}"
         value="${escapeHTML(value)}"
         placeholder="${escapeHTML(name)}"
         ${required ? "required" : ""}>`;

  return `
    <label>
      <span class="field-label">
        ${escapeHTML(name)}
        ${required ? "<em>*</em>" : ""}
      </span>
      ${control}
    </label>
  `;
}

// Get all entries for a section.
function getEntries(section) {
  if (!Array.isArray(savedData[section])) {
    savedData[section] = [];
  }

  return savedData[section];
}

// Save everything to browser storage.
function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(savedData));
}

// Read form values.
function readForm(form) {
  const result = {};

  sections[currentSection].fields.forEach(field => {
    const key = fieldKey(field[0]);
    const input = form.elements[key];

    result[key] = input ? input.value.trim() : "";
  });

  return result;
}

// Display a multiple-entry section.
function renderMultipleSection(section) {
  const config = sections[section];
  const entries = getEntries(section);

  fields.innerHTML = `
    <div class="multiple-entry-area">

      <div class="multiple-entry-heading">
        <h3>${escapeHTML(config.title)} Entries</h3>

        <button type="button" id="addEntryBtn" class="add-entry-btn">
          + Add New
        </button>
      </div>

      <div id="entryList"></div>

      <div id="entryEditor"></div>

    </div>
  `;

  const list = document.getElementById("entryList");

  if (entries.length === 0) {
    list.innerHTML = `
      <p class="empty-entry-message">
        No entries added yet. Click Add New to add your first entry.
      </p>
    `;
  } else {
    list.innerHTML = entries.map((entry, index) => {
      const firstField = config.fields[0];
      const secondField = config.fields[1];

      return `
        <div class="entry-card">
          <div class="entry-card-content">
            <h3>${escapeHTML(entry[fieldKey(firstField[0])] || "Untitled entry")}</h3>

            <p>${escapeHTML(entry[fieldKey(secondField[0])] || "")}</p>

            <span>Entry ${index + 1}</span>
          </div>

          <div class="entry-card-actions">
            <button type="button"
              data-action="edit"
              data-index="${index}">
              Edit
            </button>

            <button type="button"
              data-action="delete"
              data-index="${index}">
              Delete
            </button>
          </div>
        </div>
      `;
    }).join("");
  }

  // Add new entry.
  document.getElementById("addEntryBtn").addEventListener("click", () => {
    openEntryEditor(section, null);
  });

  // Edit or delete an existing entry.
  list.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const index = Number(button.dataset.index);

    if (button.dataset.action === "edit") {
      openEntryEditor(section, index);
    }

    if (button.dataset.action === "delete") {
      if (confirm("Are you sure you want to delete this entry?")) {
        entries.splice(index, 1);
        saveData();
        renderMultipleSection(section);
        status.textContent = "Entry deleted successfully.";
      }
    }
  });
}

// Open the add/edit form.
function openEntryEditor(section, index) {
  const config = sections[section];
  const entries = getEntries(section);

  const editor = document.getElementById("entryEditor");

  editingIndex = index;

  const existingEntry = index === null ? {} : entries[index];

  editor.innerHTML = `
    <div class="entry-editor">
      <h3>${index === null ? "Add New Entry" : "Edit Entry"}</h3>

      <div class="entry-editor-fields">
        ${config.fields.map(field =>
          renderField(
            field,
            existingEntry[fieldKey(field[0])] || ""
          )
        ).join("")}
      </div>

      <div class="entry-editor-actions">
        <button type="button" id="cancelEntryBtn">
          Cancel
        </button>

        <button type="button" id="saveEntryBtn">
          Save Entry
        </button>
      </div>
    </div>
  `;

  document.getElementById("cancelEntryBtn").addEventListener("click", () => {
    editor.innerHTML = "";
    editingIndex = null;
  });

  document.getElementById("saveEntryBtn").addEventListener("click", () => {
    const formValues = {};

    const inputs = editor.querySelectorAll("input, textarea");

    inputs.forEach(input => {
      formValues[input.name] = input.value.trim();
    });

    const requiredField = config.fields.find(field => {
      return field[2] && !formValues[fieldKey(field[0])];
    });

    if (requiredField) {
      alert("Please enter " + requiredField[0] + ".");
      return;
    }

    if (editingIndex === null) {
      entries.push(formValues);
    } else {
      entries[editingIndex] = formValues;
    }

    saveData();

    renderMultipleSection(section);

    status.textContent = index === null
      ? "New entry added successfully."
      : "Entry updated successfully.";

    editingIndex = null;
  });
}

// Display a single-entry section.
function renderSingleSection(section) {
  const config = sections[section];
  const values = savedData[section] || {};

  fields.innerHTML = config.fields.map(field =>
    renderField(field, values[fieldKey(field[0])] || "")
  ).join("");
}

// Switch between sidebar sections.
function showSection(section) {
  if (!sections[section]) return;

  currentSection = section;
  editingIndex = null;

  const config = sections[section];

  title.textContent = config.title;
  subtitle.textContent = config.subtitle;

  if (photo) {
    photo.style.display = section === "personal" ? "flex" : "none";
  }

  document.querySelectorAll("#sectionNav button").forEach(button => {
    button.classList.toggle(
      "selected",
      button.dataset.section === section
    );
  });

  if (config.multiple) {
    renderMultipleSection(section);
  } else {
    renderSingleSection(section);
  }

  status.textContent = "";
}

// Sidebar navigation.
nav.addEventListener("click", event => {
  const button = event.target.closest("button[data-section]");

  if (button) {
    showSection(button.dataset.section);
  }
});

// Save single-entry sections.
document.getElementById("editForm").addEventListener("submit", event => {
  event.preventDefault();

  const config = sections[currentSection];

  if (config.multiple) return;

  const values = {};

  config.fields.forEach(field => {
    const key = fieldKey(field[0]);
    const input = fields.querySelector(`[name="${key}"]`);

    values[key] = input ? input.value.trim() : "";
  });

  savedData[currentSection] = values;

  saveData();

  status.textContent = "Changes saved successfully.";
});

// Back button.
document.getElementById("backBtn").addEventListener("click", () => {
  window.location.href = "../extract_resume/extract_resume.html";
});

/// SAVE CHANGES & CONTINUE
const editForm = document.querySelector("form");

if (editForm) {
    editForm.addEventListener("submit", function (event) {

        event.preventDefault();

        // Save the edited information here if required.

        window.location.href = "../template_selection/template_selection.html";

    });
}
// Photo selection.
document.getElementById("photoInput").addEventListener("change", event => {
  if (event.target.files.length > 0) {
    const photoText = document.querySelector(".photo b");

    if (photoText) {
      photoText.textContent = "Photo selected";
    }
  }
});

// Show the first section when the page loads.
showSection("personal");