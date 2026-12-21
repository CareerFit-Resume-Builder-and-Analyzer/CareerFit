const input = document.getElementById('file');
const drop = document.getElementById('drop');
const choose = document.getElementById('choose');
const card = document.getElementById('filecard');
const nameEl = document.getElementById('filename');
const sizeEl = document.getElementById('filesize');
const status = document.getElementById('status');
const remove = document.getElementById('remove');
const next = document.getElementById('continue');
const placeholder = document.getElementById('placeholder');
const frame = document.getElementById('pdfpreview');

const LIMIT = 10 * 1024 * 1024;

let chosen = null;
let url = null;

function clearPreview() {
    if (url) {
        URL.revokeObjectURL(url);
        url = null;
    }

    frame.removeAttribute('src');
    frame.hidden = true;
    placeholder.hidden = false;
}

function reset(message) {
    chosen = null;
    input.value = '';

    card.hidden = true;
    next.disabled = true;

    clearPreview();

    status.textContent = message;
}

function selectFile(file) {
    if (!file) return;

    const isPDF =
        file.type === 'application/pdf' ||
        file.name.toLowerCase().endsWith('.pdf');

    if (!isPDF) {
        reset('Please select a PDF file only.');
        return;
    }

    if (file.size > LIMIT) {
        reset('File is too large. Maximum allowed size is 10MB.');
        return;
    }

    if (file.size === 0) {
        reset('This file is empty. Please choose another PDF.');
        return;
    }

    chosen = file;

    nameEl.textContent = file.name;
    sizeEl.textContent =
        (file.size / 1048576).toFixed(2) + ' MB';

    card.hidden = false;
    next.disabled = false;

    status.textContent = 'Resume uploaded successfully.';

    clearPreview();

    url = URL.createObjectURL(file);

    frame.src = url;
    frame.hidden = false;
    placeholder.hidden = true;
}

// Choose File button
choose.addEventListener('click', (e) => {
    e.stopPropagation();
    input.click();
});

// Click anywhere in upload area
drop.addEventListener('click', (e) => {
    if (e.target !== choose) {
        input.click();
    }
});

// Keyboard accessibility
drop.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        input.click();
    }
});

// File selection
input.addEventListener('change', () => {
    selectFile(input.files[0]);
});

// Drag and drop
['dragenter', 'dragover'].forEach(eventName => {
    drop.addEventListener(eventName, (e) => {
        e.preventDefault();
        drop.classList.add('drag');
    });
});

['dragleave', 'drop'].forEach(eventName => {
    drop.addEventListener(eventName, (e) => {
        e.preventDefault();
        drop.classList.remove('drag');
    });
});

drop.addEventListener('drop', (e) => {
    selectFile(e.dataTransfer.files[0]);
});

// Remove selected PDF
remove.addEventListener('click', () => {
    reset('Resume removed. You can choose another PDF.');
});

// IndexedDB storage
function saveFile(file) {
    return new Promise((resolve, reject) => {

        const request = indexedDB.open(
            'CareerFitModifyResume',
            1
        );

        request.onupgradeneeded = () => {
            const db = request.result;

            if (!db.objectStoreNames.contains('uploads')) {
                db.createObjectStore('uploads');
            }
        };

        request.onsuccess = () => {
            const db = request.result;

            let transaction;

            try {
                transaction = db.transaction(
                    'uploads',
                    'readwrite'
                );

                transaction.objectStore('uploads').put(
                    file,
                    'currentResume'
                );

                transaction.oncomplete = () => {
                    db.close();
                    resolve();
                };

                transaction.onerror = () => {
                    const error = transaction.error;
                    db.close();
                    reject(error);
                };

                transaction.onabort = () => {
                    const error = transaction.error;
                    db.close();
                    reject(error);
                };

            } catch (error) {
                db.close();
                reject(error);
            }
        };

        request.onerror = () => {
            reject(request.error);
        };
    });
}

// Continue to Extracted Details page
next.addEventListener('click', async () => {

    if (!chosen) {
        status.textContent = 'Please select a PDF resume first.';
        return;
    }

    next.disabled = true;
    status.textContent = 'Saving your resume...';

    try {
        await saveFile(chosen);

        window.location.href =
            '../extracted_details/extracted_details.html';

    } catch (error) {
        console.error('PDF storage error:', error);

        status.textContent =
            'Could not save the PDF. Please try again.';

        next.disabled = false;
    }
});

// Clean up preview URL when leaving the page
window.addEventListener('beforeunload', () => {
    if (url) {
        URL.revokeObjectURL(url);
    }
});