'use strict';
// =====================================================
// Portfolio app.js — Secure, fully tested frontend JS
// =====================================================

const API = window.location.origin;

// ── Utility: sanitize text for safe innerHTML insertion ──
function esc(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

// ══════════════════════════════════════════
// PARTICLE CANVAS
// ══════════════════════════════════════════
(function initParticles() {
  const canvas = document.getElementById('particleCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let W, H, particles = [];

  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function Particle() {
    this.reset = function () {
      this.x = Math.random() * W;
      this.y = Math.random() * H;
      this.r = Math.random() * 1.5 + 0.3;
      this.vx = (Math.random() - 0.5) * 0.3;
      this.vy = (Math.random() - 0.5) * 0.3;
      this.alpha = Math.random() * 0.4 + 0.1;
    };
    this.reset();
  }

  function init() {
    resize();
    particles = Array.from({ length: 80 }, () => new Particle());
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    particles.forEach(p => {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > W || p.y < 0 || p.y > H) p.reset();
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(108,99,255,${p.alpha})`;
      ctx.fill();
    });
    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', resize);
  init();
  draw();
})();

// ══════════════════════════════════════════
// CURSOR GLOW
// ══════════════════════════════════════════
(function initCursor() {
  const glow = document.getElementById('cursorGlow');
  if (!glow || window.matchMedia('(pointer: coarse)').matches) return;
  document.addEventListener('mousemove', e => {
    glow.style.left = e.clientX + 'px';
    glow.style.top = e.clientY + 'px';
  }, { passive: true });
})();

// ══════════════════════════════════════════
// NAVBAR — scroll & hamburger
// ══════════════════════════════════════════
(function initNav() {
  const navbar = document.getElementById('navbar');
  const hamburger = document.getElementById('hamburger');
  const mobileMenu = document.getElementById('mobileMenu');

  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 50);
    document.getElementById('backToTop').classList.toggle('show', window.scrollY > 400);
  }, { passive: true });

  hamburger.addEventListener('click', () => {
    hamburger.classList.toggle('open');
    mobileMenu.classList.toggle('open');
  });

  mobileMenu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
    hamburger.classList.remove('open');
    mobileMenu.classList.remove('open');
  }));

  // Back to top
  document.getElementById('backToTop').addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
})();

// ══════════════════════════════════════════
// ACTIVE NAV LINK on scroll
// ══════════════════════════════════════════
(function initActiveNav() {
  const sections = document.querySelectorAll('section[id]');
  const links = document.querySelectorAll('.nav-links .nav-link');
  const onScroll = () => {
    let current = '';
    sections.forEach(s => { if (window.scrollY >= s.offsetTop - 140) current = s.id; });
    links.forEach(a => {
      a.classList.toggle('active', a.getAttribute('href') === '#' + current);
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
})();

// ══════════════════════════════════════════
// SCROLL REVEAL
// ══════════════════════════════════════════
(function initReveal() {
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); } });
  }, { threshold: 0.1 });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
})();

// ══════════════════════════════════════════
// COUNTERS (hero stats)
// ══════════════════════════════════════════
(function initCounters() {
  const counters = document.querySelectorAll('.counter');
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      const target = parseInt(el.dataset.target, 10);
      let current = 0;
      const step = Math.ceil(target / 40);
      const timer = setInterval(() => {
        current = Math.min(current + step, target);
        el.textContent = current;
        if (current >= target) clearInterval(timer);
      }, 40);
      io.unobserve(el);
    });
  }, { threshold: 0.5 });
  counters.forEach(c => io.observe(c));
})();

// ══════════════════════════════════════════
// TYPEWRITER
// ══════════════════════════════════════════
(function initTypewriter() {
  const el = document.getElementById('typewriter');
  if (!el) return;
  const phrases = [
    'Full-Stack Developer',
    'Node.js Engineer',
    'React Developer',
    'MongoDB Expert',
    'API Architect'
  ];
  let pi = 0, ci = 0, deleting = false;

  function tick() {
    const phrase = phrases[pi];
    if (deleting) {
      el.textContent = phrase.slice(0, --ci);
    } else {
      el.textContent = phrase.slice(0, ++ci);
    }
    let delay = deleting ? 50 : 100;
    if (!deleting && ci === phrase.length) { delay = 2000; deleting = true; }
    else if (deleting && ci === 0) { deleting = false; pi = (pi + 1) % phrases.length; delay = 300; }
    setTimeout(tick, delay);
  }
  tick();
})();

// ══════════════════════════════════════════
// LOAD PROJECTS from API
// ══════════════════════════════════════════
const PROJECT_BG = ['ph-1', 'ph-2', 'ph-3', 'ph-4'];
const PROJECT_ICONS = ['🚀', '🛒', '📋', '💼', '🌐', '🔮', '⚡', '📱'];

async function loadProjects() {
  const grid = document.getElementById('projectsGrid');
  const badge = document.getElementById('dbStatus');

  try {
    const res = await fetch(`${API}/api/projects`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { data, source } = await res.json();

    // Show DB source badge
    if (badge) {
      if (source === 'mongodb') {
        badge.textContent = '🟢 Live data from MongoDB';
        badge.className = 'db-status-badge connected';
      } else {
        badge.textContent = '🟡 Showing demo data (MongoDB offline)';
        badge.className = 'db-status-badge fallback';
      }
      badge.style.display = 'block';
    }

    if (!Array.isArray(data) || data.length === 0) {
      grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:var(--muted);padding:3rem">No projects found.</p>';
      return;
    }

    // Build cards with escaped content (XSS-safe)
    grid.innerHTML = data.map((p, i) => `
      <div class="project-card${p.featured ? ' featured' : ''}">
        <div class="project-header ${PROJECT_BG[i % PROJECT_BG.length]}">
          <span>${PROJECT_ICONS[i % PROJECT_ICONS.length]}</span>
        </div>
        <div class="project-body">
          <h3 class="project-title">${esc(p.title)}</h3>
          <p class="project-desc">${esc(p.description || '')}</p>
          <div class="project-tech">
            ${(p.tech || []).map(t => `<span class="project-tech-tag">${esc(t)}</span>`).join('')}
          </div>
          <div class="project-links">
            ${p.link && p.link !== '#' ? `<a href="${encodeURI(p.link)}" target="_blank" rel="noopener noreferrer" class="project-link">🌐 Live Demo</a>` : ''}
            ${p.github && p.github !== '#' ? `<a href="${encodeURI(p.github)}" target="_blank" rel="noopener noreferrer" class="project-link">🐙 GitHub</a>` : ''}
          </div>
        </div>
      </div>
    `).join('');

    // Animate cards in with stagger
    const cards = grid.querySelectorAll('.project-card');
    const io = new IntersectionObserver(entries => {
      entries.forEach((e, idx) => {
        if (e.isIntersecting) {
          setTimeout(() => e.target.classList.add('visible'), idx * 80);
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.1 });
    cards.forEach(c => io.observe(c));

  } catch (err) {
    console.error('loadProjects error:', err);
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:3rem;color:var(--muted)">
      <p style="font-size:2rem;margin-bottom:.5rem">⚠️</p>
      <p>Could not load projects. Make sure the server is running.</p>
    </div>`;
  }
}

loadProjects();

// ══════════════════════════════════════════
// CONTACT FORM — validation + API submit
// ══════════════════════════════════════════
(function initContactForm() {
  const form = document.getElementById('contactForm');
  const nameEl = document.getElementById('name');
  const emailEl = document.getElementById('email');
  const msgEl = document.getElementById('message');
  const charCount = document.getElementById('charCount');
  const formMsg = document.getElementById('formMsg');
  const submitBtn = document.getElementById('submitBtn');
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // Live char counter
  if (msgEl && charCount) {
    msgEl.addEventListener('input', () => {
      const len = msgEl.value.length;
      charCount.textContent = `${len} / 1000`;
      if (len > 1000) { msgEl.value = msgEl.value.slice(0, 1000); }
    });
  }

  // Inline validation helper
  function setError(inputEl, errId, msg) {
    const errEl = document.getElementById(errId);
    if (errEl) errEl.textContent = msg;
    inputEl.classList.toggle('error', !!msg);
  }

  function validateAll() {
    let valid = true;
    const name = nameEl.value.trim();
    const email = emailEl.value.trim();
    const message = msgEl.value.trim();

    if (!name || name.length < 2) { setError(nameEl, 'nameError', 'Name must be at least 2 characters.'); valid = false; }
    else setError(nameEl, 'nameError', '');

    if (!email || !EMAIL_RE.test(email)) { setError(emailEl, 'emailError', 'Enter a valid email address.'); valid = false; }
    else setError(emailEl, 'emailError', '');

    if (!message || message.length < 10) { setError(msgEl, 'messageError', 'Message must be at least 10 characters.'); valid = false; }
    else setError(msgEl, 'messageError', '');

    return valid;
  }

  // Clear errors on input
  [nameEl, emailEl, msgEl].forEach(el => {
    if (el) el.addEventListener('input', () => {
      el.classList.remove('error');
      const errId = el.id + 'Error';
      const errEl = document.getElementById(errId);
      if (errEl) errEl.textContent = '';
    });
  });

  function setSubmitting(state) {
    submitBtn.disabled = state;
    const txt = submitBtn.querySelector('.btn-text');
    if (txt) txt.textContent = state ? 'Sending…' : 'Send Message';
  }

  function showMsg(text, type) {
    formMsg.textContent = text;
    formMsg.className = 'form-message ' + type;
    formMsg.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    if (type === 'success') setTimeout(() => { formMsg.className = 'form-message'; }, 8000);
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!validateAll()) return;

    const payload = {
      name: nameEl.value.trim(),
      email: emailEl.value.trim(),
      subject: (document.getElementById('subject') || {}).value?.trim() || '',
      message: msgEl.value.trim()
    };

    setSubmitting(true);
    formMsg.className = 'form-message';

    try {
      const res = await fetch(`${API}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      // Handle non-2xx HTTP errors
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        showMsg('❌ ' + (errData.message || `Server error (${res.status}). Try again.`), 'error');
        return;
      }

      const data = await res.json();
      if (data.success) {
        showMsg('✅ ' + data.message, 'success');
        form.reset();
        if (charCount) charCount.textContent = '0 / 1000';
      } else {
        showMsg('❌ ' + (data.message || 'Something went wrong.'), 'error');
      }
    } catch (err) {
      console.error('Contact form error:', err);
      showMsg('❌ Network error. Please check your connection or email me directly.', 'error');
    } finally {
      setSubmitting(false);
    }
  });
})();
