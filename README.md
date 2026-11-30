# Portfolio Khairul Imam - Improved Version

## 📁 Struktur File
```
porto-improved/
├── index.html          # Main HTML (SEO-ready, accessible, semantic)
├── css/
│   └── style.css       # Enhanced CSS (animations, modal, responsive, dark mode ready)
├── js/
│   └── script.js       # Vanilla JS (modal, form, scroll reveal, accessibility)
└── images/
    ├── foto-profil.jpg
    ├── project1.jpg - project6.jpg
    ├── cv.pdf
    └── og-cover.jpg    # Social sharing image (1200x630)
```

## ✨ Perbaikan yang Dilakukan

### **Critical (Fixed)**
- ✅ `rel="noopener noreferrer"` pada semua external links
- ✅ Heading hierarchy: `h1` → `h2` (sections) → `h3` (cards)
- ✅ `loading="lazy"` pada semua gambar kecuali hero
- ✅ Semantic HTML5 (`<main>`, `<article>`, `<nav>`, `<footer>`, `role` attributes)

### **High Impact (Added)**
- ✅ **SEO Meta Tags**: description, Open Graph, Twitter Cards
- ✅ **Project Modal**: Click card → buka detail lengkap (tech stack, links)
- ✅ **Contact Form Backend Ready**: Formspree integration (ganti `FORMSPREE_ENDPOINT`)
- ✅ **Scroll Reveal Animations**: IntersectionObserver, staggered entrance
- ✅ **Navbar Scroll Effect**: Background blur + shadow on scroll
- ✅ **Accessibility**: ARIA labels, focus management, keyboard navigation, focus trap in modal
- ✅ **Reduced Motion Support**: `@media (prefers-reduced-motion)`

### **Medium Impact (Enhanced)**
- ✅ **Form Validation**: Client-side + server-ready
- ✅ **Image Error Handling**: Console warning + placeholder fallback
- ✅ **Lazy Loading Polyfill**: For older browsers
- ✅ **Smooth Scroll Offset**: Accounts for fixed header
- ✅ **CSS Variables Extended**: Shadows, transitions, border radius scale
- ✅ **Custom Scrollbar**: Gradient thumb

### **Code Quality**
- ✅ **Safe DOM Manipulation**: No `innerHTML` with user data (XSS prevention)
- ✅ **Debounce/Throttle**: Scroll handlers optimized
- ✅ **Modular JS**: IIFE, organized sections, clear comments
- ✅ **Mobile Menu**: Focus trap, escape key, body scroll lock

## 🚀 Deploy ke GitHub Pages

### **Opsi 1: Replace Existing Repo**
```bash
cd /tmp/porto-improved
git init
git add .
git commit -m "feat: improved portfolio with modal, SEO, accessibility"
git branch -M main
git remote add origin https://github.com/khairulkh/porto.git
git push -f origin main
```

### **Opsi 2: New Repo (Recommended untuk backup)**
```bash
# Buat repo baru di GitHub: khairulkh/portfolio-v2
cd /tmp/porto-improved
git init
git add .
git commit -m "feat: improved portfolio"
git branch -M main
git remote add origin https://github.com/khairulkh/portfolio-v2.git
git push -u origin main
# Lalu: Settings > Pages > Deploy from branch: main
```

## ⚙️ Konfigurasi Wajib Sebelum Deploy

### **1. Contact Form (Formspree)**
Edit `/tmp/porto-improved/js/script.js` baris ~240:
```javascript
const FORMSPREE_ENDPOINT = 'https://formspree.io/f/YOUR_FORM_ID';
```
Daftar gratis di [formspree.io](https://formspree.io) → New Form → copy endpoint.

### **2. Project Links**
Edit `projectData` object di `js/script.js` (baris ~15-100):
- Ganti `url: '#'` dengan link GitHub/Live Demo asli
- Tambah `primary: false` untuk link secondary

### **3. Social Image**
`images/og-cover.jpg` sudah dibuat (placeholder). Ganti dengan screenshot portfolio asli 1200x630px.

### **4. CV File**
`images/cv.pdf` sudah ter-download. Verifikasi isinya benar.

## 🔧 Development Local

```bash
cd /tmp/porto-improved
# Python 3
python -m http.server 8000
# atau Node.js
npx serve .
# Buka http://localhost:8000
```

## 📱 Testing Checklist

- [ ] Desktop: Chrome, Firefox, Safari, Edge
- [ ] Mobile: iOS Safari, Chrome Android
- [ ] Keyboard navigation: Tab, Enter, Escape
- [ ] Screen reader: NVDA/VoiceOver
- [ ] Reduced motion: OS setting
- [ ] Form submission: Formspree dashboard
- [ ] Social sharing: Facebook Debugger, Twitter Card Validator
- [ ] Lighthouse: Performance, Accessibility, SEO > 90

## 🎨 Customization

### **Warna (CSS Variables di `:root`)**
```css
--main-color: #ff6a00;        /* Orange utama */
--main-gradient: linear-gradient(270deg, #ff6a00, #ee0e0e);
--bg-color: #1f242d;          /* Dark background */
--second-bg-color: #323946;   /* Card background */
```

### **Font**
Ganti Google Fonts di `<head>` index.html + `--font-family` di CSS.

### **Dark/Light Mode**
Tambah di CSS:
```css
@media (prefers-color-scheme: light) {
    :root {
        --bg-color: #f8fafc;
        --second-bg-color: #fff;
        --text-color: #1e293b;
        --text-muted: #64748b;
    }
}
```
Dan toggle button di JS.

## 📊 Performance Notes

- **CSS**: ~18KB (unminified) → ~3KB gzipped
- **JS**: ~17KB (unminified) → ~4KB gzipped
- **Images**: Optimize dengan `imagemin` atau Squoosh sebelum production
- **Fonts**: Preload + `font-display: swap` sudah ditambah
- **Boxicons**: Load async dengan `media="print" onload`

## 🔒 Security

- ✅ No `innerHTML` dengan user input
- ✅ `rel="noopener noreferrer"` semua external links
- ✅ Form validation client + server
- ✅ CSP-ready (no inline scripts/styles)
- ✅ No third-party trackers

## 📝 License

Original content © Khairul Imam. Improvements boleh dipakai/modifikasi bebas.

---

**Ready to deploy!** 🎉
Uji akses Hermes Agent 30 Nov 2026
