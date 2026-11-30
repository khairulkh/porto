// ==================== RENDER ENGINE ====================
// Fetches content.json and renders all dynamic sections

(() => {
    'use strict';

    let contentData = null;

    // ==================== FETCH CONTENT ====================
    async function fetchContent() {
        try {
            const response = await fetch('data/content.json', { cache: 'no-store' });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            contentData = await response.json();
            return contentData;
        } catch (error) {
            console.error('Failed to load content.json:', error);
            // Fallback: use embedded default (optional)
            return null;
        }
    }

    // ==================== HELPER: SET TEXT ====================
    function setText(selector, text) {
        const el = document.querySelector(selector);
        if (el) el.textContent = text;
    }

    function setHTML(selector, html) {
        const el = document.querySelector(selector);
        if (el) el.innerHTML = html;
    }

    function setAttr(selector, attr, value) {
        const el = document.querySelector(selector);
        if (el) el.setAttribute(attr, value);
    }

    // ==================== RENDER FUNCTIONS ====================
    function renderSEO(data) {
        const site = data.site;
        document.title = site.title;
        setAttr('#meta-description', 'content', site.description);
        setAttr('#og-title', 'content', site.title);
        setAttr('#og-description', 'content', site.description);
        setAttr('#og-image', 'content', site.ogImage);
        setAttr('#og-url', 'content', site.ogUrl || window.location.origin + window.location.pathname);
        setAttr('#twitter-title', 'content', site.title);
        setAttr('#twitter-description', 'content', site.description);
        setAttr('#twitter-image', 'content', site.ogImage);
        setAttr('#favicon', 'href', site.favicon);
    }

    function renderProfile(data) {
        const p = data.profile;
        setText('#logo-name', p.name);
        setAttr('#logo-link', 'aria-label', `${p.name} - Home`);
        setText('#home-name', p.name);
        setText('#home-tagline', p.tagline);
        setText('#home-bio', p.shortBio);
        setAttr('#home-avatar', 'src', p.avatar);
        setAttr('#home-avatar', 'alt', `${p.name} Profile Picture`);
        setAttr('#about-avatar', 'src', p.avatar);
        setAttr('#about-avatar', 'alt', p.name);
        setAttr('#cv-download', 'href', p.cvFile);
        setAttr('#cv-download', 'download', p.cvFileName);
    }

    function renderSocial(data, containerSelector) {
        const container = document.querySelector(containerSelector);
        if (!container) return;

        const social = data.social.filter(s => s.enabled);
        container.innerHTML = social.map(s => `
            <a href="${s.url}" target="_blank" rel="noopener noreferrer" aria-label="${s.label} Profile">
                <i class='bx ${s.icon}'></i>
            </a>
        `).join('');
    }

    function renderAbout(data) {
        const bioContainer = document.querySelector('#about-bio');
        if (!bioContainer) return;

        bioContainer.innerHTML = data.profile.fullBio.map(para => `<p>${para}</p>`).join('');
    }

    function renderServices(data) {
        const container = document.querySelector('#services-container');
        if (!container) return;

        const services = data.services.filter(s => s.enabled);
        container.innerHTML = services.map(s => `
            <article class="service-box">
                <div class="service-info">
                    <i class='bx ${s.icon}' aria-hidden="true"></i>
                    <h3>${s.title}</h3>
                    <p>${s.description}</p>
                </div>
            </article>
        `).join('');
    }

    function renderProjects(data) {
        const container = document.querySelector('#projects-container');
        if (!container) return;

        const projects = data.projects.filter(p => p.enabled);
        container.innerHTML = projects.map((p, index) => `
            <article class="project-card" data-project="${p.id}">
                <img src="${p.image}" alt="${p.title}" loading="lazy" onerror="this.src='https://via.placeholder.com/350x200';this.style.background='var(--second-bg-color)'">
                <div class="project-content">
                    <h3>${p.title}</h3>
                    <p>${p.shortDescription}</p>
                    <button type="button" class="btn project-detail-btn" data-project-id="${p.id}">View Details</button>
                </div>
            </article>
        `).join('');

        // Re-attach modal listeners for new cards
        if (window.reattachProjectListeners) window.reattachProjectListeners();
    }

    function renderContact(data) {
        const fieldsContainer = document.querySelector('#contact-fields');
        const submitBtn = document.querySelector('#submit-btn');
        if (!fieldsContainer) return;

        // Render dynamic fields (except message which is static in HTML)
        const dynamicFields = data.contact.fields.filter(f => f.id !== 'message');
        fieldsContainer.innerHTML = dynamicFields.map(f => `
            <div class="input-box">
                <label for="${f.id}" class="visually-hidden">${f.label}</label>
                <input type="${f.type}" id="${f.id}" name="${f.id}" placeholder="${f.placeholder}" ${f.required ? 'required aria-required="true"' : ''}>
            </div>
        `).join('');

        if (submitBtn) submitBtn.textContent = data.contact.submitText;
    }

    function renderFooter(data) {
        renderSocial(data, '#footer-social');

        const navContainer = document.querySelector('#footer-nav');
        if (navContainer) {
            navContainer.innerHTML = data.footer.navLinks.map(l => `
                <li><a href="${l.href}">${l.label}</a></li>
            `).join('');
        }

        setText('#copyright', data.footer.copyright);
    }

    function renderTheme(data) {
        const theme = data.theme;
        const root = document.documentElement;
        root.style.setProperty('--main-color', theme.primaryColor);
        root.style.setProperty('--main-gradient', theme.primaryGradient);
        root.style.setProperty('--bg-color', theme.bgColor);
        root.style.setProperty('--second-bg-color', theme.secondBgColor);
        root.style.setProperty('--text-color', theme.textColor);
        root.style.setProperty('--text-muted', theme.textMuted);
        root.style.setProperty('--font-family', theme.fontFamily);
    }

    // ==================== MAIN INIT ====================
    async function init() {
        const data = await fetchContent();
        if (!data) return;

        renderSEO(data);
        renderProfile(data);
        renderSocial(data, '#home-social');
        renderAbout(data);
        renderServices(data);
        renderProjects(data);
        renderContact(data);
        renderFooter(data);
        renderTheme(data);

        // Store globally for admin/dashboard access
        window.siteContent = data;

        // Dispatch event for other scripts (modal, animations)
        document.dispatchEvent(new CustomEvent('contentLoaded', { detail: data }));

        console.log('✅ Content rendered from data/content.json');
    }

    // Expose for admin panel
    window.renderAll = init;
    window.getContent = () => contentData;

    // Auto-run on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();