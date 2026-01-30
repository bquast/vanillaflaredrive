// STATE
let currentPath = ''; // e.g., "photos/vacation/"
let editingKey = null; // Key of file being edited

// DOM ELEMENTS
const loginView = document.getElementById('login-view');
const appView = document.getElementById('app-view');
const fileListBody = document.getElementById('file-list-body');
const breadcrumbs = document.getElementById('breadcrumbs');
const editorModal = document.getElementById('editor-modal');
const editorTextarea = document.getElementById('editor-textarea');
const editorFilename = document.getElementById('editor-filename');

// --- AUTH (Same as previous step) ---
function getAuthHeader() {
    const creds = localStorage.getItem('site_creds');
    return creds ? { 'Authorization': `Basic ${creds}` } : null;
}

if (localStorage.getItem('site_creds')) showApp();

document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = document.getElementById('username').value;
    const pass = document.getElementById('password').value;
    const creds = btoa(`${user}:${pass}`);
    try {
        const res = await fetch('/api/files', { headers: { 'Authorization': `Basic ${creds}` }});
        if (res.ok) {
            localStorage.setItem('site_creds', creds);
            document.cookie = `app_auth=${creds}; path=/; max-age=86400; SameSite=Lax; Secure`;
            showApp();
        } else {
            document.getElementById('login-error').textContent = "Invalid credentials";
        }
    } catch { document.getElementById('login-error').textContent = "Error"; }
});

document.getElementById('logout-btn').addEventListener('click', () => {
    localStorage.removeItem('site_creds');
    document.cookie = "app_auth=; path=/; max-age=0; SameSite=Lax; Secure";
    location.reload();
});

function showApp() {
    loginView.classList.add('hidden');
    appView.classList.remove('hidden');
    fetchFiles();
}

// --- FILE SYSTEM LOGIC ---

async function fetchFiles() {
    try {
        // Fetch with current prefix (folder)
        const res = await fetch(`/api/files?prefix=${encodeURIComponent(currentPath)}`, { 
            headers: getAuthHeader() 
        });
        if (res.status === 401) return location.reload();
        
        const data = await res.json();
        renderFiles(data.items);
        renderBreadcrumbs();
    } catch (err) { console.error(err); }
}

function renderBreadcrumbs() {
    const parts = currentPath.split('/').filter(p => p);
    let html = `<span class="breadcrumb-item" onclick="changeFolder('')">Home</span>`;
    let buildPath = '';
    
    parts.forEach((part, index) => {
        buildPath += part + '/';
        if (index === parts.length - 1) {
            html += ` / <span class="current-path">${part}</span>`;
        } else {
            html += ` / <span class="breadcrumb-item" onclick="changeFolder('${buildPath}')">${part}</span>`;
        }
    });
    breadcrumbs.innerHTML = html;
}

window.changeFolder = (path) => {
    currentPath = path;
    fetchFiles();
};

function renderFiles(items) {
    fileListBody.innerHTML = '';
    if (items.length === 0) {
        fileListBody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:#999">Empty folder</td></tr>';
        return;
    }

    items.forEach(item => {
        const row = document.createElement('tr');
        
        if (item.isFolder) {
            // RENDER FOLDER
            row.innerHTML = `
                <td>📁</td>
                <td><span class="folder-name" onclick="changeFolder('${item.prefix}')">${item.name}</span></td>
                <td>-</td>
                <td><span class="action-btn delete-btn" onclick="deleteFile('${item.prefix}')">Delete</span></td>
            `;
        } else {
            // RENDER FILE
            const isImg = item.type.startsWith('image/');
            const isText = item.type.startsWith('text/') || item.name.endsWith('.json') || item.name.endsWith('.js') || item.name.endsWith('.md');
            
            let icon = '📄';
            // Image Preview Logic
            if (isImg) {
                // We use the direct API link which now works thanks to Cookies
                icon = `<img src="/api/files/${encodeURIComponent(item.key)}" class="thumbnail-img" loading="lazy">`;
            }

            const size = (item.size / 1024).toFixed(1) + ' KB';
            const dlLink = `/api/files/${encodeURIComponent(item.key)}`;

            let actions = `<a href="${dlLink}" target="_blank" class="action-btn">Download</a>`;
            
            // Add Edit Button for text files
            if (isText) {
                actions = `<span class="action-btn" onclick="openEditor('${item.key}')">Edit</span> | ` + actions;
            }

            actions += ` | <span class="action-btn delete-btn" onclick="deleteFile('${item.key}')">Delete</span>`;

            row.innerHTML = `
                <td>${icon}</td>
                <td><span class="file-name" onclick="window.open('${dlLink}')">${item.name}</span></td>
                <td>${size}</td>
                <td><div class="actions">${actions}</div></td>
            `;
        }
        fileListBody.appendChild(row);
    });
}

// --- ACTIONS ---

// 1. Create Folder
window.createFolder = async () => {
    const name = prompt("Folder name:");
    if (!name) return;
    
    // Sanitize: remove slashes to prevent nesting errors
    const safeName = name.replace(/\//g, '');
    
    const formData = new FormData();
    formData.append('isCreateFolder', 'true');
    formData.append('folderName', safeName);
    formData.append('folderPath', currentPath);

    await fetch('/api/files', { method: 'POST', headers: getAuthHeader(), body: formData });
    fetchFiles();
};

// 2. Upload File
document.getElementById('file-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Reset input so change event triggers again for same file
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folderPath', currentPath); // Upload to current folder

    const btn = document.querySelector('.upload-label');
    const originalText = btn.innerText;
    btn.innerText = "Uploading...";
    
    await fetch('/api/files', { method: 'POST', headers: getAuthHeader(), body: formData });
    
    btn.innerText = originalText;
    document.getElementById('file-input').value = '';
    fetchFiles();
});

// 3. Delete
window.deleteFile = async (key) => {
    if (!confirm(`Delete ${key}?`)) return;
    await fetch(`/api/files/${encodeURIComponent(key)}`, { method: 'DELETE', headers: getAuthHeader() });
    fetchFiles();
};

// 4. Text Editor
window.openEditor = async (key) => {
    editingKey = key;
    editorFilename.innerText = "Loading...";
    editorModal.classList.remove('hidden');
    editorTextarea.value = "";

    try {
        const res = await fetch(`/api/files/${encodeURIComponent(key)}`, { headers: getAuthHeader() });
        const text = await res.text();
        editorTextarea.value = text;
        editorFilename.innerText = key;
    } catch (e) {
        alert("Failed to load file");
        closeEditor();
    }
};

window.saveFileContent = async () => {
    if (!editingKey) return;
    
    const content = editorTextarea.value;
    const btn = document.querySelector('.modal-footer button:last-child');
    btn.innerText = "Saving...";

    try {
        await fetch(`/api/files/${encodeURIComponent(editingKey)}`, {
            method: 'PUT',
            headers: getAuthHeader(),
            body: content
        });
        closeEditor();
        fetchFiles(); // Refresh to update size/date
    } catch (e) {
        alert("Failed to save");
    } finally {
        btn.innerText = "Save Changes";
    }
};

window.closeEditor = () => {
    editorModal.classList.add('hidden');
    editingKey = null;
};