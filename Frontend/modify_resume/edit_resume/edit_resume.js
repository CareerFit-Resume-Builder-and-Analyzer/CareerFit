const sections = {
  personal: {
    title: 'Personal Information',
    subtitle: 'Update your basic details',
    fields: [
      ['Full Name', 'text', true],
      ['Email Address', 'email'],
      ['Phone Number', 'tel', true],
      ['Location', 'text'],
      ['LinkedIn Profile (Optional)', 'url'],
      ['GitHub Profile (Optional)', 'url'],
      ['Portfolio Website (Optional)', 'url'],
      ['Personal Blog (Optional)', 'url']
    ]
  },

  summary: {
    title: 'Professional Summary',
    subtitle: 'Describe your strengths and career goals',
    fields: [
      ['Professional Summary', 'textarea', true]
    ]
  },

  education: {
    title: 'Education',
    subtitle: 'Update your academic background',
    fields: [
      ['Degree / Qualification', 'text', true],
      ['Institution', 'text', true],
      ['University / Board'],
      ['Specialization'],
      ['Start Year'],
      ['Completion Year'],
      ['CGPA / Percentage']
    ]
  },

  skills: {
    title: 'Skills',
    subtitle: 'Add the skills that best represent you',
    fields: [
      ['Programming Languages', 'text', true],
      ['Web Technologies'],
      ['Databases'],
      ['Frameworks & Libraries'],
      ['Tools & Platforms'],
      ['Soft Skills']
    ]
  },

  projects: {
    title: 'Projects',
    subtitle: 'Showcase your projects and contributions',
    fields: [
      ['Project Name', 'text', true],
      ['Technologies Used'],
      ['Project URL', 'url'],
      ['Your Role'],
      ['Project Description', 'textarea']
    ]
  },

  experience: {
    title: 'Experience',
    subtitle: 'Add internships and professional experience',
    fields: [
      ['Job Title / Role', 'text', true],
      ['Company / Organization'],
      ['Employment Period'],
      ['Responsibilities', 'textarea']
    ]
  },

  responsibility: {
    title: 'Positions of Responsibility',
    subtitle: 'Highlight leadership and team responsibilities',
    fields: [
      ['Position / Role', 'text', true],
      ['Organization'],
      ['Duration'],
      ['Description', 'textarea']
    ]
  },

  certifications: {
    title: 'Certifications',
    subtitle: 'Add relevant courses and certifications',
    fields: [
      ['Certification Name', 'text', true],
      ['Issuing Organization'],
      ['Date / Year'],
      ['Credential URL', 'url']
    ]
  },

  achievements: {
    title: 'Achievements & Awards',
    subtitle: 'Mention awards and accomplishments',
    fields: [
      ['Achievement / Award', 'text', true],
      ['Issuing Organization'],
      ['Year'],
      ['Description', 'textarea']
    ]
  },

  additional: {
    title: 'Additional Information',
    subtitle: 'Include other relevant details',
    fields: [
      ['Languages Known'],
      ['Areas of Interest'],
      ['Other Information', 'textarea']
    ]
  }
};

const nav = document.getElementById('sectionNav');
const fields = document.getElementById('fields');
const title = document.getElementById('sectionTitle');
const subtitle = document.getElementById('sectionSubtitle');
const status = document.getElementById('status');
const photo = document.querySelector('.photo');

const fieldIcons = {
  'LinkedIn Profile (Optional)': `
    <svg viewBox="0 0 24 24">
      <path d="M10 13a5 5 0 0 0 7.1 0l3-3A5 5 0 0 0 13 2.9l-1.7 1.7M14 11a5 5 0 0 0-7.1 0l-3 3A5 5 0 0 0 11 21.1l1.7-1.7"/>
    </svg>
  `,

  'GitHub Profile (Optional)': `
    <svg viewBox="0 0 24 24">
      <path d="M9 19c-4 1.2-4-2-5-2m10 4v-3.2c0-.9.1-1.5-.5-2 3.3-.4 6.5-1.6 6.5-7A5.4 5.4 0 0 0 18.5 5 5 5 0 0 0 18.4 1S17.2.6 14 2.5a13.5 13.5 0 0 0-7 0C3.8.6 2.6 1 2.6 1A5 5 0 0 0 2.5 5 5.4 5.4 0 0 0 1 8.8c0 5.4 3.2 6.6 6.5 7-.6.5-.6 1.2-.5 2V21"/>
    </svg>
  `,

  'Portfolio Website (Optional)': `
    <svg viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="10"/>
      <path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>
    </svg>
  `,

  'Personal Blog (Optional)': `
    <svg viewBox="0 0 24 24">
      <path d="M5 3h11l4 4v14H5zM15 3v5h5M8 12h8M8 16h5"/>
      <circle cx="9" cy="8" r="1"/>
    </svg>
  `
};

function renderField([name, type = 'text', required = false]) {

  const icon = fieldIcons[name];

  const control = type === 'textarea'
    ? `<textarea placeholder="${name}" ${required ? 'required' : ''}></textarea>`
    : `<input type="${type}" placeholder="${icon ? '' : name}" ${required ? 'required' : ''}>`;

  if (icon) {
    return `
      <label class="with-icon">
        <span class="field-label">${name}</span>
        <span class="input-wrap">
          ${icon}
          ${control}
        </span>
      </label>
    `;
  }

  return `
    <label>
      <span class="field-label">
        ${name}${required ? ' <em>*</em>' : ''}
      </span>
      ${control}
    </label>
  `;
}

function show(key) {

  const s = sections[key];

  title.textContent = s.title;
  subtitle.textContent = s.subtitle;

  photo.style.display = key === 'personal' ? 'flex' : 'none';

  fields.innerHTML = s.fields.map(renderField).join('');

  document.querySelectorAll('#sectionNav button').forEach(b => {
    b.classList.toggle(
      'selected',
      b.dataset.section === key
    );
  });

  status.textContent = '';
}

nav.addEventListener('click', e => {

  const b = e.target.closest('button[data-section]');

  if (b) {
    show(b.dataset.section);
  }

});

document.getElementById('editForm').addEventListener('submit', e => {

  e.preventDefault();

  status.textContent =
    'Changes saved locally. You can continue to template selection.';

});

document.getElementById('backBtn').addEventListener('click', () => {

  status.textContent =
    'Return to the extracted details page.';

});

document.getElementById('photoInput').addEventListener('change', e => {

  if (e.target.files[0]) {
    document.querySelector('.photo b').textContent = 'Photo selected';
  }

});