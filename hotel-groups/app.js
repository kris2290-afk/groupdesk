// ─── CONFIG ───────────────────────────────────────────────────────────────────
// PASTE YOUR SUPABASE KEYS HERE (step 3 of setup guide)
const SUPABASE_URL = 'https://pyonucqyqyypvnkzckui.supabase.co/rest/v1/';
const SUPABASE_ANON_KEY = 'sb_publishable_e4qTn_qBJTDoW7pS8tY1XQ_zJ7IPXo1';

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ─── STATE ────────────────────────────────────────────────────────────────────
let STATE = {
  user: null,
  profile: null,
  requests: [],
  pricelists: [],
  hotels: [],
  agents: [],
  signatures: { en: '', gr: '' },
  editId: null,
  roomCount: 0,
};

// ─── INIT ─────────────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  const { data: { session } } = await sb.auth.getSession();
  if (session) {
    STATE.user = session.user;
    await loadAppData();
    showApp();
  } else {
    showLogin();
  }
  sb.auth.onAuthStateChange(async (event, session) => {
    if (event === 'SIGNED_IN' && session) {
      STATE.user = session.user;
      await loadAppData();
      showApp();
    } else if (event === 'SIGNED_OUT') {
      STATE.user = null;
      showLogin();
    }
  });
});

async function loadAppData() {
  await Promise.all([loadSettings(), loadRequests(), loadPricelists()]);
  populateSelects();
}

// ─── AUTH ─────────────────────────────────────────────────────────────────────
function showLogin() {
  document.getElementById('auth-screen').style.display = 'flex';
  document.getElementById('register-screen').style.display = 'none';
  document.getElementById('app').style.display = 'none';
}
function showRegister() {
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('register-screen').style.display = 'flex';
}
function showLogin2() { showLogin(); }
window.showLogin = showLogin;
window.showRegister = showRegister;

function showApp() {
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('register-screen').style.display = 'none';
  document.getElementById('app').style.display = 'flex';
  const name = STATE.profile?.full_name || STATE.user?.email || 'Agent';
  document.getElementById('agent-name-display').textContent = name;
  const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  document.getElementById('agent-initials').textContent = initials;
  nav('requests', document.querySelector('[data-page=requests]'));
}

async function doLogin() {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl = document.getElementById('auth-error');
  errEl.style.display = 'none';
  const btn = document.getElementById('login-btn');
  if (btn) btn.textContent = 'Signing in...';
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) {
    errEl.textContent = error.message;
    errEl.style.display = 'block';
    if (btn) btn.textContent = 'Sign in';
  }
}

async function doRegister() {
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const errEl = document.getElementById('reg-error');
  errEl.style.display = 'none';
  if (!name || !email || !password) {
    errEl.textContent = 'Please fill in all fields.';
    errEl.style.display = 'block';
    return;
  }
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name } } });
  if (error) {
    errEl.textContent = error.message;
    errEl.style.display = 'block';
    return;
  }
  // Insert profile
  if (data.user) {
    await sb.from('profiles').upsert({ id: data.user.id, full_name: name, email });
  }
  toast('Account created! Check your email to confirm, then sign in.');
  showLogin();
}

async function doLogout() {
  await sb.auth.signOut();
}

window.doLogin = doLogin;
window.doRegister = doRegister;
window.doLogout = doLogout;
window.showRegister = showRegister;

// ─── SETTINGS / HOTELS / AGENTS ───────────────────────────────────────────────
async function loadSettings() {
  // Load hotels
  const { data: hotels } = await sb.from('hotels').select('*').order('name');
  STATE.hotels = hotels?.map(h => h.name) || [];

  // Load agents (profiles)
  const { data: profiles } = await sb.from('profiles').select('*').order('full_name');
  STATE.agents = profiles?.map(p => p.full_name) || [];
  STATE.profile = profiles?.find(p => p.id === STATE.user?.id) || null;

  // Load signatures
  const { data: sig } = await sb.from('settings').select('*').eq('key', 'signatures').single();
  if (sig) STATE.signatures = JSON.parse(sig.value);
}

async function addHotel() {
  const val = document.getElementById('new-hotel-input').value.trim();
  if (!val) return;
  await sb.from('hotels').insert({ name: val });
  document.getElementById('new-hotel-input').value = '';
  await loadSettings();
  populateSelects();
  renderSettings();
  toast('Hotel added');
}

async function deleteHotel(name) {
  await sb.from('hotels').delete().eq('name', name);
  await loadSettings();
  populateSelects();
  renderSettings();
  toast('Hotel removed');
}

async function saveSig() {
  STATE.signatures.en = document.getElementById('sig-en').value;
  STATE.signatures.gr = document.getElementById('sig-gr').value;
  await sb.from('settings').upsert({ key: 'signatures', value: JSON.stringify(STATE.signatures) });
  toast('Signatures saved');
}

window.addHotel = addHotel;
window.deleteHotel = deleteHotel;
window.saveSig = saveSig;

function renderSettings() {
  document.getElementById('hotel-list').innerHTML = STATE.hotels.map(h => `
    <div class="setting-item">
      <span style="font-size:13px">${h}</span>
      <button class="btn-danger" onclick="deleteHotel('${h}')">Remove</button>
    </div>`).join('') || '<p style="color:var(--muted);font-size:13px">No hotels yet</p>';
  document.getElementById('sig-en').value = STATE.signatures.en || '';
  document.getElementById('sig-gr').value = STATE.signatures.gr || '';
}

// ─── REQUESTS ─────────────────────────────────────────────────────────────────
async function loadRequests() {
  const { data } = await sb.from('requests').select('*').order('created_at', { ascending: false });
  STATE.requests = data || [];
}

async function saveRequest() {
  const ref = document.getElementById('f-ref').value.trim();
  const hotel = document.getElementById('f-hotel-sel').value;
  if (!ref) { toast('Please enter a reference number'); return; }
  if (!hotel) { toast('Please select a hotel'); return; }

  const rooms = getRooms();
  const record = {
    ref,
    hotel,
    group_name: document.getElementById('f-group').value,
    country: document.getElementById('f-country').value,
    checkin: document.getElementById('f-checkin').value || null,
    checkout: document.getElementById('f-checkout').value || null,
    nights: parseInt(document.getElementById('f-nights').value) || 0,
    pax: parseInt(document.getElementById('f-pax').value) || 0,
    foc: parseInt(document.getElementById('f-foc').value) || 0,
    rooms: JSON.stringify(rooms),
    meal: getSelTag('meal'),
    group_type: getSelTag('type'),
    status: document.getElementById('f-status-sel').value,
    agent: document.getElementById('f-agent-sel').value,
    flexible: document.getElementById('f-flexible').value,
    payment: document.getElementById('f-payment').value,
    cancellation: document.getElementById('f-cancel').value,
    notes: document.getElementById('f-notes').value,
    created_by: STATE.user?.id,
  };

  if (STATE.editId) {
    const { error } = await sb.from('requests').update(record).eq('id', STATE.editId);
    if (error) { toast('Error saving: ' + error.message); return; }
  } else {
    const { error } = await sb.from('requests').insert(record);
    if (error) { toast('Error saving: ' + error.message); return; }
  }
  toast('Request saved!');
  await loadRequests();
  nav('requests', document.querySelector('[data-page=requests]'));
}

async function deleteRequest(id) {
  if (!confirm('Delete this request?')) return;
  await sb.from('requests').delete().eq('id', id);
  await loadRequests();
  renderList();
  toast('Deleted');
}

window.saveRequest = saveRequest;
window.deleteRequest = deleteRequest;

function renderList() {
  populateSelectsForFilter();
  const fh = document.getElementById('f-hotel').value;
  const fs = document.getElementById('f-status').value;
  const fa = document.getElementById('f-agent').value;
  const fq = document.getElementById('f-search').value.toLowerCase();

  let rows = STATE.requests.filter(r => {
    if (fh && r.hotel !== fh) return false;
    if (fs && r.status !== fs) return false;
    if (fa && r.agent !== fa) return false;
    if (fq && !r.ref?.toLowerCase().includes(fq) && !r.group_name?.toLowerCase().includes(fq)) return false;
    return true;
  });

  const tb = document.getElementById('req-tbody');
  if (!rows.length) {
    tb.innerHTML = '<tr><td colspan="11" class="empty-row">No requests found</td></tr>';
    return;
  }

  tb.innerHTML = rows.map(r => {
    const rooms = parseRooms(r.rooms);
    const totalRooms = rooms.reduce((s, x) => s + (x.qty || 0), 0);
    return `<tr>
      <td><span class="ref-cell">${r.ref}</span></td>
      <td>${r.hotel || '—'}</td>
      <td>${r.group_name || '—'}</td>
      <td>${fmtDate(r.checkin)}</td>
      <td>${fmtDate(r.checkout)}</td>
      <td>${totalRooms}</td>
      <td>${r.pax || 0}</td>
      <td>${r.meal || '—'}</td>
      <td><span class="badge badge-${(r.status || 'pending').toLowerCase()}">${r.status || 'Pending'}</span></td>
      <td>${r.agent || '—'}</td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn-ghost sm" onclick="editRequest('${r.id}')">Edit</button>
          <button class="btn-ghost sm" onclick="openOffer('${r.id}')">Offer</button>
          <button class="btn-danger" onclick="deleteRequest('${r.id}')">Del</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

function editRequest(id) {
  const r = STATE.requests.find(x => x.id === id);
  if (!r) return;
  STATE.editId = id;
  nav('new', document.querySelector('[data-page=new]'));
  setTimeout(() => {
    document.getElementById('form-title').textContent = 'Edit: ' + r.ref;
    document.getElementById('f-ref').value = r.ref || '';
    document.getElementById('f-hotel-sel').value = r.hotel || '';
    document.getElementById('f-agent-sel').value = r.agent || '';
    document.getElementById('f-group').value = r.group_name || '';
    document.getElementById('f-country').value = r.country || '';
    document.getElementById('f-checkin').value = r.checkin || '';
    document.getElementById('f-checkout').value = r.checkout || '';
    document.getElementById('f-nights').value = r.nights || '';
    document.getElementById('f-pax').value = r.pax || '';
    document.getElementById('f-foc').value = r.foc || '';
    document.getElementById('f-notes').value = r.notes || '';
    document.getElementById('f-status-sel').value = r.status || 'Pending';
    document.getElementById('f-flexible').value = r.flexible || 'no';
    document.getElementById('f-payment').value = r.payment || '';
    document.getElementById('f-cancel').value = r.cancellation || '';
    document.querySelectorAll('#meal-tags .tag').forEach(t => {
      t.classList.toggle('selected', t.textContent === r.meal);
    });
    document.querySelectorAll('#type-tags .tag').forEach(t => {
      t.classList.toggle('selected', t.textContent === r.group_type);
    });
    STATE.roomCount = 0;
    document.getElementById('room-rows').innerHTML = '';
    const rooms = parseRooms(r.rooms);
    if (rooms.length) rooms.forEach(rm => addRoomRow(rm.type, rm.qty, rm.final));
    else addRoomRow();
    onHotelChange();
  }, 60);
}

function openOffer(id) {
  editRequest(id);
  setTimeout(() => generateEmail(), 300);
}

window.editRequest = editRequest;
window.openOffer = openOffer;

// ─── PRICELISTS ───────────────────────────────────────────────────────────────
async function loadPricelists() {
  const { data } = await sb.from('pricelists').select('*').order('hotel');
  STATE.pricelists = data || [];
}

async function handleUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  const hotel = document.getElementById('pl-hotel-sel').value;
  if (!hotel) { toast('Select a hotel first'); return; }
  const statusEl = document.getElementById('upload-status');
  statusEl.style.display = 'block';
  statusEl.textContent = 'Reading file...';

  const text = await file.text();
  const lines = text.split('\n').filter(l => l.trim());
  const entries = [];
  lines.slice(1).forEach(line => {
    const cols = line.split(/[,;]/).map(c => c.trim().replace(/"/g, ''));
    if (cols.length >= 4) {
      entries.push({
        hotel,
        room_type: cols[0] || 'DBL',
        date_from: cols[1] || null,
        date_to: cols[2] || null,
        price: parseFloat(cols[3]) || 0,
        meal: cols[4] || 'BB',
      });
    }
  });

  if (entries.length) {
    const { error } = await sb.from('pricelists').insert(entries);
    if (error) { statusEl.textContent = 'Error: ' + error.message; return; }
    await loadPricelists();
    renderPrices();
    statusEl.textContent = `✓ ${entries.length} entries imported for ${hotel}`;
    toast(`${entries.length} prices imported`);
  } else {
    statusEl.textContent = 'No valid rows found. Check format.';
  }
  e.target.value = '';
}

async function addManualPrice() {
  const hotel = document.getElementById('pl-manual-hotel').value;
  if (!hotel) { toast('Select a hotel'); return; }
  const entry = {
    hotel,
    room_type: document.getElementById('pl-room').value,
    date_from: document.getElementById('pl-from').value || null,
    date_to: document.getElementById('pl-to').value || null,
    meal: document.getElementById('pl-meal').value,
    price: parseFloat(document.getElementById('pl-price').value) || 0,
  };
  if (!entry.room_type || !entry.price) { toast('Room type and price required'); return; }
  await sb.from('pricelists').insert(entry);
  await loadPricelists();
  renderPrices();
  toast('Price entry added');
}

async function deletePrice(id) {
  await sb.from('pricelists').delete().eq('id', id);
  await loadPricelists();
  renderPrices();
}

window.handleUpload = handleUpload;
window.addManualPrice = addManualPrice;
window.deletePrice = deletePrice;

function renderPrices() {
  const h = document.getElementById('pl-view-hotel')?.value || '';
  const rows = STATE.pricelists.filter(p => !h || p.hotel === h);
  const tb = document.getElementById('pl-tbody');
  if (!rows.length) {
    tb.innerHTML = '<tr><td colspan="7" class="empty-row">No price entries yet</td></tr>';
    return;
  }
  tb.innerHTML = rows.map(p => `<tr>
    <td>${p.hotel}</td>
    <td>${p.room_type}</td>
    <td>${p.meal}</td>
    <td>${fmtDate(p.date_from)}</td>
    <td>${fmtDate(p.date_to)}</td>
    <td style="font-weight:500;font-family:var(--mono)">€${p.price}</td>
    <td><button class="btn-danger" onclick="deletePrice('${p.id}')">×</button></td>
  </tr>`).join('');
}

// ─── FORM HELPERS ─────────────────────────────────────────────────────────────
function initNewForm() {
  STATE.editId = null;
  document.getElementById('form-title').textContent = 'New group request';
  const yr = new Date().getFullYear();
  document.getElementById('f-ref').value = 'GRP-' + yr + '-' + String(STATE.requests.length + 1).padStart(3, '0');
  ['f-agent-sel','f-hotel-sel','f-group','f-country','f-checkin','f-checkout','f-nights','f-pax','f-foc','f-notes'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  document.getElementById('f-status-sel').value = 'Pending';
  document.getElementById('f-flexible').value = 'no';
  document.querySelectorAll('.tag').forEach(t => t.classList.remove('selected'));
  document.getElementById('email-preview').textContent = 'Fill in the request and click Generate.';
  STATE.roomCount = 0;
  document.getElementById('room-rows').innerHTML = '';
  addRoomRow();
  document.getElementById('f-agent-sel').value = STATE.profile?.full_name || '';
}

function addRoomRow(type = '', qty = '', final = '') {
  STATE.roomCount++;
  const id = 'rrow-' + STATE.roomCount;
  const n = STATE.roomCount;
  const div = document.createElement('div');
  div.className = 'room-row'; div.id = id;
  div.innerHTML = `
    <input placeholder="Room type (e.g. DBL)" value="${type}" style="flex:2" class="rm-type" oninput="refreshRec(${n})">
    <input type="number" placeholder="Qty" value="${qty}" style="width:60px" class="rm-qty" min="1">
    <span class="rec-price" id="rec-${n}"></span>
    <input type="number" placeholder="€/rm/night" value="${final}" style="width:110px" class="rm-final">
    <button class="btn-danger" onclick="document.getElementById('${id}').remove()">×</button>`;
  document.getElementById('room-rows').appendChild(div);
}

function refreshRec(n) {
  const hotel = document.getElementById('f-hotel-sel').value;
  const ci = document.getElementById('f-checkin').value;
  const meal = getSelTag('meal');
  const rt = document.querySelector('#rrow-' + n + ' .rm-type')?.value || '';
  const pl = STATE.pricelists.filter(p => p.hotel === hotel);
  const match = pl.find(p =>
    p.room_type?.toLowerCase() === rt.toLowerCase() &&
    (!meal || p.meal === meal) &&
    (!ci || (ci >= p.date_from && ci <= p.date_to))
  );
  const el = document.getElementById('rec-' + n);
  if (el) el.textContent = match ? 'Rec: €' + match.price : '';
}

function onHotelChange() {
  document.querySelectorAll('.rm-type').forEach((inp, i) => {
    const n = i + 1;
    refreshRec(n);
  });
}

function getRooms() {
  return Array.from(document.querySelectorAll('#room-rows .room-row')).map(row => ({
    type: row.querySelector('.rm-type')?.value || '',
    qty: parseInt(row.querySelector('.rm-qty')?.value) || 0,
    final: parseFloat(row.querySelector('.rm-final')?.value) || 0,
  })).filter(r => r.type);
}

function parseRooms(val) {
  if (!val) return [];
  try { return JSON.parse(val); } catch { return []; }
}

function toggleTag(el, group) {
  document.querySelectorAll('#' + group + '-tags .tag').forEach(t => {
    if (t !== el) t.classList.remove('selected');
  });
  el.classList.toggle('selected');
}

function getSelTag(group) {
  return document.querySelector('#' + group + '-tags .tag.selected')?.textContent || '';
}

function calcNights() {
  const ci = document.getElementById('f-checkin').value;
  const co = document.getElementById('f-checkout').value;
  if (ci && co) {
    const d = (new Date(co) - new Date(ci)) / 86400000;
    document.getElementById('f-nights').value = d > 0 ? d : '';
  }
}

window.addRoomRow = addRoomRow;
window.onHotelChange = onHotelChange;
window.toggleTag = toggleTag;
window.calcNights = calcNights;
window.refreshRec = refreshRec;

// ─── EMAIL ────────────────────────────────────────────────────────────────────
function generateEmail() {
  const rooms = getRooms();
  const nights = parseInt(document.getElementById('f-nights').value) || 0;
  const r = {
    id: document.getElementById('f-ref').value,
    hotel: document.getElementById('f-hotel-sel').value,
    group: document.getElementById('f-group').value,
    checkin: document.getElementById('f-checkin').value,
    checkout: document.getElementById('f-checkout').value,
    nights,
    pax: document.getElementById('f-pax').value,
    foc: document.getElementById('f-foc').value,
    rooms,
    meal: getSelTag('meal'),
    payment: document.getElementById('f-payment').value,
    cancel: document.getElementById('f-cancel').value,
    notes: document.getElementById('f-notes').value,
  };
  const lang = document.getElementById('f-lang').value;
  document.getElementById('email-preview').textContent = buildEmail(r, lang);
}

function buildEmail(r, lang) {
  const sig = lang === 'en' ? STATE.signatures.en : STATE.signatures.gr;
  const roomLines = r.rooms.map(rm => `  • ${rm.qty}x ${rm.type}: €${rm.final}/room/night`).join('\n');
  const total = r.rooms.reduce((s, rm) => s + (rm.qty * rm.final * (r.nights || 0)), 0);

  if (lang === 'en') return `Subject: Group Offer – ${r.hotel} | ${r.group} | ${fmtDate(r.checkin)}–${fmtDate(r.checkout)}

Dear [Guest Name],

Thank you for your inquiry. We are pleased to submit our offer for your group.

RESERVATION DETAILS
────────────────────────────────────
Reference:    ${r.id}
Property:     ${r.hotel}
Group:        ${r.group}
Check-in:     ${fmtDate(r.checkin)}
Check-out:    ${fmtDate(r.checkout)}
Duration:     ${r.nights} nights
Total guests: ${r.pax}

ACCOMMODATION
────────────────────────────────────
${roomLines}
Meal plan:    ${r.meal}${r.foc ? '\nFOC rooms:    ' + r.foc : ''}

ESTIMATED TOTAL
────────────────────────────────────
€${total.toLocaleString('en-EU')} (excl. local taxes & extras)

TERMS & CONDITIONS
────────────────────────────────────
Payment:      ${r.payment}
Cancellation: ${r.cancel}
${r.notes ? '\nSPECIAL REQUESTS\n────────────────────────────────────\n' + r.notes : ''}

This offer is subject to availability and valid for 7 days from the date of issue.

${sig || 'Kind regards,\n[Your Name]\n[Hotel Name]'}`;

  return `Θέμα: Προσφορά Ομάδας – ${r.hotel} | ${r.group} | ${fmtDate(r.checkin)}–${fmtDate(r.checkout)}

Αγαπητέ/ή,

Σας ευχαριστούμε για το ενδιαφέρον σας. Με χαρά σας αποστέλλουμε την παρακάτω προσφορά.

ΣΤΟΙΧΕΙΑ ΚΡΑΤΗΣΗΣ
────────────────────────────────────
Κωδικός:     ${r.id}
Κατάλυμα:    ${r.hotel}
Ομάδα:       ${r.group}
Άφιξη:       ${fmtDate(r.checkin)}
Αναχώρηση:   ${fmtDate(r.checkout)}
Διάρκεια:    ${r.nights} νύχτες
Σύνολο ατόμων: ${r.pax}

ΔΙΑΜΟΝΗ
────────────────────────────────────
${roomLines}
Γεύματα:     ${r.meal}${r.foc ? '\nΔωρεάν δωμάτια (FOC): ' + r.foc : ''}

ΕΚΤΙΜΩΜΕΝΟ ΣΥΝΟΛΟ
────────────────────────────────────
€${total.toLocaleString('el-GR')} (χωρίς τοπικούς φόρους)

ΟΡΟΙ & ΠΡΟΫΠΟΘΕΣΕΙΣ
────────────────────────────────────
Πληρωμή:     ${r.payment}
Ακύρωση:     ${r.cancel}
${r.notes ? '\nΕΙΔΙΚΑ ΑΙΤΗΜΑΤΑ\n────────────────────────────────────\n' + r.notes : ''}

Η παρούσα προσφορά ισχύει για 7 ημέρες και υπόκειται σε διαθεσιμότητα.

${sig || 'Με εκτίμηση,\n[Όνομα]\n[Ξενοδοχείο]'}`;
}

function copyEmail() {
  const t = document.getElementById('email-preview').textContent;
  navigator.clipboard.writeText(t).then(() => toast('Email copied to clipboard!'));
}

window.generateEmail = generateEmail;
window.copyEmail = copyEmail;

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
function renderDash() {
  const yr = parseInt(document.getElementById('dash-year').value) || new Date().getFullYear();
  const fh = document.getElementById('dash-hotel-filter').value;

  const cur = STATE.requests.filter(r => {
    const y = (r.created_at || r.checkin || '').slice(0, 4);
    return parseInt(y) === yr && (!fh || r.hotel === fh);
  });
  const prev = STATE.requests.filter(r => {
    const y = (r.created_at || r.checkin || '').slice(0, 4);
    return parseInt(y) === yr - 1 && (!fh || r.hotel === fh);
  });

  const confirmed = r => r.filter(x => x.status === 'Confirmed').length;
  const conv = r => r.length ? Math.round(confirmed(r) / r.length * 100) : 0;
  const totalRooms = r => r.reduce((s, x) => s + parseRooms(x.rooms).reduce((a, b) => a + (b.qty || 0), 0), 0);
  const totalPax = r => r.reduce((s, x) => s + (x.pax || 0), 0);

  // KPI cards
  const kpis = [
    { label: 'Total requests', val: cur.length, prev: prev.length },
    { label: 'Conversion rate', val: conv(cur) + '%', prev: conv(prev) + '%', raw: conv(cur) - conv(prev) },
    { label: 'Total rooms', val: totalRooms(cur), prev: totalRooms(prev) },
    { label: 'Total pax', val: totalPax(cur), prev: totalPax(prev) },
  ];
  document.getElementById('kpi-grid').innerHTML = kpis.map(k => {
    const delta = typeof k.val === 'number' ? k.val - k.prev : (k.raw !== undefined ? k.raw : null);
    const cls = delta >= 0 ? 'delta-pos' : 'delta-neg';
    const arrow = delta >= 0 ? '▲' : '▼';
    return `<div class="kpi-card">
      <div class="kpi-label">${k.label}</div>
      <div class="kpi-val">${typeof k.val === 'number' ? k.val.toLocaleString() : k.val}</div>
      <div class="kpi-sub">vs ${yr - 1}: ${typeof k.prev === 'number' ? k.prev.toLocaleString() : k.prev}</div>
      ${delta !== null ? `<div class="kpi-delta ${cls}">${arrow} ${Math.abs(delta)}${typeof k.val === 'string' && k.val.includes('%') ? '%' : ''}</div>` : ''}
    </div>`;
  }).join('');

  // Month chart
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const byMonth = new Array(12).fill(0);
  cur.forEach(r => {
    const d = r.created_at || r.checkin;
    if (d) byMonth[parseInt(d.slice(5, 7)) - 1]++;
  });
  const maxM = Math.max(...byMonth, 1);
  document.getElementById('month-chart').innerHTML = months.map((m, i) => `
    <div class="bar-row">
      <span class="bar-label">${m}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${Math.round(byMonth[i]/maxM*100)}%;background:var(--accent);color:#fff">${byMonth[i] || ''}</div></div>
    </div>`).join('');

  // Hotel chart
  const byHotel = {};
  cur.forEach(r => { byHotel[r.hotel] = (byHotel[r.hotel] || 0) + 1; });
  const maxH = Math.max(...Object.values(byHotel), 1);
  document.getElementById('hotel-chart').innerHTML = Object.entries(byHotel).map(([h, c]) => `
    <div class="bar-row">
      <span class="bar-label" title="${h}">${h.split(' ')[0]}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${Math.round(c/maxH*100)}%;background:var(--green);color:#fff">${c}</div></div>
    </div>`).join('') || '<p style="color:var(--muted);font-size:13px">No data</p>';

  // Agent performance
  const agentMap = {};
  cur.forEach(r => {
    if (!r.agent) return;
    if (!agentMap[r.agent]) agentMap[r.agent] = { total: 0, confirmed: 0 };
    agentMap[r.agent].total++;
    if (r.status === 'Confirmed') agentMap[r.agent].confirmed++;
  });
  document.getElementById('agent-perf').innerHTML = Object.entries(agentMap).map(([a, s]) => {
    const rate = s.total ? Math.round(s.confirmed / s.total * 100) : 0;
    const init = a.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    return `<div class="agent-row">
      <div class="agent-avatar">${init}</div>
      <div class="agent-info">
        <div class="name">${a}</div>
        <div class="sub">${s.total} requests · ${s.confirmed} confirmed</div>
      </div>
      <div class="agent-stat">
        <div class="rate">${rate}%</div>
        <div class="sub">conversion</div>
        <div class="prog-bar"><div class="prog-fill" style="width:${rate}%"></div></div>
      </div>
    </div>`;
  }).join('') || '<p style="color:var(--muted);font-size:13px">No data for this period</p>';

  // YoY
  document.getElementById('yoy-prev-label').textContent = yr - 1;
  document.getElementById('yoy-cur-label').textContent = yr;
  const yoyRows = [
    { label: 'Requests', c: cur.length, p: prev.length },
    { label: 'Confirmed', c: confirmed(cur), p: confirmed(prev) },
    { label: 'Conversion', c: conv(cur), p: conv(prev), sfx: '%' },
    { label: 'Total rooms', c: totalRooms(cur), p: totalRooms(prev) },
    { label: 'Total pax', c: totalPax(cur), p: totalPax(prev) },
  ];
  document.getElementById('yoy-tbody').innerHTML = yoyRows.map(row => {
    const d = row.c - row.p;
    const pct = row.p ? Math.round(Math.abs(d) / row.p * 100) : null;
    const cls = d >= 0 ? 'delta-pos' : 'delta-neg';
    return `<tr>
      <td style="font-weight:500">${row.label}</td>
      <td>${row.p}${row.sfx || ''}</td>
      <td style="font-weight:500">${row.c}${row.sfx || ''}</td>
      <td class="${cls}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d)}${row.sfx || ''}${pct !== null ? ' (' + pct + '%)' : ''}</td>
    </tr>`;
  }).join('');
}

// ─── NAVIGATION ───────────────────────────────────────────────────────────────
function nav(page, linkEl) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const pageEl = document.getElementById('page-' + page);
  if (pageEl) pageEl.classList.add('active');
  if (linkEl) linkEl.classList.add('active');

  if (page === 'requests') renderList();
  if (page === 'new') initNewForm();
  if (page === 'pricelist') { populatePricelistSelects(); renderPrices(); }
  if (page === 'dashboard') { initDashYear(); renderDash(); }
  if (page === 'settings') renderSettings();
}
window.nav = nav;

// ─── SELECTS ──────────────────────────────────────────────────────────────────
function populateSelects() {
  populateSelectsForFilter();
  // Form selects
  ['f-hotel-sel'].forEach(id => {
    const el = document.getElementById(id); if (!el) return;
    el.innerHTML = '<option value="">Select hotel</option>';
    STATE.hotels.forEach(h => el.appendChild(new Option(h, h)));
  });
  ['f-agent-sel'].forEach(id => {
    const el = document.getElementById(id); if (!el) return;
    el.innerHTML = '<option value="">Select agent</option>';
    STATE.agents.forEach(a => el.appendChild(new Option(a, a)));
  });
  populatePricelistSelects();
  // Dashboard hotel filter
  const dhf = document.getElementById('dash-hotel-filter');
  if (dhf) {
    dhf.innerHTML = '<option value="">All hotels</option>';
    STATE.hotels.forEach(h => dhf.appendChild(new Option(h, h)));
  }
}

function populateSelectsForFilter() {
  ['f-hotel'].forEach(id => {
    const el = document.getElementById(id); if (!el) return;
    const cur = el.value;
    el.innerHTML = '<option value="">All hotels</option>';
    STATE.hotels.forEach(h => el.appendChild(new Option(h, h)));
    el.value = cur;
  });
  ['f-agent'].forEach(id => {
    const el = document.getElementById(id); if (!el) return;
    const cur = el.value;
    el.innerHTML = '<option value="">All agents</option>';
    STATE.agents.forEach(a => el.appendChild(new Option(a, a)));
    el.value = cur;
  });
}

function populatePricelistSelects() {
  ['pl-hotel-sel', 'pl-manual-hotel', 'pl-view-hotel'].forEach(id => {
    const el = document.getElementById(id); if (!el) return;
    const cur = el.value;
    el.innerHTML = id === 'pl-view-hotel' ? '<option value="">All hotels</option>' : '<option value="">Select hotel</option>';
    STATE.hotels.forEach(h => el.appendChild(new Option(h, h)));
    if (cur) el.value = cur;
  });
}

function initDashYear() {
  const sel = document.getElementById('dash-year');
  if (sel.children.length) return;
  const yr = new Date().getFullYear();
  for (let y = yr; y >= yr - 4; y--) sel.appendChild(new Option(y, y));
  sel.value = yr;
}

// ─── EXPORT ───────────────────────────────────────────────────────────────────
function exportCSV() {
  const headers = ['Ref','Hotel','Group','Country','Check-in','Check-out','Nights','Pax','Rooms','Meal','Status','Agent','Type','Payment','Cancellation','Notes'];
  const rows = STATE.requests.map(r => {
    const rooms = parseRooms(r.rooms);
    return [r.ref, r.hotel, r.group_name, r.country, r.checkin, r.checkout, r.nights, r.pax,
      rooms.reduce((s, x) => s + x.qty, 0), r.meal, r.status, r.agent,
      r.group_type, r.payment, r.cancellation, r.notes || ''
    ].map(v => '"' + String(v || '').replace(/"/g, '""') + '"').join(',');
  });
  const csv = [headers.join(','), ...rows].join('\n');
  const a = document.createElement('a');
  a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  a.download = 'group_requests_' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  toast('CSV exported');
}
window.exportCSV = exportCSV;

// ─── UTILS ────────────────────────────────────────────────────────────────────
function fmtDate(d) {
  if (!d) return '—';
  const p = d.slice(0, 10).split('-');
  return p[2] + '/' + p[1] + '/' + p[0];
}

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2500);
}
