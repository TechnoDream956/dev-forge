// ── STATE ─────────────────────────────────────────────
let selectedLang = 'Python';
let genFilesData = {};
let activeFileTab = null;

// ── TAB SWITCHING ─────────────────────────────────────
function switchTab(name, btn) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tool-panel').forEach(p => p.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('panel-' + name).classList.add('active');
}

document.getElementById('heroGenBtn').addEventListener('click', function(e) {
  e.preventDefault();
  const genTabBtn = document.querySelectorAll('.tab-btn')[1];
  switchTab('generate', genTabBtn);
  setTimeout(() => document.getElementById('tools').scrollIntoView({behavior:'smooth'}), 50);
});

// ── LANGUAGE SELECTOR ─────────────────────────────────
function selectLang(btn) {
  document.querySelectorAll('.lang-chip').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  selectedLang = btn.dataset.lang;
  document.getElementById('editorLangBadge').textContent = selectedLang.toLowerCase();
}

// ── TOAST ─────────────────────────────────────────────
function showToast(msg, type = 'error') {
  const t = document.getElementById('toast');
  t.textContent = (type === 'error' ? '⚠ ' : '✓ ') + msg;
  t.className = `toast ${type} visible`;
  setTimeout(() => t.classList.remove('visible'), 4500);
}

// ── SCORE RING ─────────────────────────────────────────
function buildScoreRing(score) {
  const r = 46, cx = 54, cy = 54;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - score / 100);
  const color = score >= 80 ? '#4ade80' : score >= 60 ? '#fbbf24' : score >= 40 ? '#fb923c' : '#f87171';
  const grade = score >= 93 ? 'A+' : score >= 87 ? 'A' : score >= 80 ? 'A-' :
                score >= 77 ? 'B+' : score >= 73 ? 'B' : score >= 70 ? 'B-' :
                score >= 67 ? 'C+' : score >= 60 ? 'C' : score >= 50 ? 'D' : 'F';
  return { svg: `
    <svg width="108" height="108" viewBox="0 0 108 108" class="score-ring-wrap">
      <circle cx="${cx}" cy="${cy}" r="${r}" stroke="rgba(255,255,255,0.06)" stroke-width="8" fill="none"/>
      <circle cx="${cx}" cy="${cy}" r="${r}" stroke="${color}" stroke-width="8" fill="none"
        stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${circ.toFixed(1)}"
        stroke-linecap="round" transform="rotate(-90 ${cx} ${cy})"
        style="transition:stroke-dashoffset 1.2s ease;"/>
      <text x="${cx}" y="${cy - 4}" text-anchor="middle" class="score-label" style="font-family:'Syne',sans-serif;font-size:20px;font-weight:800;fill:#e2e8f4">${score}</text>
      <text x="${cx}" y="${cy + 14}" text-anchor="middle" class="score-grade" style="font-family:'Fira Code',monospace;font-size:10px;fill:${color}">${grade}</text>
    </svg>`, grade, color, circ, offset };
}

function animateRing(score) {
  const { circ, offset, color } = buildScoreRing(score);
  setTimeout(() => {
    const circle = document.querySelector('#reviewResults .score-ring-wrap svg circle:last-of-type');
    if (circle) {
      circle.style.strokeDashoffset = offset.toFixed(1);
      circle.style.stroke = color;
    }
  }, 100);
}

function buildMiniBar(label, val) {
  const color = val >= 70 ? '#4ade80' : val >= 50 ? '#fbbf24' : '#f87171';
  return `<div class="mini-score-row">
    <span class="mini-score-label">${label}</span>
    <div class="mini-score-bar"><div class="mini-score-fill" style="width:0%;background:${color}" data-target="${val}"></div></div>
    <span class="mini-score-val">${val}</span>
  </div>`;
}

function animateBars() {
  document.querySelectorAll('.mini-score-fill').forEach(bar => {
    const target = bar.dataset.target;
    setTimeout(() => { bar.style.width = target + '%'; }, 200);
  });
}

// ── RENDER REVIEW RESULTS ─────────────────────────────
function renderReview(data) {
  const { score, summary, issues, strengths, security_score, performance_score, readability_score, grade } = data;
  const ring = buildScoreRing(score);

  let issuesHtml = '';
  if (issues && issues.length > 0) {
    issuesHtml = issues.map(i => `
      <div class="issue-card ${i.severity}">
        <div class="issue-top">
          <span class="sev-badge ${i.severity}">${i.severity}</span>
          <span class="type-badge">${i.type}</span>
          <span class="line-ref">Line ${i.line}</span>
        </div>
        <div class="issue-msg">${esc(i.message)}</div>
        <div class="issue-fix"><strong>Fix →</strong> ${esc(i.fix)}</div>
      </div>`).join('');
  } else {
    issuesHtml = '<p style="font-size:.82rem;color:var(--muted2);padding:.5rem 0">✓ No issues found.</p>';
  }

  const strengthsHtml = (strengths || []).map(s =>
    `<div class="strength-item"><span class="strength-icon">✓</span><span>${esc(s)}</span></div>`
  ).join('');

  document.getElementById('reviewResults').innerHTML = `
    <div class="score-section">
      ${ring.svg}
      <div class="score-meta">
        <div class="summary-text">${esc(summary)}</div>
        <div class="mini-scores">
          ${buildMiniBar('Security', security_score)}
          ${buildMiniBar('Performance', performance_score)}
          ${buildMiniBar('Readability', readability_score)}
        </div>
      </div>
    </div>
    <div class="issues-section">
      <div class="issues-title">
        <span>Issues Found</span>
        <span style="font-family:var(--fm);font-size:.7rem">${(issues||[]).length} total</span>
      </div>
      ${issuesHtml}
    </div>
    ${strengthsHtml ? `<div class="strengths-section"><div class="issues-title"><span>Strengths</span></div>${strengthsHtml}</div>` : ''}
  `;

  document.getElementById('resultGrade').textContent = `Score: ${score}/100 · ${ring.grade}`;
  animateRing(score);
  animateBars();
}

// ── RUN REVIEW ────────────────────────────────────────
async function runReview() {
  const codeInput = document.getElementById('codeInput');
  const code = codeInput.value.trim();
  if (!code) return showToast('Please paste some code first.');

  const btn = document.getElementById('reviewBtn');
  const loader = document.getElementById('reviewLoader');
  btn.disabled = true;
  document.getElementById('reviewBtnText').textContent = 'Reviewing...';
  loader.classList.add('visible');

  try {
    const res = await fetch('/api/review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, language: selectedLang })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
    renderReview(data);
  } catch (err) {
    showToast(err.message || 'Something went wrong. Check GROQ_API_KEY is set.');
    document.getElementById('reviewResults').innerHTML = `
      <div class="result-empty">
        <div class="icon">⚠️</div>
        <p>${esc(err.message)}</p>
      </div>`;
  } finally {
    btn.disabled = false;
    document.getElementById('reviewBtnText').textContent = '🔍 Review Code';
    loader.classList.remove('visible');
  }
}

// ── RENDER GENERATOR RESULTS ──────────────────────────
function renderGenResults(data) {
  genFilesData = {};
  const files = [];
  if (data.dockerfile)     { genFilesData['Dockerfile'] = data.dockerfile; files.push('Dockerfile'); }
  if (data.docker_compose) { genFilesData['docker-compose.yml'] = data.docker_compose; files.push('docker-compose.yml'); }
  if (data.github_actions) { genFilesData['.github/workflows/deploy.yml'] = data.github_actions; files.push('.github/workflows/deploy.yml'); }

  if (files.length === 0) {
    document.getElementById('genResults').innerHTML = `<div class="result-empty"><div class="icon">⚠️</div><p>No files were generated. Try again.</p></div>`;
    return;
  }

  activeFileTab = files[0];
  const tabsHtml = files.map(f => `<button class="file-tab ${f === activeFileTab ? 'active' : ''}" onclick="switchFileTab('${f}',this)">${f}</button>`).join('');
  const notesHtml = (data.notes || []).map(n => `<div class="note-item"><span class="note-icon">→</span><span>${esc(n)}</span></div>`).join('');

  document.getElementById('genResults').innerHTML = `
    ${data.summary ? `<div class="gen-summary">${esc(data.summary)}</div>` : ''}
    <div class="file-tabs">${tabsHtml}</div>
    <div class="file-content" id="fileContent">
      <div class="file-actions">
        <button class="file-action-btn" onclick="copyFile()">⎘ Copy</button>
        <button class="file-action-btn" onclick="downloadFile()">↓ Download</button>
      </div>
      <pre class="file-code" id="fileCode">${esc(genFilesData[activeFileTab])}</pre>
    </div>
    ${notesHtml ? `<div class="gen-notes"><div class="issues-title" style="padding:0 0 .5rem 0"><span>Notes</span></div>${notesHtml}</div>` : ''}
  `;
}

function switchFileTab(name, btn) {
  activeFileTab = name;
  document.querySelectorAll('.file-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('fileCode').textContent = genFilesData[name] || '';
}

function copyFile() {
  const content = genFilesData[activeFileTab];
  if (!content) return;
  navigator.clipboard.writeText(content).then(() => showToast('Copied to clipboard!', 'success'));
}

function downloadFile() {
  const content = genFilesData[activeFileTab];
  if (!content) return;
  const filename = activeFileTab.split('/').pop();
  const blob = new Blob([content], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast(`Downloaded ${filename}`, 'success');
}

// ── RUN GENERATE ──────────────────────────────────────
async function runGenerate() {
  const description = document.getElementById('appDesc').value.trim();
  if (!description) return showToast('Please describe your app first.');

  const generate = [];
  if (document.getElementById('genDockerfile').checked) generate.push('dockerfile');
  if (document.getElementById('genCompose').checked)    generate.push('docker_compose');
  if (document.getElementById('genActions').checked)    generate.push('github_actions');
  if (generate.length === 0) return showToast('Select at least one file to generate.');

  const btn = document.getElementById('genBtn');
  const loader = document.getElementById('genLoader');
  btn.disabled = true;
  btn.textContent = 'Generating...';
  loader.classList.add('visible');

  try {
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        description,
        language: document.getElementById('appLang').value,
        framework: document.getElementById('appFramework').value,
        cloud: document.getElementById('appCloud').value,
        port: document.getElementById('appPort').value || '8000',
        database: document.getElementById('appDb').value,
        generate
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
    renderGenResults(data);
  } catch (err) {
    showToast(err.message || 'Something went wrong. Check GROQ_API_KEY is set.');
  } finally {
    btn.disabled = false;
    btn.textContent = '⚙️ Generate Configs';
    loader.classList.remove('visible');
  }
}

// ── UTILITY ───────────────────────────────────────────
function esc(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// Tab key in code editor
document.getElementById('codeInput').addEventListener('keydown', function(e) {
  if (e.key === 'Tab') {
    e.preventDefault();
    const s = this.selectionStart;
    this.value = this.value.substring(0, s) + '  ' + this.value.substring(this.selectionEnd);
    this.selectionStart = this.selectionEnd = s + 2;
  }
});
