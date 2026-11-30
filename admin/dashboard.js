// ==================== DASHBOARD JS ====================
// Portfolio CMS with GitHub OAuth, content management, and deploy

(() => {
    'use strict';

    // ==================== CONFIGURATION ====================
    const CONFIG = {
        github: {
            // OAuth needs a server to hold the client secret; GitHub Pages is static, so login uses a token.
            clientId: '',
            redirectUri: window.location.origin + '/admin/dashboard.html',
            scope: 'repo user:email',
            authUrl: 'https://github.com/login/oauth/authorize',
            tokenUrl: 'https://github.com/login/oauth/access_token',
            apiBase: 'https://api.github.com'
        },
        storage: {
            tokenKey: 'portfolio_cms_token',
            userKey: 'portfolio_cms_user',
            configKey: 'portfolio_cms_deploy_config',
            draftKey: 'portfolio_cms_draft'
        },
        contentPath: '../data/content.json'
    };

    // ==================== STATE ====================
    let state = {
        token: null,
        user: null,
        content: null,
        draft: null,
        currentSection: 'overview',
        editingItem: null,
        editingType: null
    };

    // ==================== DOM ELEMENTS ====================
    const els = {
        authScreen: document.getElementById('auth-screen'),
        authForm: document.getElementById('auth-form'),
        authUsername: document.getElementById('auth-username'),
        authPassword: document.getElementById('auth-password'),
        authSubmit: document.getElementById('auth-submit'),
        dashboard: document.getElementById('dashboard'),
        sidebar: document.getElementById('sidebar'),
        sidebarToggle: document.getElementById('sidebar-toggle'),
        navItems: document.querySelectorAll('.nav-item'),
        sections: document.querySelectorAll('.content-section'),
        userAvatarBtn: document.getElementById('user-avatar-btn'),
        userDropdown: document.getElementById('user-dropdown'),
        userName: document.getElementById('user-name'),
        userLogin: document.getElementById('user-login'),
        logoutBtn: document.getElementById('logout-btn'),
        saveDraftBtn: document.getElementById('save-draft'),
        previewBtn: document.getElementById('preview-site'),
        jsonBtn: document.getElementById('view-json'),
        jsonModal: document.getElementById('json-modal'),
        jsonViewer: document.getElementById('json-viewer'),
        jsonCopy: document.getElementById('json-copy'),
        jsonDownload: document.getElementById('json-download'),
        jsonValidate: document.getElementById('json-validate'),
        jsonModalClose: document.getElementById('json-modal-close'),
        itemModal: document.getElementById('item-modal'),
        modalForm: document.getElementById('modal-form'),
        modalTitle: document.getElementById('modal-title'),
        modalBody: document.getElementById('modal-body'),
        modalClose: document.getElementById('modal-close'),
        modalCancel: document.getElementById('modal-cancel'),
        modalSave: document.getElementById('modal-save'),
        deployBtn: document.getElementById('deploy-btn'),
        deployDryRun: document.getElementById('deploy-dry-run'),
        deployStatus: document.getElementById('deploy-status'),
        statusIndicator: document.getElementById('status-indicator'),
        statusTitle: document.getElementById('status-title'),
        statusDesc: document.getElementById('status-desc'),
        deployLog: document.getElementById('deploy-log'),
        deployLogContent: document.getElementById('deploy-log-content'),
        deployOwner: document.getElementById('deploy-owner'),
        deployRepo: document.getElementById('deploy-repo'),
        deployBranch: document.getElementById('deploy-branch'),
        deployPath: document.getElementById('deploy-path'),
        tabBtns: document.querySelectorAll('.tab-btn'),
        tabPanels: document.querySelectorAll('.tab-panel')
    };

    // ==================== UTILITY FUNCTIONS ====================
    function show(el) { el.hidden = false; }
    function hide(el) { el.hidden = true; }
    function toggle(el, force) { el.hidden = force !== undefined ? !force : !el.hidden; }

    function setText(selector, text) {
        const el = document.querySelector(selector);
        if (el) el.textContent = text;
    }

    function setValue(selector, value) {
        const el = document.querySelector(selector);
        if (el) el.value = value;
    }

    function getValue(selector) {
        const el = document.querySelector(selector);
        return el ? el.value : '';
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function debounce(fn, ms) {
        let timer;
        return (...args) => {
            clearTimeout(timer);
            timer = setTimeout(() => fn(...args), ms);
        };
    }

    function formatDate(date) {
        return new Date(date).toLocaleString('id-ID', {
            year: 'numeric', month: 'short', day: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });
    }

    // ==================== STORAGE ====================
    const Storage = {
        get(key) {
            try {
                return JSON.parse(localStorage.getItem(key));
            } catch { return null; }
        },
        set(key, value) {
            localStorage.setItem(key, JSON.stringify(value));
        },
        remove(key) {
            localStorage.removeItem(key);
        }
    };

    // Pure-JS SHA-256, used when crypto.subtle is unavailable (old/in-app browsers)
    function sha256Fallback(bytes) {
        const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
        let H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
        const len = bytes.length, total = ((len + 9 + 63) >> 6) << 6;
        const m = new Uint8Array(total); m.set(bytes); m[len] = 0x80;
        const bits = len * 8;
        m[total - 4] = (bits >>> 24) & 255; m[total - 3] = (bits >>> 16) & 255; m[total - 2] = (bits >>> 8) & 255; m[total - 1] = bits & 255;
        const r = (x, n) => (x >>> n) | (x << (32 - n));
        const w = new Array(64);
        for (let i = 0; i < total; i += 64) {
            for (let t = 0; t < 16; t++) w[t] = (m[i+4*t] << 24) | (m[i+4*t+1] << 16) | (m[i+4*t+2] << 8) | m[i+4*t+3];
            for (let t = 16; t < 64; t++) {
                const s0 = r(w[t-15], 7) ^ r(w[t-15], 18) ^ (w[t-15] >>> 3);
                const s1 = r(w[t-2], 17) ^ r(w[t-2], 19) ^ (w[t-2] >>> 10);
                w[t] = (w[t-16] + s0 + w[t-7] + s1) | 0;
            }
            let [a, b, c, d, e, f, g, h] = H;
            for (let t = 0; t < 64; t++) {
                const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) | 0;
                const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
                h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
            }
            H = H.map((v, k) => (v + [a, b, c, d, e, f, g, h][k]) | 0);
        }
        return H.map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
    }

    // ==================== AUTHENTICATION ====================
    // NOTE: GitHub Pages is static, so this login only hides the dashboard UI.
    // Real write protection is the GitHub token asked for at deploy time.
    // Passwords are stored as SHA-256 hashes (not plain text). To change the password,
    // put the SHA-256 hex of the new password here.
    const AUTH = {
        credentials: {
            'admin': '0edac746bb6f46e10badc840adeac1f1442798aefc02a333716fc6a604d109a6'
        },

        async hash(text) {
            const bytes = new TextEncoder().encode(text);
            if (window.crypto && crypto.subtle) {
                try {
                    const buf = await crypto.subtle.digest('SHA-256', bytes);
                    return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
                } catch (e) { /* fall through to JS implementation */ }
            }
            return sha256Fallback(bytes);
        },

        async check(username, password) {
            const expected = this.credentials[username];
            return !!expected && expected === await this.hash(password);
        }
    };

    // ==================== GITHUB TOKEN (needed to publish) ====================
    const GH_TOKEN_KEY = 'portfolio_cms_gh_token';
    const GitHubToken = {
        get() { return Storage.get(GH_TOKEN_KEY); },
        clear() { Storage.remove(GH_TOKEN_KEY); },
        async ensure() {
            const saved = this.get();
            if (saved) return saved;
            const pat = (prompt(
                'Untuk mempublikasikan perubahan, tempel GitHub token Anda:\n\n' +
                'Buat di: github.com/settings/personal-access-tokens/new\n' +
                '• Repository access: Only select repositories → porto\n' +
                '• Permissions: Contents → Read and write\n\n' +
                'Token hanya disimpan di browser ini.'
            ) || '').trim();
            if (!pat) return null;
            const res = await fetch('https://api.github.com/user', {
                headers: { 'Authorization': `Bearer ${pat}`, 'Accept': 'application/vnd.github.v3+json' }
            });
            if (!res.ok) {
                alert('Token tidak valid atau kedaluwarsa.');
                return null;
            }
            Storage.set(GH_TOKEN_KEY, pat);
            return pat;
        }
    };

    // ==================== GITHUB API (for deploy only) ====================
    const GitHubAPI = {
        async request(token, endpoint, options = {}) {
            const url = endpoint.startsWith('http') ? endpoint : `${CONFIG.github.apiBase}${endpoint}`;
            const response = await fetch(url, {
                ...options,
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Accept': 'application/vnd.github.v3+json',
                    'Content-Type': 'application/json',
                    ...options.headers
                }
            });

            if (!response.ok) {
                const error = await response.json().catch(() => ({ message: response.statusText }));
                throw new Error(`GitHub API Error: ${error.message || response.statusText}`);
            }

            if (response.status === 204) return null;
            return response.json();
        },

        async getFile(token, owner, repo, path, branch = 'main') {
            return this.request(token, `/repos/${owner}/${repo}/contents/${path}?ref=${branch}`);
        },

        async updateFile(token, owner, repo, path, content, message, branch = 'main', sha) {
            const body = {
                message,
                content: btoa(unescape(encodeURIComponent(content))),
                branch
            };
            if (sha) body.sha = sha;
            return this.request(token, `/repos/${owner}/${repo}/contents/${path}`, {
                method: 'PUT',
                body: JSON.stringify(body)
            });
        },

        async createFile(token, owner, repo, path, content, message, branch = 'main') {
            return this.request(token, `/repos/${owner}/${repo}/contents/${path}`, {
                method: 'PUT',
                body: JSON.stringify({
                    message,
                    content: btoa(unescape(encodeURIComponent(content))),
                    branch
                })
            });
        }
    };

    // ==================== CONTENT MANAGEMENT ====================
    const ContentManager = {
        async load() {
            try {
                // When logged in, read straight from the repo: the Pages copy can be minutes stale
                const ghToken = GitHubToken.get();
                if (ghToken) {
                    try {
                        const cfg = Storage.get(CONFIG.storage.configKey) || {};
                        const owner = cfg.owner || 'khairulkh';
                        const repo = cfg.repo || 'porto';
                        const branch = cfg.branch || 'main';
                        const filePath = (cfg.path || '/').replace(/^\//, '') + 'data/content.json';
                        const res = await fetch(`${CONFIG.github.apiBase}/repos/${owner}/${repo}/contents/${filePath}?ref=${branch}`, {
                            headers: { 'Authorization': `Bearer ${ghToken}`, 'Accept': 'application/vnd.github.raw+json' },
                            cache: 'no-store'
                        });
                        if (res.ok) {
                            state.content = await res.json();
                            state.draft = JSON.parse(JSON.stringify(state.content));
                            return state.content;
                        }
                    } catch (apiError) {
                        console.warn('Repo load failed, using site copy:', apiError);
                    }
                }
                const response = await fetch(CONFIG.contentPath, { cache: 'no-store' });
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                state.content = await response.json();
                state.draft = JSON.parse(JSON.stringify(state.content)); // Deep clone
                return state.content;
            } catch (error) {
                console.error('Failed to load content:', error);
                // Load from draft if available
                const draft = Storage.get(CONFIG.storage.draftKey);
                if (draft) {
                    state.content = draft;
                    state.draft = JSON.parse(JSON.stringify(draft));
                    return state.draft;
                }
                throw error;
            }
        },

        saveDraft() {
            Storage.set(CONFIG.storage.draftKey, state.draft);
            this.updateStats();
            this.showToast('Draft saved locally', 'success');
        },

        getDraft() {
            return state.draft;
        },

        updateDraft(updates) {
            state.draft = { ...state.draft, ...updates };
            state.draft.meta = {
                ...state.draft.meta,
                version: this.incrementVersion(state.draft.meta?.version || '1.0.0'),
                lastUpdated: new Date().toISOString(),
                updatedBy: state.user?.login || 'local'
            };
        },

        incrementVersion(version) {
            const parts = version.split('.').map(Number);
            parts[2] = (parts[2] || 0) + 1;
            return parts.join('.');
        },

        async deployToGitHub(token, owner, repo, branch, path, message) {
            const content = JSON.stringify(state.draft, null, 2);
            const filePath = path.replace(/^\//, '') + 'data/content.json';

            // Try to get existing file SHA
            let sha = null;
            try {
                const fileData = await GitHubAPI.getFile(token, owner, repo, filePath, branch);
                sha = fileData.sha;
            } catch { /* file doesn't exist */ }

            if (sha) {
                await GitHubAPI.updateFile(token, owner, repo, filePath, content, message, branch, sha);
            } else {
                await GitHubAPI.createFile(token, owner, repo, filePath, content, message, branch);
            }

            // Clear draft after successful deploy
            state.content = JSON.parse(JSON.stringify(state.draft));
            Storage.remove(CONFIG.storage.draftKey);
            this.updateStats();
        },

        updateStats() {
            const data = state.draft || state.content;
            if (!data) return;

            setText('#stat-profile', data.profile ? '4' : '0'); // name, tagline, shortBio, fullBio
            setText('#stat-social', data.social?.filter(s => s.enabled).length || 0);
            setText('#stat-services', data.services?.filter(s => s.enabled).length || 0);
            setText('#stat-projects', data.projects?.filter(p => p.enabled).length || 0);
        },

        showToast(message, type = 'info') {
            // Simple toast implementation
            const toast = document.createElement('div');
            toast.className = `toast toast-${type}`;
            toast.textContent = message;
            Object.assign(toast.style, {
                position: 'fixed',
                bottom: '24px',
                right: '24px',
                padding: '12px 20px',
                borderRadius: '8px',
                background: type === 'success' ? 'var(--admin-success-bg)' : 'var(--admin-primary-bg)',
                color: type === 'success' ? 'var(--admin-success)' : 'var(--admin-primary)',
                border: `1px solid ${type === 'success' ? 'var(--admin-success)' : 'var(--admin-primary)'}`,
                zIndex: '2000',
                fontSize: '13px',
                fontWeight: '500',
                boxShadow: 'var(--admin-shadow)',
                animation: 'slideIn 0.3s ease'
            });
            document.body.appendChild(toast);
            setTimeout(() => {
                toast.style.animation = 'slideOut 0.3s ease';
                setTimeout(() => toast.remove(), 300);
            }, 3000);
        }
    };

    // Add toast animations
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideIn { from { opacity: 0; transform: translateX(100%); } to { opacity: 1; transform: translateX(0); } }
        @keyframes slideOut { from { opacity: 1; transform: translateX(0); } to { opacity: 0; transform: translateX(100%); } }
    `;
    document.head.appendChild(style);

    // ==================== RENDER FUNCTIONS ====================
    function renderProfileForm() {
        const p = state.draft?.profile || {};
        setValue('#profile-name', p.name || '');
        setValue('#profile-tagline', p.tagline || '');
        setValue('#profile-short-bio', p.shortBio || '');
        setValue('#profile-avatar', p.avatar || '');
        setValue('#profile-cv', p.cvFile || '');
        setValue('#profile-cv-name', p.cvFileName || '');

        const bioContainer = document.getElementById('bio-paragraphs');
        if (bioContainer && p.fullBio) {
            bioContainer.innerHTML = p.fullBio.map((para, i) => `
                <div class="dynamic-field">
                    <textarea name="bio-${i}" data-index="${i}" placeholder="Paragraph ${i + 1}">${escapeHtml(para)}</textarea>
                    <button type="button" class="btn-icon" data-action="remove-bio" data-index="${i}" aria-label="Remove paragraph">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"/>
                            <line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                    </button>
                </div>
            `).join('');
        }
    }

    function renderSocialList() {
        const container = document.getElementById('social-list');
        if (!container) return;

        const social = state.draft?.social || [];
        container.innerHTML = social.map((s, i) => `
            <div class="list-item" data-id="${s.id}" data-index="${i}">
                <button class="item-drag" aria-label="Drag to reorder">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="3" y1="6" x2="21" y2="6"/>
                        <line x1="3" y1="12" x2="21" y2="12"/>
                        <line x1="3" y1="18" x2="21" y2="18"/>
                    </svg>
                </button>
                <div class="item-info">
                    <div class="item-title">
                        <i class="bx ${s.icon}" style="margin-right: 8px;"></i>
                        ${s.label}
                    </div>
                    <div class="item-subtitle">${s.url}</div>
                </div>
                <label class="item-toggle ${s.enabled ? 'active' : ''}" data-action="toggle-social" data-index="${i}" aria-label="${s.enabled ? 'Disable' : 'Enable'} ${s.label}"></label>
                <div class="item-actions">
                    <button class="btn btn-secondary btn-sm" data-action="edit-social" data-index="${i}" aria-label="Edit ${s.label}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                    </button>
                    <button class="btn btn-secondary btn-sm" data-action="delete-social" data-index="${i}" aria-label="Delete ${s.label}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                    </button>
                </div>
            </div>
        `).join('');
    }

    function renderServicesList() {
        const container = document.getElementById('services-list');
        if (!container) return;

        const services = state.draft?.services || [];
        container.innerHTML = services.map((s, i) => `
            <div class="list-item" data-id="${s.id}" data-index="${i}">
                <button class="item-drag" aria-label="Drag to reorder">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="3" y1="6" x2="21" y2="6"/>
                        <line x1="3" y1="12" x2="21" y2="12"/>
                        <line x1="3" y1="18" x2="21" y2="18"/>
                    </svg>
                </button>
                <div class="item-info">
                    <div class="item-title">
                        <i class="bx ${s.icon}" style="margin-right: 8px;"></i>
                        ${s.title}
                    </div>
                    <div class="item-subtitle">${s.description.substring(0, 80)}...</div>
                </div>
                <label class="item-toggle ${s.enabled ? 'active' : ''}" data-action="toggle-service" data-index="${i}" aria-label="${s.enabled ? 'Disable' : 'Enable'} ${s.title}"></label>
                <div class="item-actions">
                    <button class="btn btn-secondary btn-sm" data-action="edit-service" data-index="${i}" aria-label="Edit ${s.title}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                    </button>
                    <button class="btn btn-secondary btn-sm" data-action="delete-service" data-index="${i}" aria-label="Delete ${s.title}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                    </button>
                </div>
            </div>
        `).join('');
    }

    function renderProjectsList() {
        const container = document.getElementById('projects-list');
        if (!container) return;

        const projects = state.draft?.projects || [];
        container.innerHTML = projects.map((p, i) => `
            <div class="list-item" data-id="${p.id}" data-index="${i}">
                <button class="item-drag" aria-label="Drag to reorder">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="3" y1="6" x2="21" y2="6"/>
                        <line x1="3" y1="12" x2="21" y2="12"/>
                        <line x1="3" y1="18" x2="21" y2="18"/>
                    </svg>
                </button>
                <div class="item-info">
                    <div class="item-title">${p.title}</div>
                    <div class="item-subtitle">${p.tech?.slice(0, 3).join(', ') || 'No tech'}${p.tech && p.tech.length > 3 ? '...' : ''}</div>
                </div>
                <label class="item-toggle ${p.enabled ? 'active' : ''}" data-action="toggle-project" data-index="${i}" aria-label="${p.enabled ? 'Disable' : 'Enable'} ${p.title}"></label>
                <div class="item-actions">
                    <button class="btn btn-secondary btn-sm" data-action="edit-project" data-index="${i}" aria-label="Edit ${p.title}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                    </button>
                    <button class="btn btn-secondary btn-sm" data-action="delete-project" data-index="${i}" aria-label="Delete ${p.title}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                    </button>
                </div>
            </div>
        `).join('');
    }

    function renderContactFields() {
        const container = document.getElementById('contact-fields-list');
        if (!container) return;

        const fields = state.draft?.contact?.fields || [];
        container.innerHTML = fields.filter(f => f.id !== 'message').map((f, i) => `
            <div class="dynamic-field">
                <input type="text" name="field-id-${i}" value="${f.id}" placeholder="Field ID (e.g., name)" data-action="field-id" data-index="${i}">
                <input type="text" name="field-label-${i}" value="${f.label}" placeholder="Label" data-action="field-label" data-index="${i}">
                <select name="field-type-${i}" data-action="field-type" data-index="${i}">
                    <option value="text" ${f.type === 'text' ? 'selected' : ''}>Text</option>
                    <option value="email" ${f.type === 'email' ? 'selected' : ''}>Email</option>
                    <option value="tel" ${f.type === 'tel' ? 'selected' : ''}>Phone</option>
                    <option value="textarea" ${f.type === 'textarea' ? 'selected' : ''}>Textarea</option>
                </select>
                <input type="text" name="field-placeholder-${i}" value="${f.placeholder || ''}" placeholder="Placeholder" data-action="field-placeholder" data-index="${i}">
                <label style="display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--admin-text-muted);">
                    <input type="checkbox" name="field-required-${i}" ${f.required ? 'checked' : ''} data-action="field-required" data-index="${i}"> Required
                </label>
                <button type="button" class="btn-icon" data-action="delete-field" data-index="${i}" aria-label="Delete field">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="18" y1="6" x2="6" y2="18"/>
                        <line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                </button>
            </div>
        `).join('');
    }

    function renderSEOForm() {
        const site = state.draft?.site || {};
        setValue('#seo-title', site.title || '');
        setValue('#seo-description', site.description || '');
        setValue('#seo-og-image', site.ogImage || '');
        setValue('#seo-keywords', site.keywords || '');
        setValue('#seo-author', site.author || '');
    }

    function renderThemeForm() {
        const theme = state.draft?.theme || {};
        setValue('#theme-primary', theme.primaryColor || '#ff6a00');
        setValue('#theme-primary-text', theme.primaryColor || '#ff6a00');
        setValue('#theme-gradient', theme.primaryGradient || 'linear-gradient(270deg, #ff6a00, #ee0e0e)');
        setValue('#theme-bg', theme.bgColor || '#1f242d');
        setValue('#theme-bg-text', theme.bgColor || '#1f242d');
        setValue('#theme-secondary-bg', theme.secondBgColor || '#323946');
        setValue('#theme-secondary-bg-text', theme.secondBgColor || '#323946');
        setValue('#theme-text', theme.textColor || '#fff');
        setValue('#theme-text-text', theme.textColor || '#fff');
        setValue('#theme-text-muted', theme.textMuted || '#cbd5e1');
        setValue('#theme-text-muted-text', theme.textMuted || '#cbd5e1');
        setValue('#theme-font', theme.fontFamily || "'Poppins', sans-serif");
    }

    function renderDeployConfig() {
        const config = Storage.get(CONFIG.storage.configKey) || {};
        setValue('#deploy-owner', config.owner || 'khairulkh');
        setValue('#deploy-repo', config.repo || 'porto');
        setValue('#deploy-branch', config.branch || 'main');
        setValue('#deploy-path', config.path || '/');
    }

    function saveDeployConfig() {
        const config = {
            owner: getValue('#deploy-owner'),
            repo: getValue('#deploy-repo'),
            branch: getValue('#deploy-branch'),
            path: getValue('#deploy-path')
        };
        Storage.set(CONFIG.storage.configKey, config);
    }

    // ==================== MODAL FORMS ====================
    const ModalForms = {
        social: (item = null, index = null) => ({
            title: item ? 'Edit Social Link' : 'Add Social Link',
            fields: [
                { name: 'id', label: 'ID (unique)', type: 'text', required: true, value: item?.id || '', disabled: !!item },
                { name: 'label', label: 'Label', type: 'text', required: true, value: item?.label || '' },
                { name: 'icon', label: 'Boxicons Class', type: 'text', required: true, value: item?.icon || 'bxl-github', placeholder: 'e.g., bxl-linkedin, bxl-instagram' },
                { name: 'url', label: 'URL', type: 'url', required: true, value: item?.url || '' },
                { name: 'enabled', label: 'Enabled', type: 'checkbox', value: item?.enabled ?? true }
            ],
            submit: (data) => {
                const social = state.draft.social || [];
                if (index !== null) {
                    social[index] = { ...social[index], ...data };
                } else {
                    social.push({ ...data, id: data.id || data.label.toLowerCase().replace(/\s+/g, '-') });
                }
                ContentManager.updateDraft({ social });
                renderSocialList();
            }
        }),

        service: (item = null, index = null) => ({
            title: item ? 'Edit Service' : 'Add Service',
            fields: [
                { name: 'id', label: 'ID (unique)', type: 'text', required: true, value: item?.id || '', disabled: !!item },
                { name: 'icon', label: 'Boxicons Class', type: 'text', required: true, value: item?.icon || 'bx-line-chart', placeholder: 'e.g., bx-store-alt, bx-code-alt' },
                { name: 'title', label: 'Title', type: 'text', required: true, value: item?.title || '' },
                { name: 'description', label: 'Description', type: 'textarea', required: true, value: item?.description || '', rows: 4 },
                { name: 'enabled', label: 'Enabled', type: 'checkbox', value: item?.enabled ?? true }
            ],
            submit: (data) => {
                const services = state.draft.services || [];
                if (index !== null) {
                    services[index] = { ...services[index], ...data };
                } else {
                    services.push({ ...data, id: data.id || data.title.toLowerCase().replace(/\s+/g, '-') });
                }
                ContentManager.updateDraft({ services });
                renderServicesList();
            }
        }),

        project: (item = null, index = null) => ({
            title: item ? 'Edit Project' : 'Add Project',
            fields: [
                { name: 'id', label: 'ID (unique)', type: 'text', required: true, value: item?.id || '', disabled: !!item },
                { name: 'title', label: 'Title', type: 'text', required: true, value: item?.title || '' },
                { name: 'description', label: 'Full Description', type: 'textarea', required: true, value: item?.description || '', rows: 5 },
                { name: 'shortDescription', label: 'Short Description (Card)', type: 'textarea', required: true, value: item?.shortDescription || '', rows: 3 },
                { name: 'image', label: 'Image Path', type: 'text', required: true, value: item?.image || 'images/project.jpg', placeholder: 'Relative path from root' },
                { name: 'tech', label: 'Tech Stack (comma separated)', type: 'text', required: false, value: item?.tech?.join(', ') || '', placeholder: 'Python, React, PostgreSQL' },
                { name: 'links', label: 'Links (JSON)', type: 'textarea', required: false, value: item?.links ? JSON.stringify(item.links, null, 2) : JSON.stringify([{ label: 'GitHub', url: '#', primary: true }], null, 2), rows: 5 },
                { name: 'enabled', label: 'Enabled', type: 'checkbox', value: item?.enabled ?? true }
            ],
            submit: (data) => {
                const projects = state.draft.projects || [];
                const parsedTech = data.tech.split(',').map(t => t.trim()).filter(Boolean);
                let parsedLinks;
                try {
                    parsedLinks = JSON.parse(data.links);
                } catch {
                    parsedLinks = [{ label: 'GitHub', url: '#', primary: true }];
                }

                const projectData = { ...data, tech: parsedTech, links: parsedLinks };
                delete projectData.techRaw;
                delete projectData.linksRaw;

                if (index !== null) {
                    projects[index] = { ...projects[index], ...projectData };
                } else {
                    projects.push({ ...projectData, id: data.id || data.title.toLowerCase().replace(/\s+/g, '-') });
                }
                ContentManager.updateDraft({ projects });
                renderProjectsList();
            }
        })
    };

    function openModal(type, item = null, index = null) {
        const config = ModalForms[type]?.(item, index);
        if (!config) return;

        state.editingType = type;
        state.editingIndex = index;

        els.modalTitle.textContent = config.title;
        els.modalBody.innerHTML = config.fields.map(f => {
            if (f.type === 'checkbox') {
                return `
                    <div class="form-group">
                        <label style="display: flex; align-items: center; gap: 10px; cursor: pointer;">
                            <input type="checkbox" name="${f.name}" ${f.value ? 'checked' : ''}>
                            <span>${f.label}</span>
                        </label>
                    </div>
                `;
            }
            if (f.type === 'textarea') {
                return `
                    <div class="form-group">
                        <label for="modal-${f.name}">${f.label}${f.required ? ' *' : ''}</label>
                        <textarea id="modal-${f.name}" name="${f.name}" rows="${f.rows || 3}" ${f.required ? 'required' : ''} ${f.disabled ? 'disabled' : ''} placeholder="${f.placeholder || ''}">${escapeHtml(f.value || '')}</textarea>
                    </div>
                `;
            }
            return `
                <div class="form-group">
                    <label for="modal-${f.name}">${f.label}${f.required ? ' *' : ''}</label>
                    <input type="${f.type}" id="modal-${f.name}" name="${f.name}" ${f.required ? 'required' : ''} ${f.disabled ? 'disabled' : ''} value="${escapeHtml(f.value || '')}" placeholder="${f.placeholder || ''}">
                </div>
            `;
        }).join('');

        // Store submit handler
        els.modalForm.onsubmit = (e) => {
            e.preventDefault();
            const formData = new FormData(els.modalForm);
            const data = Object.fromEntries(formData);
            // Convert checkboxes
            config.fields.filter(f => f.type === 'checkbox').forEach(f => {
                data[f.name] = formData.has(f.name);
            });
            config.submit(data);
            closeModal();
        };

        show(els.itemModal);
        // Focus first input
        setTimeout(() => els.modalBody.querySelector('input, textarea, select')?.focus(), 100);
    }

    function closeModal() {
        hide(els.itemModal);
        els.modalForm.reset();
        state.editingType = null;
        state.editingIndex = null;
    }

    // ==================== EVENT HANDLERS ====================
    function setupEventListeners() {
        // Auth form submit
        const authError = document.getElementById('auth-error');
        const showAuthError = (msg) => { if (authError) { authError.textContent = msg; authError.hidden = !msg; } };
        els.authForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            showAuthError('');
            const username = els.authUsername.value.trim().toLowerCase();
            const password = els.authPassword.value.trim();

            let ok = false;
            try {
                ok = await AUTH.check(username, password);
            } catch (err) {
                console.error('Login error:', err);
                showAuthError('Terjadi kesalahan di browser ini: ' + err.message);
                return;
            }

            if (ok) {
                // Success - local UI session (publishing uses the GitHub token)
                state.token = 'local-session-' + Date.now();
                state.user = { login: username, name: username };
                Storage.set(CONFIG.storage.tokenKey, state.token);
                Storage.set(CONFIG.storage.userKey, state.user);
                completeAuth();
            } else {
                showAuthError('Username atau sandi salah.');
                els.authPassword.value = '';
                els.authPassword.focus();
            }
        });

        // Logout
        els.logoutBtn.addEventListener('click', () => {
            state.token = null;
            state.user = null;
            Storage.remove(CONFIG.storage.tokenKey);
            Storage.remove(CONFIG.storage.userKey);
            GitHubToken.clear();
            hide(els.dashboard);
            show(els.authScreen);
            hide(els.userDropdown);
            els.authForm.reset();
        });

        // User menu toggle
        els.userAvatarBtn.addEventListener('click', () => {
            toggle(els.userDropdown);
        });

        // Close dropdown on outside click
        document.addEventListener('click', (e) => {
            if (!els.userAvatarBtn?.contains(e.target) && !els.userDropdown?.contains(e.target)) {
                hide(els.userDropdown);
            }
        });

        // Sidebar toggle (mobile)
        els.sidebarToggle.addEventListener('click', () => {
            els.sidebar.classList.toggle('open');
        });

        // Navigation
        els.navItems.forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const section = item.dataset.section;
                switchSection(section);
                els.sidebar.classList.remove('open');
            });
        });

        // Save draft
        els.saveDraftBtn.addEventListener('click', () => {
            ContentManager.saveDraft();
        });

        // Preview site
        els.previewBtn.addEventListener('click', () => {
            window.open('../index.html', '_blank');
        });

        // View JSON
        els.jsonBtn.addEventListener('click', () => {
            els.jsonViewer.textContent = JSON.stringify(state.draft, null, 2);
            show(els.jsonModal);
        });

        els.jsonModalClose.addEventListener('click', () => hide(els.jsonModal));
        els.jsonCopy.addEventListener('click', () => {
            navigator.clipboard.writeText(JSON.stringify(state.draft, null, 2));
            ContentManager.showToast('JSON copied to clipboard', 'success');
        });
        els.jsonDownload.addEventListener('click', () => {
            const blob = new Blob([JSON.stringify(state.draft, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'content.json';
            a.click();
            URL.revokeObjectURL(url);
        });
        els.jsonValidate.addEventListener('click', () => {
            try {
                JSON.parse(els.jsonViewer.textContent);
                ContentManager.showToast('JSON is valid', 'success');
            } catch (e) {
                ContentManager.showToast('Invalid JSON: ' + e.message, 'error');
            }
        });

        // Profile form
        document.getElementById('profile-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const bioParas = Array.from(document.querySelectorAll('#bio-paragraphs textarea'))
                .map(t => t.value);
            const data = {
                profile: {
                    name: getValue('#profile-name'),
                    tagline: getValue('#profile-tagline'),
                    shortBio: getValue('#profile-short-bio'),
                    fullBio: bioParas,
                    avatar: getValue('#profile-avatar'),
                    cvFile: getValue('#profile-cv'),
                    cvFileName: getValue('#profile-cv-name')
                }
            };
            ContentManager.updateDraft(data);
            ContentManager.showToast('Profile updated', 'success');
        });

        document.getElementById('add-bio-paragraph').addEventListener('click', () => {
            const container = document.getElementById('bio-paragraphs');
            const index = container.children.length;
            container.insertAdjacentHTML('beforeend', `
                <div class="dynamic-field">
                    <textarea name="bio-${index}" data-index="${index}" placeholder="Paragraph ${index + 1}"></textarea>
                    <button type="button" class="btn-icon" data-action="remove-bio" data-index="${index}" aria-label="Remove paragraph">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"/>
                            <line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                    </button>
                </div>
            `);
        });

        // Bio paragraph removal (delegated)
        document.getElementById('bio-paragraphs').addEventListener('click', (e) => {
            if (e.target.closest('[data-action="remove-bio"]')) {
                e.target.closest('.dynamic-field').remove();
            }
        });

        // Social: Add
        document.getElementById('add-social').addEventListener('click', () => openModal('social'));

        // Social list actions (delegated)
        document.getElementById('social-list').addEventListener('click', (e) => {
            const btn = e.target.closest('[data-action]');
            if (!btn) return;
            const index = parseInt(btn.dataset.index);
            const action = btn.dataset.action;

            if (action === 'edit-social') {
                openModal('social', state.draft.social[index], index);
            } else if (action === 'delete-social') {
                if (confirm('Delete this social link?')) {
                    state.draft.social.splice(index, 1);
                    ContentManager.updateDraft({ social: state.draft.social });
                    renderSocialList();
                }
            } else if (action === 'toggle-social') {
                state.draft.social[index].enabled = !state.draft.social[index].enabled;
                ContentManager.updateDraft({ social: state.draft.social });
                renderSocialList();
            }
        });

        // Services: Add
        document.getElementById('add-service').addEventListener('click', () => openModal('service'));

        // Services list actions
        document.getElementById('services-list').addEventListener('click', (e) => {
            const btn = e.target.closest('[data-action]');
            if (!btn) return;
            const index = parseInt(btn.dataset.index);
            const action = btn.dataset.action;

            if (action === 'edit-service') {
                openModal('service', state.draft.services[index], index);
            } else if (action === 'delete-service') {
                if (confirm('Delete this service?')) {
                    state.draft.services.splice(index, 1);
                    ContentManager.updateDraft({ services: state.draft.services });
                    renderServicesList();
                }
            } else if (action === 'toggle-service') {
                state.draft.services[index].enabled = !state.draft.services[index].enabled;
                ContentManager.updateDraft({ services: state.draft.services });
                renderServicesList();
            }
        });

        // Projects: Add
        document.getElementById('add-project').addEventListener('click', () => openModal('project'));

        // Projects list actions
        document.getElementById('projects-list').addEventListener('click', (e) => {
            const btn = e.target.closest('[data-action]');
            if (!btn) return;
            const index = parseInt(btn.dataset.index);
            const action = btn.dataset.action;

            if (action === 'edit-project') {
                openModal('project', state.draft.projects[index], index);
            } else if (action === 'delete-project') {
                if (confirm('Delete this project?')) {
                    state.draft.projects.splice(index, 1);
                    ContentManager.updateDraft({ projects: state.draft.projects });
                    renderProjectsList();
                }
            } else if (action === 'toggle-project') {
                state.draft.projects[index].enabled = !state.draft.projects[index].enabled;
                ContentManager.updateDraft({ projects: state.draft.projects });
                renderProjectsList();
            }
        });

        // Contact form admin
        document.getElementById('contact-form-admin').addEventListener('submit', (e) => {
            e.preventDefault();
            // Collect dynamic fields
            const fields = Array.from(document.querySelectorAll('#contact-fields-list .dynamic-field')).map((row, i) => ({
                id: row.querySelector('[data-action="field-id"]')?.value || `field-${i}`,
                label: row.querySelector('[data-action="field-label"]')?.value || '',
                type: row.querySelector('[data-action="field-type"]')?.value || 'text',
                placeholder: row.querySelector('[data-action="field-placeholder"]')?.value || '',
                required: row.querySelector('[data-action="field-required"]')?.checked || false
            }));

            // Add message field back
            fields.push({
                id: 'message',
                label: 'Your Message',
                type: 'textarea',
                placeholder: 'Your Message Here...',
                required: true,
                rows: 6
            });

            const data = {
                contact: {
                    formEndpoint: getValue('#contact-endpoint'),
                    fields,
                    submitText: getValue('#contact-submit-text'),
                    successMessage: getValue('#contact-success-msg'),
                    errorMessage: getValue('#contact-error-msg'),
                    demoMessage: getValue('#contact-demo-msg')
                }
            };
            ContentManager.updateDraft(data);
            ContentManager.showToast('Contact settings saved', 'success');
        });

        document.getElementById('add-contact-field').addEventListener('click', () => {
            const container = document.getElementById('contact-fields-list');
            const index = container.children.length;
            container.insertAdjacentHTML('beforeend', `
                <div class="dynamic-field">
                    <input type="text" name="field-id-${index}" value="field-${index}" placeholder="Field ID" data-action="field-id" data-index="${index}">
                    <input type="text" name="field-label-${index}" placeholder="Label" data-action="field-label" data-index="${index}">
                    <select name="field-type-${index}" data-action="field-type" data-index="${index}">
                        <option value="text">Text</option>
                        <option value="email">Email</option>
                        <option value="tel">Phone</option>
                        <option value="textarea">Textarea</option>
                    </select>
                    <input type="text" name="field-placeholder-${index}" placeholder="Placeholder" data-action="field-placeholder" data-index="${index}">
                    <label style="display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--admin-text-muted);">
                        <input type="checkbox" name="field-required-${index}" data-action="field-required" data-index="${index}"> Required
                    </label>
                    <button type="button" class="btn-icon" data-action="delete-field" data-index="${index}" aria-label="Delete field">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"/>
                            <line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                    </button>
                </div>
            `);
        });

        document.getElementById('contact-fields-list').addEventListener('click', (e) => {
            if (e.target.closest('[data-action="delete-field"]')) {
                e.target.closest('.dynamic-field').remove();
            }
        });

        // SEO & Theme tabs
        els.tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const tab = btn.dataset.tab;
                els.tabBtns.forEach(b => b.classList.toggle('active', b === btn));
                els.tabPanels.forEach(p => toggle(p, p.id === `tab-${tab}`));
            });
        });

        // SEO form
        document.getElementById('seo-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const data = {
                site: {
                    title: getValue('#seo-title'),
                    description: getValue('#seo-description'),
                    ogImage: getValue('#seo-og-image'),
                    keywords: getValue('#seo-keywords'),
                    author: getValue('#seo-author')
                }
            };
            ContentManager.updateDraft(data);
            ContentManager.showToast('SEO settings saved', 'success');
        });

        // Theme form - sync color inputs
        ['primary', 'bg', 'secondary-bg', 'text', 'text-muted'].forEach(name => {
            const colorInput = document.getElementById(`theme-${name}`);
            const textInput = document.getElementById(`theme-${name}-text`);
            if (colorInput && textInput) {
                colorInput.addEventListener('input', () => textInput.value = colorInput.value);
                textInput.addEventListener('input', () => colorInput.value = textInput.value);
            }
        });

        document.getElementById('seo-form').addEventListener('submit', (e) => {
            // Also handle theme tab submit
            const activeTab = document.querySelector('.tab-btn.active')?.dataset.tab;
            if (activeTab === 'theme') {
                e.preventDefault();
                const data = {
                    theme: {
                        primaryColor: getValue('#theme-primary'),
                        primaryGradient: getValue('#theme-gradient'),
                        bgColor: getValue('#theme-bg'),
                        secondBgColor: getValue('#theme-secondary-bg'),
                        textColor: getValue('#theme-text'),
                        textMuted: getValue('#theme-text-muted'),
                        fontFamily: getValue('#theme-font')
                    }
                };
                ContentManager.updateDraft(data);
                ContentManager.showToast('Theme settings saved', 'success');
            }
        });

        // Deploy config save on input
        ['deploy-owner', 'deploy-repo', 'deploy-branch', 'deploy-path'].forEach(id => {
            document.getElementById(id).addEventListener('change', saveDeployConfig);
        });

        // Deploy button
        els.deployBtn.addEventListener('click', async () => {
            if (!state.token) {
                ContentManager.showToast('Silakan masuk dulu', 'error');
                return;
            }

            const ghToken = await GitHubToken.ensure();
            if (!ghToken) {
                ContentManager.showToast('Deploy dibatalkan: GitHub token diperlukan', 'error');
                return;
            }

            const owner = getValue('#deploy-owner');
            const repo = getValue('#deploy-repo');
            const branch = getValue('#deploy-branch');
            const path = getValue('#deploy-path');

            if (!owner || !repo) {
                ContentManager.showToast('Repository owner and name required', 'error');
                return;
            }

            saveDeployConfig();
            await performDeploy(ghToken, owner, repo, branch, path);
        });

        els.deployDryRun.addEventListener('click', () => {
            const changes = computeDiff(state.content, state.draft);
            els.deployLogContent.textContent = changes.length
                ? changes.map(c => `- ${c.path}: ${c.type}`).join('\n')
                : 'No changes detected';
            show(els.deployLog);
        });

        // Modal close
        els.modalClose.addEventListener('click', closeModal);
        els.modalCancel.addEventListener('click', closeModal);
        els.itemModal.addEventListener('click', (e) => {
            if (e.target === els.itemModal) closeModal();
        });

        // Keyboard: Escape to close modals
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                hide(els.itemModal);
                hide(els.jsonModal);
                hide(els.userDropdown);
            }
        });
    }

    function switchSection(section) {
        // Update nav
        els.navItems.forEach(item => {
            item.classList.toggle('active', item.dataset.section === section);
        });

        // Update sections
        els.sections.forEach(sec => {
            toggle(sec, sec.id === `section-${section}`);
        });

        state.currentSection = section;

        // Re-render section content
        if (section === 'profile') renderProfileForm();
        else if (section === 'social') renderSocialList();
        else if (section === 'services') renderServicesList();
        else if (section === 'projects') renderProjectsList();
        else if (section === 'contact') renderContactFields();
        else if (section === 'seo') { renderSEOForm(); renderThemeForm(); }
        else if (section === 'deploy') renderDeployConfig();
    }

    // ==================== DEPLOY LOGIC ====================
    function computeDiff(oldData, newData) {
        const changes = [];
        function diff(obj1, obj2, path = '') {
            if (!obj1 && !obj2) return;
            if (!obj1) { changes.push({ path, type: 'added' }); return; }
            if (!obj2) { changes.push({ path, type: 'removed' }); return; }

            const keys = new Set([...Object.keys(obj1), ...Object.keys(obj2)]);
            for (const key of keys) {
                const newPath = path ? `${path}.${key}` : key;
                const v1 = obj1[key];
                const v2 = obj2[key];

                if (Array.isArray(v1) && Array.isArray(v2)) {
                    if (JSON.stringify(v1) !== JSON.stringify(v2)) {
                        changes.push({ path: newPath, type: 'modified' });
                    }
                } else if (typeof v1 === 'object' && typeof v2 === 'object') {
                    diff(v1, v2, newPath);
                } else if (v1 !== v2) {
                    changes.push({ path: newPath, type: 'modified' });
                }
            }
        }
        diff(oldData, newData);
        return changes;
    }

    async function performDeploy(token, owner, repo, branch, path) {
        const deployMessage = `chore: update portfolio content v${state.draft.meta?.version}`;

        // Update UI
        els.statusIndicator.className = 'status-indicator loading';
        els.statusTitle.textContent = 'Deploying...';
        els.statusDesc.textContent = `Pushing to ${owner}/${repo}@${branch}`;
        hide(els.deployLog);
        els.deployBtn.disabled = true;

        try {
            await ContentManager.deployToGitHub(token, owner, repo, branch, path, deployMessage);

            // Success
            els.statusIndicator.className = 'status-indicator success';
            els.statusTitle.textContent = 'Deployed successfully!';
            els.statusDesc.textContent = `Changes live at ${owner}.github.io/${repo}/`;
            ContentManager.showToast('Deployed to GitHub Pages', 'success');

            // Show log
            const log = `✅ Deployed at ${new Date().toISOString()}\n` +
                `Repository: ${owner}/${repo}\n` +
                `Branch: ${branch}\n` +
                `Commit: ${deployMessage}\n` +
                `Version: ${state.draft.meta?.version}`;
            els.deployLogContent.textContent = log;
            show(els.deployLog);

        } catch (error) {
            // Error
            els.statusIndicator.className = 'status-indicator error';
            els.statusTitle.textContent = 'Deploy failed';
            els.statusDesc.textContent = error.message;

            const log = `❌ Deploy failed at ${new Date().toISOString()}\n` +
                `Error: ${error.message}\n` +
                `Repository: ${owner}/${repo}\n` +
                `Branch: ${branch}`;
            els.deployLogContent.textContent = log;
            show(els.deployLog);
            ContentManager.showToast('Deploy failed: ' + error.message, 'error');
            // Expired/revoked token: forget it so the next deploy asks for a new one
            if (/bad credentials|401|403|resource not accessible/i.test(error.message)) GitHubToken.clear();
        } finally {
            els.deployBtn.disabled = false;
        }
    }

    // ==================== AUTH COMPLETION ====================
    function completeAuth() {
        // Update UI
        els.userName.textContent = state.user.name || state.user.login;
        els.userLogin.textContent = '@' + state.user.login;
        els.userAvatarBtn.querySelector('#user-initials').textContent =
            (state.user.name || state.user.login).split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

        hide(els.authScreen);
        show(els.dashboard);

        // Load content
        loadDashboardData();
    }

    async function loadDashboardData() {
        try {
            await ContentManager.load();
            ContentManager.updateStats();

            // Render current section
            switchSection(state.currentSection);

            console.log('✅ Dashboard loaded');
        } catch (error) {
            console.error('Failed to load dashboard data:', error);
            ContentManager.showToast('Failed to load content: ' + error.message, 'error');
        }
    }

    // ==================== INITIALIZATION ====================
    async function init() {
        // Attach handlers first so the login button always responds,
        // even if restoring an old session below fails
        try {
            setupEventListeners();
        } catch (err) {
            console.error('Failed to set up dashboard handlers:', err);
        }

        // Check for stored auth
        const storedToken = Storage.get(CONFIG.storage.tokenKey);
        const storedUser = Storage.get(CONFIG.storage.userKey);

        if (storedToken && storedUser) {
            // Validate stored token (dummy check for local session)
            if (typeof storedToken === 'string' && storedToken.startsWith('local-session-')) {
                state.token = storedToken;
                state.user = storedUser;
                completeAuth();
            } else {
                // Old PAT token - clear and show login
                Storage.remove(CONFIG.storage.tokenKey);
                Storage.remove(CONFIG.storage.userKey);
                show(els.authScreen);
            }
        } else {
            show(els.authScreen);
        }
    }

    // Start
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Expose for debugging
    window.dashboard = {
        state: () => state,
        content: () => state.draft,
        deploy: performDeploy,
        save: ContentManager.saveDraft
    };
})();