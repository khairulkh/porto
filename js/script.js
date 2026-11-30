// ==================== PORTFOLIO JAVASCRIPT ====================
// Enhanced with: modal, form handling, scroll reveal, navbar scroll, accessibility
// Now loads project data from window.siteContent (populated by render.js)

(() => {
    'use strict';

    // ==================== DOM ELEMENTS ====================
    const menuToggle = document.getElementById('menu-icon');
    const navbar = document.getElementById('navbar');
    const header = document.getElementById('header');
    const navLinks = document.querySelectorAll('.navbar a');
    const modal = document.getElementById('project-modal');
    const modalClose = document.getElementById('modal-close');
    const modalImage = document.getElementById('modal-image');
    const modalTitle = document.getElementById('modal-title');
    const modalDescription = document.getElementById('modal-description');
    const modalTech = document.getElementById('modal-tech');
    const modalLinks = document.getElementById('modal-links');
    const contactForm = document.getElementById('contact-form');
    const formStatus = document.getElementById('form-status');

    // ==================== PROJECT DATA (populated from content.json) ====================
    let projectData = {};

    // ==================== UTILITY FUNCTIONS ====================
    const debounce = (fn, delay) => {
        let timeoutId;
        return (...args) => {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => fn.apply(null, args), delay);
        };
    };

    const throttle = (fn, limit) => {
        let inThrottle;
        return (...args) => {
            if (!inThrottle) {
                fn.apply(null, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    };

    // ==================== MOBILE MENU ====================
    const toggleMenu = () => {
        const isOpen = navbar.classList.toggle('active');
        menuToggle.classList.toggle('bx-x', isOpen);
        menuToggle.classList.toggle('bx-menu', !isOpen);
        menuToggle.setAttribute('aria-expanded', isOpen);
        document.body.style.overflow = isOpen ? 'hidden' : '';
    };

    const closeMenu = () => {
        navbar.classList.remove('active');
        menuToggle.classList.remove('bx-x');
        menuToggle.classList.add('bx-menu');
        menuToggle.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
    };

    menuToggle.addEventListener('click', toggleMenu);

    navLinks.forEach(link => {
        link.addEventListener('click', closeMenu);
    });

    // Close menu on escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && navbar.classList.contains('active')) {
            closeMenu();
            menuToggle.focus();
        }
    });

    // ==================== NAVBAR SCROLL EFFECT ====================
    const handleHeaderScroll = throttle(() => {
        if (window.scrollY > 50) {
            header.classList.add('scrolled');
        } else {
            header.classList.remove('scrolled');
        }
    }, 50);

    window.addEventListener('scroll', handleHeaderScroll, { passive: true });

    // ==================== SCROLL REVEAL ====================
    const setupScrollReveal = () => {
        const revealElements = document.querySelectorAll(
            '.home-content > *, .home-image, .about-image, .about-content > *, ' +
            '.service-box, .project-card, .contact-form > *, .footer .social-icons, .footer-nav, .footer .copyright'
        );

        // Add reveal classes
        revealElements.forEach((el, index) => {
            el.classList.add('reveal');
            // Stagger delay based on order
            const delayClass = `reveal-delay-${Math.min((index % 6) + 1, 6)}`;
            el.classList.add(delayClass);
        });

        const revealObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    revealObserver.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        });

        revealElements.forEach(el => revealObserver.observe(el));
    };

    // ==================== PROJECT MODAL ====================
    const openModal = (projectId) => {
        const data = projectData[projectId];
        if (!data) return;

        modalImage.src = data.image;
        modalImage.alt = data.title;
        modalTitle.textContent = data.title;
        modalDescription.textContent = data.description;

        // Tech tags - safe DOM creation
        modalTech.innerHTML = ''; // Clear first
        data.tech.forEach(tech => {
            const span = document.createElement('span');
            span.textContent = tech;
            modalTech.appendChild(span);
        });

        // Links - safe DOM creation
        modalLinks.innerHTML = ''; // Clear first
        data.links.forEach(link => {
            const a = document.createElement('a');
            a.href = link.url;
            a.textContent = link.label;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            if (!link.primary) a.classList.add('secondary');
            modalLinks.appendChild(a);
        });

        modal.hidden = false;
        // Force reflow for animation
        modal.offsetHeight;
        document.body.style.overflow = 'hidden';
        modalClose.focus();

        // Trap focus in modal
        trapFocus(modal);
    };

    const closeModal = () => {
        modal.hidden = true;
        document.body.style.overflow = '';
    };

    const trapFocus = (element) => {
        const focusableElements = element.querySelectorAll(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        const handleTab = (e) => {
            if (e.key !== 'Tab') return;

            if (e.shiftKey) {
                if (document.activeElement === firstElement) {
                    e.preventDefault();
                    lastElement.focus();
                }
            } else {
                if (document.activeElement === lastElement) {
                    e.preventDefault();
                    firstElement.focus();
                }
            }
        };

        element.addEventListener('keydown', handleTab);
        element._focusTrapHandler = handleTab;
    };

    const releaseFocusTrap = (element) => {
        if (element._focusTrapHandler) {
            element.removeEventListener('keydown', element._focusTrapHandler);
            delete element._focusTrapHandler;
        }
    };

    // ==================== ATTACH PROJECT LISTENERS ====================
    function attachProjectListeners() {
        const projectCards = document.querySelectorAll('.project-card');
        projectCards.forEach(card => {
            const btn = card.querySelector('.project-detail-btn');
            const projectId = card.dataset.project;
            if (btn) {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    openModal(projectId);
                });
            }
            // Also allow clicking the card (except buttons/links)
            card.addEventListener('click', (e) => {
                if (e.target === card || (e.target.closest('.project-content') && !e.target.closest('button'))) {
                    openModal(projectId);
                }
            });
            // Keyboard support
            card.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openModal(projectId);
                }
            });
        });
    }

    // Expose for render.js to call after dynamic render
    window.reattachProjectListeners = attachProjectListeners;

    // Modal event listeners
    modalClose.addEventListener('click', () => {
        closeModal();
        releaseFocusTrap(modal);
    });

    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeModal();
            releaseFocusTrap(modal);
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !modal.hidden) {
            closeModal();
            releaseFocusTrap(modal);
        }
    });

    // ==================== CONTACT FORM ====================
    const showFormStatus = (message, isError = false) => {
        formStatus.textContent = message;
        formStatus.className = 'form-status ' + (isError ? 'error' : 'success');
        // Clear after 5 seconds
        setTimeout(() => {
            formStatus.textContent = '';
            formStatus.className = 'form-status';
        }, 5000);
    };

    const validateForm = (formData) => {
        const errors = [];
        if (!formData.get('name')?.trim()) errors.push('Nama wajib diisi');
        if (!formData.get('email')?.trim()) errors.push('Email wajib diisi');
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.get('email'))) errors.push('Format email tidak valid');
        if (!formData.get('subject')?.trim()) errors.push('Subjek wajib diisi');
        if (!formData.get('message')?.trim()) errors.push('Pesan wajib diisi');
        return errors;
    };

    // Formspree endpoint - will be updated from content.json
    let FORMSPREE_ENDPOINT = '';
    // WhatsApp number (digits only) - taken from the WhatsApp social link in content.json
    let WHATSAPP_NUMBER = '';

    const hasRealEndpoint = () =>
        /^https:\/\/formspree\.io\/f\/[A-Za-z0-9]+$/.test(FORMSPREE_ENDPOINT) &&
        !/your[-_]?form[-_]?id/i.test(FORMSPREE_ENDPOINT);

    const sendViaWhatsApp = (formData) => {
        if (!WHATSAPP_NUMBER) return false;
        const lines = [
            `Halo, saya ${formData.get('name').trim()}.`,
            `Subjek: ${formData.get('subject').trim()}`,
            '',
            formData.get('message').trim(),
            '',
            `Email: ${formData.get('email').trim()}`
        ];
        const phone = formData.get('phone')?.trim();
        if (phone) lines.push(`No. HP: ${phone}`);
        const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
        window.open(url, '_blank', 'noopener');
        return true;
    };

    contactForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const formData = new FormData(contactForm);
        const errors = validateForm(formData);

        if (errors.length > 0) {
            showFormStatus(errors.join(', '), true);
            return;
        }

        // No email backend configured -> send the message through WhatsApp
        if (!hasRealEndpoint()) {
            if (sendViaWhatsApp(formData)) {
                showFormStatus('WhatsApp dibuka dengan pesan Anda — tinggal tekan Kirim.', false);
                contactForm.reset();
            } else {
                showFormStatus('Form belum dikonfigurasi. Silakan hubungi lewat media sosial di atas.', true);
            }
            return;
        }

        const submitBtn = contactForm.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;
        submitBtn.textContent = 'Mengirim...';
        submitBtn.disabled = true;

        try {
            const response = await fetch(FORMSPREE_ENDPOINT, {
                method: 'POST',
                headers: { 'Accept': 'application/json' },
                body: formData
            });

            if (response.ok) {
                showFormStatus('Pesan berhasil terkirim! Saya akan segera merespons.', false);
                contactForm.reset();
            } else {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.error || 'Gagal mengirim pesan');
            }
        } catch (error) {
            console.error('Form submission error:', error);
            // Real failure: fall back to WhatsApp instead of pretending it worked
            if (sendViaWhatsApp(formData)) {
                showFormStatus('Email gagal terkirim, jadi WhatsApp dibuka sebagai gantinya.', true);
            } else {
                showFormStatus('Gagal mengirim pesan. Silakan coba lagi.', true);
            }
        } finally {
            submitBtn.textContent = originalText;
            submitBtn.disabled = false;
        }
    });

    // ==================== SMOOTH SCROLL OFFSET ====================
    // Adjust scroll position for fixed header
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            const targetId = this.getAttribute('href');
            if (targetId === '#') return;

            const target = document.querySelector(targetId);
            if (target) {
                e.preventDefault();
                const headerHeight = header.offsetHeight;
                const targetPosition = target.getBoundingClientRect().top + window.scrollY - headerHeight;
                window.scrollTo({ top: targetPosition, behavior: 'smooth' });
            }
        });
    });

    // ==================== IMAGE ERROR HANDLING ====================
    document.querySelectorAll('img').forEach(img => {
        img.addEventListener('error', function() {
            console.warn('Image failed to load:', this.src);
            // Fallback already handled by onerror attribute
        });
    });

    // ==================== LAZY LOADING POLYFILL (for older browsers) ====================
    if ('loading' in HTMLImageElement.prototype) {
        // Native lazy loading supported
    } else {
        // Fallback for browsers without native lazy loading
        const lazyImages = document.querySelectorAll('img[loading="lazy"]');
        const lazyObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const img = entry.target;
                    img.src = img.dataset.src || img.src;
                    img.removeAttribute('loading');
                    lazyObserver.unobserve(img);
                }
            });
        });
        lazyImages.forEach(img => lazyObserver.observe(img));
    }

    // ==================== INIT FROM CONTENT.JSON ====================
    function initFromContent(data) {
        if (!data?.projects) return;

        // Build projectData object from content.json
        projectData = {};
        data.projects.filter(p => p.enabled).forEach((p, index) => {
            // Use 1-based index for backward compatibility with existing IDs
            const id = String(index + 1);
            projectData[id] = {
                title: p.title,
                description: p.description,
                image: p.image,
                tech: p.tech || [],
                links: p.links || [{ label: 'GitHub', url: '#', primary: true }]
            };
        });

        // Update FORMSPREE_ENDPOINT from contact config
        if (data.contact?.formEndpoint) {
            FORMSPREE_ENDPOINT = data.contact.formEndpoint;
        }

        // WhatsApp fallback number from the WhatsApp social link
        const wa = (data.social || []).find(x => x.id === 'whatsapp' && x.enabled !== false);
        const waDigits = (data.contact?.whatsapp || wa?.url || '').replace(/\D/g, '');
        if (waDigits) WHATSAPP_NUMBER = waDigits;

        // Attach listeners to dynamically rendered project cards
        attachProjectListeners();
        setupScrollReveal();

        console.log('✅ Portfolio initialized from content.json');
    }

    // Listen for contentLoaded event from render.js
    document.addEventListener('contentLoaded', (e) => {
        initFromContent(e.detail);
    });

    // Fallback: if content already loaded (e.g., render.js ran first)
    if (window.siteContent) {
        initFromContent(window.siteContent);
    }

    console.log('🚀 Portfolio script loaded');

})();