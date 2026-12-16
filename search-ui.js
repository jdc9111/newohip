// Search controls and selected-code history. No queries leave this module for storage.
const searchField = document.getElementById('query');
const detailDialog = document.getElementById('codeDetail');
const historyKey = 'sc_recent_codes';
const codeIndex = new Map();
for (const [type, rows] of [['billing', DATA], ['diag', DIAG]]) {
  for (const row of rows) codeIndex.set(type + ':' + row[0], row);
}
function lookupCode(type, code) {
  return codeIndex.get(type + ':' + code);
}

// Some legacy whole-dollar entries explicitly give their cents in the note.
// Never replace a differing current rate with an old rate or price a modifier.
function exactNote(row) {
  if (!row || !Number.isInteger(row[2])) return null;
  const match = /\bExact fee \$(\d+\.\d{2})\b/i.exec(row[4]);
  return match && Math.round(Number(match[1])) === row[2] ? match : null;
}
function formatFee(row, fallback) {
  const exact = exactNote(row);
  const fee = row ? (exact ? Number(exact[1]) : row[2]) : fallback;
  if (typeof fee === 'number' && Number.isFinite(fee)) return '$' + fee.toFixed(2);
  if (typeof fee === 'string' && /^\$?\d+(\.\d{1,2})?$/.test(fee))
    return '$' + Number(fee.replace('$','')).toFixed(2);
  return typeof fee === 'string' && fee ? fee : '—';
}
function displayNotes(row) {
  const note = row[4] || '';
  const exact = exactNote(row);
  return exact ? note.replace(exact[0], '').replace(/;\s*\(/, ' (').replace(/^[ ;]+|[ ;]+$/g, '') : note;
}

let recentIds = [];
try {
  const saved = JSON.parse(lsGet(historyKey));
  if (Array.isArray(saved)) recentIds = [...new Set(saved.filter(id => codeIndex.has(id)))].slice(0,5);
} catch { /* Invalid browser data is ignored. */ }

function saveRecent(ids) {
  recentIds = ids.slice(0,5);
  lsSet(historyKey, JSON.stringify(recentIds));
  renderRecent();
}
function renderRecent() {
  const section = document.getElementById('recent');
  const filter = document.querySelector('#kind-switch [aria-checked=true]').dataset.k;
  const ids = recentIds.filter(id => filter === 'all' || id.startsWith(filter + ':'));
  section.hidden = !!searchField.value.trim() || favKind || (!aiMode && favMode) || !ids.length;
  if (section.hidden) return;
  document.getElementById('recentList').innerHTML = ids.map(id => {
    const row = codeIndex.get(id);
    const type = id.split(':')[0];
    return `<div class="recent-row"><button data-reopen="${esc(id)}"><b>${esc(String(row[0]))}</b>
      <span>${esc(row[1])}</span><strong>${type === 'billing' ? formatFee(row) : 'Diagnostic'}</strong></button>
      ${Fav.btn(type,row[0])}</div>`;
  }).join('');
}
document.getElementById('clearRecent').onclick = () => saveRecent([]);

function openCode(id) {
  const row = codeIndex.get(id);
  if (!row) return;
  const billing = id.startsWith('billing:');
  const [code, description, , category] = row;
  detailDialog.querySelector('div').innerHTML = `<h2 id="detailTitle">${esc(String(code))} ${billing ? formatFee(row) : '· Diagnostic'}</h2>
    <p>${esc(description)}</p>${billing ? `<p>${esc(category)}</p>${displayNotes(row)}${EXTENDED_NOTES[code] || ''}` : ''}`;
  detailDialog.showModal();
  saveRecent([id, ...recentIds.filter(key => key !== id)]);
}

// Use the existing star's code metadata, never text from a highlighted description.
function codeButton(type, code, label) {
  if (!lookupCode(type, code)) return label;
  return '<button type="button" class="open-code" aria-haspopup="dialog">' + label + '</button>';
}
const resultSelector = '.results-section tbody tr, .results-section .result-card';
function resultId(row) {
  const star = row.querySelector('.fav-btn');
  return star && star.dataset.kind + ':' + star.dataset.code;
}
document.querySelector('main').addEventListener('click', e => {
  const recent = e.target.closest('[data-reopen]');
  if (recent) return openCode(recent.dataset.reopen);
  const row = e.target.closest(resultSelector);
  if (!row || e.target.closest('a,.fav-btn,.ext-note,.card-details-panel')) return;
  const id = resultId(row);
  if (!codeIndex.has(id)) return;
  if (e.target.closest('button:not(.open-code)')) {
    if (e.target.closest('.card-details-btn,.info-btn')) saveRecent([id,...recentIds.filter(key => key !== id)]);
    return;
  }
  if (e.target.closest('.open-code') || !window.getSelection().toString()) openCode(id);
});

function selectRadio(button, active) {
  button.setAttribute('aria-checked', String(active));
  button.tabIndex = active ? 0 : -1;
}
for (const group of document.querySelectorAll('.mode-switch,#kind-switch')) {
  const buttons = [...group.querySelectorAll('button')];
  for (const button of buttons) {
    selectRadio(button, button.getAttribute('aria-checked') === 'true');
    if (button.dataset.mode) {
      button.onpointerdown = e => { if (document.activeElement === searchField) e.preventDefault(); };
      button.onclick = e => setSearchMode(button.dataset.mode, e.detail ? 'toggle' : 'keyboard');
    }
  }
  group.onkeydown = e => {
    const step = {ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];
    if (!step) return;
    e.preventDefault();
    const next = buttons[(buttons.indexOf(e.target) + step + buttons.length) % buttons.length];
    next.click();
    next.focus();
  };
}
document.getElementById('clearQuery').onclick = () => setQuery('');
document.addEventListener('keydown', e => {
  if (e.key !== '/' || e.altKey || e.ctrlKey || e.metaKey || e.target.isContentEditable ||
      e.target.closest('input,textarea,select,[role=textbox]') || document.querySelector('dialog[open], .fav-overlay.open, .sc-drawer.sc-open')) return;
  e.preventDefault();
  searchField.focus();
});
if (matchMedia('(min-width:901px)').matches) searchField.focus({preventScroll:true});
