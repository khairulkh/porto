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
        githubLogin: document.getElementById('github-login'),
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

    // ==================== GITHUB OAUTH ====================
    const GitHubAuth = {
        generateState() {
            const array = new Uint8Array(16);
            crypto.getRandomValues(array);
            return Array.from(array, b => b.toString(16).padStart(2, '0')).join('');
        },

        async login() {
            const state = this.generateState();
            sessionStorage.setItem('oauth_state', state);

            const params = new URLSearchParams({
                client_id: CONFIG.github.clientId,
                redirect_uri: CONFIG.github.redirectUri,
                scope: CONFIG.github.scope,
                state: state,
                allow_signup: 'true'
            });

            window.location.href = `${CONFIG.github.authUrl}?${params.toString()}`;
        },

        async handleCallback() {
            const urlParams = new URLSearchParams(window.location.search);
            const code = urlParams.get('code');
            const returnedState = urlParams.get('state');
            const storedState = sessionStorage.getItem('oauth_state');

            if (!code || returnedState !== storedState) {
                throw new Error('Invalid OAuth callback');
            }

            sessionStorage.removeItem('oauth_state');

            // Exchange code for token
            const response = await fetch(CONFIG.github.tokenUrl, {
                method: 'POST',
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    client_id: CONFIG.github.clientId,
                    client_secret: '', // Will be filled by backend proxy or user input
                    code: code,
                    redirect_uri: CONFIG.github.redirectUri
                })
            });

            // Note: In production, client_secret should NOT be in frontend
            // Use a backend proxy or GitHub App with user-to-server flow
            // For now, we'll prompt for PAT as fallback
            if (!response.ok) {
                throw new Error('Token exchange failed - use PAT fallback');
            }

            const data = await response.json();
            return data.access_token;
        },

        async fetchUser(token) {
            const response = await fetch(`${CONFIG.github.apiBase}/user`, {
                headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/vnd.github.v3+json' }
            });
            if (!response.ok) throw new Error('Failed to fetch user');
            return response.json();
        },

        async fetchRepos(token, owner) {
            const response = await fetch(`${CONFIG.github.apiBase}/users/${owner}/repos?per_page=100`, {
                headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/vnd.github.v3+json' }
            });
            if (!response.ok) throw new Error('Failed to fetch repos');
            return response.json();
        }
    };

    // ==================== GITHUB API (with PAT fallback) ====================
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
                if (state.token) {
                    try {
                        const cfg = Storage.get(CONFIG.storage.configKey) || {};
                        const owner = cfg.owner || 'khairulkh';
                        const repo = cfg.repo || 'porto';
                        const branch = cfg.branch || 'main';
                        const filePath = (cfg.path || '/').replace(/^\//, '') + 'data/content.json';
                        const res = await fetch(`${CONFIG.github.apiBase}/repos/${owner}/${repo}/contents/${filePath}?ref=${branch}`, {
                            headers: { 'Authorization': `Bearer ${state.token}`, 'Accept': 'application/vnd.github.raw+json' },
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
        // GitHub Login
        els.githubLogin.addEventListener('click', () => {
            // For now, use PAT flow since OAuth needs backend
            showPATDialog();
        });

        // Logout
        els.logoutBtn.addEventListener('click', () => {
            state.token = null;
            state.user = null;
            Storage.remove(CONFIG.storage.tokenKey);
            Storage.remove(CONFIG.storage.userKey);
            hide(els.dashboard);
            show(els.authScreen);
            hide(els.userDropdown);
        });

        // User menu toggle
        els.userAvatarBtn.addEventListener('click', () => {
            toggle(els.userDropdown);
        });

        // Close dropdown on outside click
        document.addEventListener('click', (e) => {
            if (!els.userMenu?.contains(e.target)) {
                hide(els.userDropdown);
            }
            if (!els.itemModal?.contains(e.target) && !e.target.closest('[data-action^="edit-"], [data-action="add-"]')) {
                // Modal closes via its own handlers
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
                ContentManager.showToast('Please sign in with GitHub first', 'error');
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
            await performDeploy(state.token, owner, repo, branch, path);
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
        } finally {
            els.deployBtn.disabled = false;
        }
    }

    // ==================== PAT AUTH FLOW ====================
    function showPATDialog() {
        const pat = (prompt(
            'Tempel GitHub token Anda:\n\n' +
            'Buat di: github.com/settings/personal-access-tokens/new\n' +
            '• Repository access: Only select repositories → porto\n' +
            '• Permissions: Contents → Read and write\n\n' +
            'Token hanya disimpan di browser ini.'
        ) || '').trim();
        if (!pat) return;

        // Validate token
        validatePAT(pat).then(user => {
            state.token = pat;
            state.user = user;
            Storage.set(CONFIG.storage.tokenKey, pat);
            Storage.set(CONFIG.storage.userKey, user);
            completeAuth();
        }).catch(err => {
            alert('Token tidak valid atau kedaluwarsa: ' + err.message);
        });
    }

    async function validatePAT(token) {
        const response = await fetch('https://api.github.com/user', {
            headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/vnd.github.v3+json' }
        });
        if (!response.ok) throw new Error('Token validation failed');
        return response.json();
    }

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
        // Check for stored auth
        const storedToken = Storage.get(CONFIG.storage.tokenKey);
        const storedUser = Storage.get(CONFIG.storage.userKey);

        if (storedToken && storedUser) {
            // Validate stored token
            try {
                state.token = storedToken;
                state.user = await validatePAT(storedToken);
                Storage.set(CONFIG.storage.userKey, state.user); // Update with fresh data
                completeAuth();
            } catch {
                // Token expired/invalid
                Storage.remove(CONFIG.storage.tokenKey);
                Storage.remove(CONFIG.storage.userKey);
                show(els.authScreen);
            }
        } else {
            show(els.authScreen);
        }

        setupEventListeners();

        // Handle OAuth callback (if using OAuth flow)
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('code')) {
            // Clean URL
            window.history.replaceState({}, document.title, window.location.pathname);
            // Note: OAuth needs backend for client_secret, using PAT fallback for now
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