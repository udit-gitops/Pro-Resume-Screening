/* ===== THEME TOGGLE ===== */
function toggleTheme() {
  const html = document.documentElement;
  const isDark = html.getAttribute('data-theme') === 'dark';
  html.setAttribute('data-theme', isDark ? 'light' : 'dark');
  localStorage.setItem('theme', isDark ? 'light' : 'dark');
}

// Load saved theme
(function () {
  const saved = localStorage.getItem('theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
})();

/* ===== HAMBURGER MENU ===== */
function toggleMenu() {
  const menu = document.getElementById('mobileMenu');
  const burger = document.getElementById('hamburger');
  const isOpen = menu.classList.contains('open');
  if (isOpen) {
    closeMenu();
  } else {
    menu.classList.add('open');
    burger.classList.add('open');
  }
}

function closeMenu() {
  document.getElementById('mobileMenu').classList.remove('open');
  document.getElementById('hamburger').classList.remove('open');
}

/* ===== NAVBAR SCROLL ===== */
window.addEventListener('scroll', () => {
  const nav = document.getElementById('navbar');
  if (nav) nav.classList.toggle('scrolled', window.scrollY > 10);
});

/* ===== TAB SWITCHING ===== */
function switchTab(tab) {
  document.getElementById('tab-text').classList.toggle('active', tab === 'text');
  document.getElementById('tab-file').classList.toggle('active', tab === 'file');
  document.getElementById('panel-text').classList.toggle('active', tab === 'text');
  document.getElementById('panel-file').classList.toggle('active', tab === 'file');
}

/* ===== FILE SELECT ===== */
function handleFileSelect(event) {
  const file = event.target.files[0];
  if (!file) return;
  const display = document.getElementById('fileNameDisplay');
  display.textContent = `📎 ${file.name}  ·  ${(file.size / 1024).toFixed(1)} KB`;
  display.classList.remove('hidden');
}

/* ===== PROGRESS STEPS ===== */
let progressInterval = null;

function startProgress() {
  const fill = document.getElementById('progressFill');
  const steps = document.querySelectorAll('.ps');
  const progressEl = document.getElementById('analyzeProgress');
  progressEl.classList.remove('hidden');

  let pct = 0;
  let stepIdx = 0;
  const targets = [25, 55, 80, 95];
  const delays = [800, 1600, 2600, 3600];

  steps.forEach(s => s.classList.remove('active'));
  steps[0].classList.add('active');
  fill.style.width = '5%';

  delays.forEach((delay, i) => {
    setTimeout(() => {
      fill.style.width = targets[i] + '%';
      steps.forEach(s => s.classList.remove('active'));
      if (steps[i]) steps[i].classList.add('active');
    }, delay);
  });
}

function stopProgress() {
  const fill = document.getElementById('progressFill');
  const progressEl = document.getElementById('analyzeProgress');
  fill.style.width = '100%';
  setTimeout(() => progressEl.classList.add('hidden'), 400);
}

/* ===== MAIN ANALYZE FUNCTION ===== */
async function analyzeResume() {
  const jobDescription = document.getElementById('jobDescription').value.trim();
  const resumeText = document.getElementById('resumeText').value.trim();
  const fileInput = document.getElementById('fileInput');
  const isFileTab = document.getElementById('panel-file').classList.contains('active');

  // Validation
  if (!jobDescription || jobDescription.length < 20) {
    showToast('Please paste a job description (at least 20 characters).', 'error');
    return;
  }
  if (isFileTab && !fileInput.files[0]) {
    showToast('Please upload a PDF or DOCX file.', 'error');
    return;
  }
  if (!isFileTab && !resumeText) {
    showToast('Please paste your resume text.', 'error');
    return;
  }

  // Loading state
  setLoading(true);
  startProgress();
  document.getElementById('results').classList.add('hidden');

  try {
    const formData = new FormData();
    formData.append('jobDescription', jobDescription);

    if (isFileTab) {
      formData.append('resume', fileInput.files[0]);
    } else {
      formData.append('resumeText', resumeText);
    }

    const response = await fetch('/api/analyze', {
      method: 'POST',
      body: formData
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.error || 'Analysis failed. Please check your API key.');
    }

    stopProgress();
    displayResults(result.data);

  } catch (err) {
    stopProgress();
    showToast('❌ ' + err.message, 'error');
  } finally {
    setLoading(false);
  }
}

/* ===== DISPLAY RESULTS ===== */
function displayResults(data) {
  const score = Math.min(100, Math.max(0, Number(data.atsScore) || 0));

  // Score number
  document.getElementById('scoreNumber').textContent = score + '%';
  document.getElementById('donutText').textContent = score + '%';

  // Verdict
  const verdict = getVerdict(score);
  const verdictEl = document.getElementById('scoreVerdict');
  verdictEl.textContent = verdict.text;
  verdictEl.style.background = verdict.bg;
  verdictEl.style.color = verdict.color;

  // Why text
  document.getElementById('whyText').textContent = data.whyScoreLow || '';

  // Animate donut (circumference = 2 * π * 65 ≈ 408)
  const circumference = 408;
  const offset = circumference - (score / 100) * circumference;
  setTimeout(() => {
    document.getElementById('donutFill').style.strokeDashoffset = offset;
    document.getElementById('sbarFill').style.width = score + '%';
    document.getElementById('sbarMarker').style.left = score + '%';
  }, 200);

  // Keywords
  renderChips('matchedKeywords', data.matchedKeywords || [], 'kw-matched');
  renderChips('missingKeywords', data.missingKeywords || [], 'kw-missing');
  document.getElementById('matchedCount').textContent = (data.matchedKeywords || []).length;
  document.getElementById('missingCount').textContent = (data.missingKeywords || []).length;

  // Lists
  renderList('suggestions', data.suggestions || []);
  renderList('formattingFeedback', data.formattingFeedback || []);

  // Template
  document.getElementById('templateSuggestion').textContent = data.templateSuggestion || '';

  // Show results with animation
  const resultsEl = document.getElementById('results');
  resultsEl.classList.remove('hidden');
  resultsEl.classList.add('fade-in');
  resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ===== HELPERS ===== */
function renderChips(containerId, items, cardClass) {
  const container = document.getElementById(containerId);
  if (!items.length) {
    container.innerHTML = '<span style="font-size:13px;color:var(--text-muted)">None found</span>';
    return;
  }
  container.innerHTML = items.map(k => `<span class="chip">${escapeHtml(k)}</span>`).join('');
}

function renderList(containerId, items) {
  const list = document.getElementById(containerId);
  list.innerHTML = items.length
    ? items.map(s => `<li>${escapeHtml(s)}</li>`).join('')
    : '<li style="color:var(--text-muted);border:none;background:none">No feedback available.</li>';
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getVerdict(score) {
  if (score >= 80) return { text: '🎉 Excellent Match!', bg: 'rgba(16,185,129,0.15)', color: '#059669' };
  if (score >= 60) return { text: '👍 Good Match',       bg: 'rgba(59,130,246,0.15)', color: '#2563eb' };
  if (score >= 40) return { text: '⚠️ Needs Work',       bg: 'rgba(245,158,11,0.15)', color: '#d97706' };
  return              { text: '❗ Poor Match',            bg: 'rgba(239,68,68,0.15)',  color: '#dc2626' };
}

function setLoading(isLoading) {
  document.getElementById('btnText').classList.toggle('hidden', isLoading);
  document.getElementById('btnLoader').classList.toggle('hidden', !isLoading);
  document.getElementById('analyzeBtn').disabled = isLoading;
}

function resetForm() {
  document.getElementById('results').classList.add('hidden');
  document.getElementById('resumeText').value = '';
  document.getElementById('jobDescription').value = '';
  document.getElementById('fileInput').value = '';
  document.getElementById('fileNameDisplay').classList.add('hidden');
  document.getElementById('donutFill').style.strokeDashoffset = '408';
  document.getElementById('sbarFill').style.width = '0%';
  document.getElementById('sbarMarker').style.left = '0%';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ===== TOAST NOTIFICATION ===== */
function showToast(message, type = 'info') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  toast.style.cssText = `
    position: fixed;
    bottom: 28px;
    left: 50%;
    transform: translateX(-50%) translateY(20px);
    background: ${type === 'error' ? '#ef4444' : '#10b981'};
    color: white;
    padding: 12px 24px;
    border-radius: 12px;
    font-size: 14px;
    font-weight: 600;
    font-family: 'DM Sans', sans-serif;
    z-index: 9999;
    box-shadow: 0 8px 32px rgba(0,0,0,0.2);
    opacity: 0;
    transition: all 0.35s cubic-bezier(0.4,0,0.2,1);
    max-width: 90vw;
    text-align: center;
  `;
  document.body.appendChild(toast);

  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%) translateY(0)';
  });

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(-50%) translateY(20px)';
    setTimeout(() => toast.remove(), 350);
  }, 4000);
}