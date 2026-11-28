const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const header = $('#siteHeader');
const navToggle = $('#navToggle');
const mobileNav = $('#mobileNav');
const toolsMenu = $('.nav-tools');
const scrollBar = $('#scrollBar');

function setMenu(open, focusToggle = false) {
  if (!header || !navToggle) return;
  header.classList.toggle('nav-open', open);
  navToggle.setAttribute('aria-expanded', String(open));
  navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  const use = navToggle.querySelector('use');
  if (use) use.setAttribute('href', open ? '#i-close' : '#i-menu');
  if (focusToggle) navToggle.focus();
  if (open) {
    if (toolsMenu) toolsMenu.open = false;
  } else {
    $$('#mobileNav details').forEach((details) => { details.open = false; });
  }
}

function onScroll() {
  const y = window.scrollY || document.documentElement.scrollTop;
  header?.classList.toggle('is-stuck', y > 18);
  if (!scrollBar) return;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const progress = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
  scrollBar.style.transform = `scaleX(${progress})`;
}

let ticking = false;
window.addEventListener('scroll', () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    onScroll();
  });
}, { passive: true });
window.addEventListener('resize', onScroll);

navToggle?.addEventListener('click', () => setMenu(!header.classList.contains('nav-open')));

mobileNav?.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenu(false);
});

document.addEventListener('click', (event) => {
  if (toolsMenu?.open && !toolsMenu.contains(event.target)) toolsMenu.open = false;
});

toolsMenu?.addEventListener('click', (event) => {
  if (event.target.closest('a')) toolsMenu.open = false;
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (header?.classList.contains('nav-open')) setMenu(false, true);
  if (toolsMenu?.open) {
    toolsMenu.open = false;
    toolsMenu.querySelector('summary')?.focus();
  }
});

const heroWord = $('#heroWord');
const heroFont = $('#heroFont');
const heroDesigner = $('#heroDesigner');
const heroDots = $$('.hero-dot');
const heroSamples = [
  { text: 'Emma Rose', family: 'Great Vibes', designer: 'Robert Leuschke' },
  { text: 'Made with care', family: 'Pinyon Script', designer: 'Nicole Fally' },
  { text: 'Always & forever', family: 'Alex Brush', designer: 'Robert Leuschke' },
  { text: 'Studio Bloom', family: 'Italianno', designer: 'Robert Leuschke' },
];

if (heroWord && heroFont && heroDesigner) {
  let heroIndex = 0;
  let heroTimer = null;

  const renderHero = (index, animate) => {
    heroIndex = (index + heroSamples.length) % heroSamples.length;
    const item = heroSamples[heroIndex];
    const apply = () => {
      heroWord.textContent = item.text;
      heroWord.style.fontFamily = `'${item.family}', 'Snell Roundhand', 'Segoe Script', cursive`;
      heroWord.classList.toggle('is-long', item.text.length > 13);
      heroFont.textContent = item.family;
      heroDesigner.textContent = item.designer;
      heroDots.forEach((dot, i) => {
        dot.classList.toggle('is-active', i === heroIndex);
        dot.setAttribute('aria-pressed', String(i === heroIndex));
      });
      heroWord.classList.remove('is-swapping');
    };
    if (animate && !reduceMotion) {
      heroWord.classList.add('is-swapping');
      setTimeout(apply, 190);
    } else {
      apply();
    }
  };

  const stopHero = () => {
    if (heroTimer) clearInterval(heroTimer);
    heroTimer = null;
  };
  const startHero = () => {
    stopHero();
    if (reduceMotion) return;
    heroTimer = setInterval(() => renderHero(heroIndex + 1, true), 4800);
  };

  heroDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      renderHero(Number(dot.dataset.hero), true);
      startHero();
    });
  });

  const heroArt = $('.hero-art');
  heroArt?.addEventListener('mouseenter', stopHero);
  heroArt?.addEventListener('mouseleave', startHero);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopHero();
    else startHero();
  });

  renderHero(0, false);
  startHero();
}

const revealables = $$('.reveal');
if ('IntersectionObserver' in window && !reduceMotion) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in');
      io.unobserve(entry.target);
    });
  }, { threshold: 0.06, rootMargin: '0px 0px -6% 0px' });
  revealables.forEach((el) => io.observe(el));
} else {
  revealables.forEach((el) => el.classList.add('in'));
}

onScroll();