/* ============================================================
   FSG-2300 Alarm Troubleshooting — Web App
   Loads AlarmData_0000.xml (繁體中文)
         AlarmData_0001.xml (简体中文)
         AlarmData_0002.xml (English)
   ============================================================ */

let zhDoc  = null;   // 0000  繁體中文
let zhsDoc = null;   // 0001  简体中文
let enDoc  = null;   // 0002  English
let currentInfo = null;

// ── UI strings ──────────────────────────────────────────────────────
const I18N = {
  zh: {
    label    : '警報號碼 (Alarm No.) :',
    cause    : '發生原因 (Causes)',
    solution : '故障排除步驟 (Solutions)',
    category : '類別',
    notFound : '查無此警報代碼，請確認選擇是否正確。',
    empty    : '（無資料）',
  },
  zhs: {
    label    : '警报号码 (Alarm No.) :',
    cause    : '发生原因 (Causes)',
    solution : '故障排除步骤 (Solutions)',
    category : '类别',
    notFound : '查无此警报代码，请确认选择是否正确。',
    empty    : '（无资料）',
  },
  en: {
    label    : 'Alarm No. :',
    cause    : 'Cause',
    solution : 'Troubleshooting Steps',
    category : 'Category',
    notFound : 'Alarm code not found. Please verify your selection.',
    empty    : '(No data)',
  }
};

// ── Helpers ─────────────────────────────────────────────────────────
function getLang() {
  return document.querySelector('input[name="lang"]:checked').value;
}

function parseXML(text) {
  return new DOMParser().parseFromString(text, 'application/xml');
}

async function fetchXML(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Cannot load ' + url);
  return parseXML(await res.text());
}

function findAlarmNode(doc, code) {
  const nodes = doc.querySelectorAll('Alarm');
  for (const alarm of nodes) {
    const c = alarm.querySelector('Code');
    if (c && c.textContent.trim() === code) return alarm;
  }
  return null;
}

function getTexts(node, selector) {
  if (!node) return [];
  return Array.from(node.querySelectorAll(selector))
              .map(el => el.textContent.trim())
              .filter(t => t.length > 0);
}

// ── Init: load all three XMLs, populate integer dropdown ─────────────
async function init() {
  const loading = document.getElementById('loading');
  loading.classList.remove('hidden');
  try {
    [zhDoc, zhsDoc, enDoc] = await Promise.all([
      fetchXML('AlarmData_0000.xml'),
      fetchXML('AlarmData_0001.xml'),
      fetchXML('AlarmData_0002.xml'),
    ]);
    populateIntDropdown();
    applyLang();
  } catch (e) {
    loading.textContent = '⚠ 無法載入 XML 資料 / Failed to load XML: ' + e.message;
    return;
  }
  loading.classList.add('hidden');
}

function populateIntDropdown() {
  const selInt = document.getElementById('selInt');
  const seen = new Set();
  const codes = [];

  zhDoc.querySelectorAll('Alarm > Code').forEach(n => {
    const txt = n.textContent.trim();
    const dot = txt.indexOf('.');
    if (dot > 0) {
      const intPart = txt.substring(0, dot);
      if (!seen.has(intPart)) { seen.add(intPart); codes.push(intPart); }
    }
  });

  codes.sort((a, b) => parseInt(a) - parseInt(b));
  selInt.innerHTML = '';
  codes.forEach(c => {
    const opt = document.createElement('option');
    opt.value = opt.textContent = c;
    selInt.appendChild(opt);
  });

  selInt.addEventListener('change', populateBitDropdown);
  populateBitDropdown();
}

function populateBitDropdown() {
  const intVal = document.getElementById('selInt').value;
  const selBit = document.getElementById('selBit');
  const prefix = intVal + '.';
  const bits = [];

  zhDoc.querySelectorAll('Alarm > Code').forEach(n => {
    const txt = n.textContent.trim();
    if (txt.startsWith(prefix)) {
      const bitStr = txt.substring(prefix.length);
      const bit = parseInt(bitStr, 10);
      if (!isNaN(bit)) bits.push(bit);
    }
  });

  bits.sort((a, b) => a - b);
  selBit.innerHTML = '';
  bits.forEach(b => {
    const opt = document.createElement('option');
    opt.value = opt.textContent = b;
    selBit.appendChild(opt);
  });

  if (currentInfo) searchAlarm();
}

// ── Language switch ──────────────────────────────────────────────────
function onLangChange() {
  applyLang();
  if (currentInfo) displayAlarm(currentInfo);
}

function applyLang() {
  const t = I18N[getLang()];
  document.getElementById('labelCode').textContent    = t.label;
  document.getElementById('titleCause').textContent   = t.cause;
  document.getElementById('titleSolution').textContent = t.solution;
}

// ── Search ───────────────────────────────────────────────────────────
function searchAlarm() {
  const intVal = document.getElementById('selInt').value;
  const bitVal = document.getElementById('selBit').value;
  if (!intVal || bitVal === '') return;

  const code = intVal + '.' + bitVal;
  const lang = getLang();
  const t    = I18N[lang];

  const zhAlarm  = findAlarmNode(zhDoc, code);
  if (!zhAlarm) {
    showNotFound(t.notFound);
    return;
  }
  const zhsAlarm = findAlarmNode(zhsDoc, code);
  const enAlarm  = findAlarmNode(enDoc, code);

  const catName    = node => node && node.parentElement ? node.parentElement.getAttribute('name') : '';

  currentInfo = {
    code,
    // Traditional Chinese
    zhDesc   : (zhAlarm.querySelector('Description')  || {}).textContent || '',
    zhCauses : getTexts(zhAlarm, 'Causes > Cause'),
    zhSols   : getTexts(zhAlarm, 'Solutions > Solution'),
    zhCat    : catName(zhAlarm),
    // Simplified Chinese
    zhsDesc  : zhsAlarm ? ((zhsAlarm.querySelector('Description') || {}).textContent || '') : '',
    zhsCauses: zhsAlarm ? getTexts(zhsAlarm, 'Causes > Cause')    : [],
    zhsSols  : zhsAlarm ? getTexts(zhsAlarm, 'Solutions > Solution') : [],
    zhsCat   : catName(zhsAlarm),
    // English
    enDesc   : enAlarm  ? ((enAlarm.querySelector('Description')  || {}).textContent || '') : '',
    enCauses : enAlarm  ? getTexts(enAlarm, 'Causes > Cause')     : [],
    enSols   : enAlarm  ? getTexts(enAlarm, 'Solutions > Solution') : [],
    enCat    : catName(enAlarm),
  };

  displayAlarm(currentInfo);
}

function displayAlarm(info) {
  const lang = getLang();
  const t    = I18N[lang];

  let desc, causes, sols, cat;
  if (lang === 'zhs') {
    desc   = info.zhsDesc   || info.zhDesc;
    causes = info.zhsCauses.length ? info.zhsCauses : info.zhCauses;
    sols   = info.zhsSols.length   ? info.zhsSols   : info.zhSols;
    cat    = info.zhsCat    || info.zhCat;
  } else if (lang === 'en') {
    desc   = info.enDesc    || info.zhDesc;
    causes = info.enCauses.length  ? info.enCauses  : info.zhCauses;
    sols   = info.enSols.length    ? info.enSols    : info.zhSols;
    cat    = info.enCat     || info.zhCat;
  } else {
    desc   = info.zhDesc;
    causes = info.zhCauses;
    sols   = info.zhSols;
    cat    = info.zhCat;
  }

  document.getElementById('lblCode').textContent     = '[' + info.code + ']';
  document.getElementById('lblCategory').textContent = t.category + ': ' + cat;
  document.getElementById('lblDesc').textContent     = desc;

  fillList('listCause',    causes, t.empty);
  fillList('listSolution', sols,   t.empty);

  document.getElementById('titleCause').textContent    = t.cause;
  document.getElementById('titleSolution').textContent = t.solution;

  document.getElementById('result').classList.remove('hidden');
  document.getElementById('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function fillList(id, items, emptyMsg) {
  const ol = document.getElementById(id);
  ol.innerHTML = '';
  ol.parentElement.querySelectorAll('.empty-msg').forEach(el => el.remove());

  if (!items || items.length === 0) {
    const p = document.createElement('p');
    p.className = 'empty-msg';
    p.textContent = emptyMsg;
    ol.parentElement.appendChild(p);
    return;
  }

  items.forEach(txt => {
    const li = document.createElement('li');
    li.textContent = txt;
    ol.appendChild(li);
  });
}

function showNotFound(msg) {
  currentInfo = null;
  document.getElementById('result').classList.add('hidden');
  alert(msg);
}

// ── Keyboard: Enter on selBit triggers search ────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('selBit').addEventListener('keydown', e => {
    if (e.key === 'Enter') searchAlarm();
  });
  init();
});
