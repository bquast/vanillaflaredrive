const loginView = document.getElementById('login-view');
const appView = document.getElementById('app-view');
const loginForm = document.getElementById('login-form');
const loginError = document.getElementById('login-error');
const fileListBody = document.getElementById('file-list-body');
const uploadBtn = document.getElementById('upload-btn');
const fileInput = document.getElementById('file-input');

// Helper to get Auth Header
function getAuthHeader() {
    const creds = localStorage.getItem('site_creds');
    return creds ? { 'Authorization': `Basic ${creds}` } : null;
}

// Initial State Check
if (localStorage.getItem('site_creds')) {
    showApp();
}

// --- Auth Handling ---

loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = document.getElementById('username').value;
    const pass = document.getElementById('password').value;
    
    // Create Base64 string for Basic Auth
    const creds = btoa(`${user}:${pass}`);
    
    try {
        const res = await fetch('/api/files', {
            headers: { 'Authorization': `Basic ${creds}` }
        });

        if (res.ok) {
            localStorage.setItem('site_creds', creds);
            
            // SET COOKIE: Allows direct browser access to files (valid 1 day)
            document.cookie = `app_auth=${creds}; path=/; max-age=86400; SameSite=Lax; Secure`;
            
            showApp();
        } else {
            loginError.textContent = "Invalid credentials";
        }
    } catch (err) {
        loginError.textContent = "Connection error";
    }
});

document.getElementById('logout-btn').addEventListener('click', () => {
    logout();
});

function logout() {
    localStorage.removeItem('site_creds');
    // CLEAR COOKIE
    document.cookie = "app_auth=; path=/; max-age=0; SameSite=Lax; Secure";
    location.reload();
}

function showApp() {
    loginView.classList.add('hidden');
    appView.classList.remove('hidden');
    fetchFiles();
}

// --- File Operations ---

async function fetchFiles() {
    try {
        const res = await fetch('/api/files', { headers: getAuthHeader() });
        if (res.status === 401 || res.status === 403) return logout(); 
        
        const files = await res.json();
        renderFiles(files);
    } catch (err) {
        console.error("Error fetching files", err);
    }
}

function renderFiles(files) {
    fileListBody.innerHTML = '';
    
    if (files.length === 0) {
        fileListBody.innerHTML = '<tr><td colspan="4">No files found.</td></tr>';
        return;
    }

    files.forEach(file => {
        const row = document.createElement('tr');
        const date = new Date(file.uploaded).toLocaleString();
        const size = (file.size / 1024).toFixed(2) + ' KB';

        // Encode the key to handle spaces and special chars safely in URL
        const safeKey = encodeURIComponent(file.key);

        row.innerHTML = `
            <td>${file.key}</td>
            <td>${size}</td>
            <td>${date}</td>
            <td>
                <a href="/api/files/${safeKey}" target="_blank" class="action-btn">Download</a>
                <span class="action-btn delete-btn" onclick="deleteFile('${file.key}')">Delete</span>
            </td>
        `;
        fileListBody.appendChild(row);
    });
}

uploadBtn.addEventListener('click', async () => {
    const file = fileInput.files[0];
    if (!file) return alert("Please select a file");

    uploadBtn.disabled = true;
    uploadBtn.innerText = "Uploading...";

    const formData = new FormData();
    formData.append('file', file);

    try {
        const res = await fetch('/api/files', {
            method: 'POST',
            headers: getAuthHeader(),
            body: formData
        });

        if (res.ok) {
            fileInput.value = ''; 
            fetchFiles(); 
        } else {
            alert("Upload failed");
        }
    } catch (err) {
        alert("Error uploading file");
    } finally {
        uploadBtn.disabled = false;
        uploadBtn.innerText = "Upload File";
    }
});

window.deleteFile = async (key) => {
    if (!confirm(`Delete ${key}?`)) return;

    // Double encodeURIComponent might be needed for very complex keys, but single is usually fine
    // if using fetch.
    try {
        const res = await fetch(`/api/files/${encodeURIComponent(key)}`, {
            method: 'DELETE',
            headers: getAuthHeader()
        });

        if (res.ok) {
            fetchFiles();
        } else {
            alert("Failed to delete");
        }
    } catch (err) {
        console.error(err);
    }
};