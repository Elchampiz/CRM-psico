// ======== utils/dom.js ========
const $ = s => document.querySelector(s);

// ======== utils/dates.js ========
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const monday = d => {
  const x = new Date(d);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  x.setHours(0, 0, 0, 0);
  return x;
};

// ======== utils/format.js ========
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = s => String(s).replace(/[&<>"]/g, c => ESC[c]);
const t12 = t => {
  const [h, m] = t.split(':').map(Number);
  const s = h >= 12 ? 'p. m.' : 'a. m.';
  return `${h % 12 || 12}:${pad(m)} ${s}`;
};
const fmt = (d, o) => d.toLocaleDateString('es-CO', o);

// ======== state.js ========
const API_URL = 'api.php';
const state = { data: [], ws: monday(new Date()), editId: null, q: '' };

async function loadFromServer() {
  try {
    const res = await fetch(API_URL);
    const json = await res.json();
    if (json.ok && Array.isArray(json.data)) {
      state.data = json.data;
    } else {
      console.error('Respuesta inesperada de api.php:', json);
    }
  } catch (e) {
    console.error('Error cargando citas desde el servidor:', e);
  }
}

async function apiCreate(item) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(item)
  });
  return res.json();
}

async function apiUpdate(item) {
  const res = await fetch(API_URL, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(item)
  });
  return res.json();
}

async function apiDelete(id) {
  const res = await fetch(`${API_URL}?id=${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
  return res.json();
}

const findById = id => state.data.find(x => x.id === id);

function moveToDate(p, date) {
  p.date = date;
  if (p.status === 'notificado') p.status = 'pendiente';
}

// ======== whatsapp.js ========
const hasPhone = p => !!(p.phone || '').replace(/\D/g, '');

function waLink(p) {
  let n = (p.phone || '').replace(/\D/g, '');
  if (n.length === 10) n = '57' + n;
  const d = parse(p.date), td = iso(new Date()), tm = iso(addDays(new Date(), 1));
  const cuando = p.date === td ? 'hoy'
    : p.date === tm ? 'mañana'
    : 'el ' + fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });
  const nombre = p.name.split(' ')[0].replace(/\(.*/, '');
  const msg = `Hola ${nombre}, te escribo para recordarte que tu sesión es ${cuando} a las ${t12(p.time)}. ¡Te espero!`;
  return `https://wa.me/${n}?text=${encodeURIComponent(msg)}`;
}

// ======== ui/render.js ========
const STATUS_LABEL = { pendiente: 'Pendiente', notificado: 'Notificado ✓', realizada: 'Realizada' };

function nextAppointment() {
  const now = new Date();
  const nowKey = iso(now) + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes());
  return state.data
    .filter(p => p.status !== 'realizada' && (p.date + ' ' + p.time) >= nowKey)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
}

function renderStats(days, todayS) {
  const { data } = state;
  const wk = data.filter(p => p.date >= iso(days[0]) && p.date <= iso(days[6]));
  const next = nextAppointment();
  $('#stats').innerHTML = `<div class="stat"><b>${data.filter(p => p.date === todayS).length}</b><span>Sesiones hoy</span></div>
 <div class="stat"><b>${wk.length}</b><span>Esta semana</span></div>
 <div class="stat"><b>${new Set(data.map(p => p.name.toLowerCase())).size}</b><span>Pacientes</span></div>
 <div class="stat"><b>${next ? t12(next.time) : '—'}</b><span>${next ? 'Próxima: ' + esc(next.name.split(' ')[0]) + ' · ' + fmt(parse(next.date), { weekday: 'short', day: 'numeric' }) : 'Sin próximas citas'}</span></div>`;
}

function renderCard(p) {
  return `<div class="card ${p.status}" draggable="true" data-id="${p.id}">
   <div class="time">🕒 ${t12(p.time)}</div><div class="name">${esc(p.name)}</div>
   <div class="meta">📱 ${esc(p.phone || '')}${p.notes ? '<br>📝 ' + esc(p.notes) : ''}</div>
   <span class="tag">${STATUS_LABEL[p.status]}</span>
   <div class="acts"><button class="wa" data-act="wa" data-id="${p.id}">💬 Avisar</button>
   <button data-act="prev" data-id="${p.id}" title="Un día antes">‹</button><button data-act="next" data-id="${p.id}" title="Un día después">›</button>
   <button data-act="done" data-id="${p.id}" title="Marcar realizada">✔</button><button data-act="edit" data-id="${p.id}" title="Editar">✎</button></div></div>`;
}

function renderColumn(d, todayS) {
  const k = iso(d);
  const list = state.data
    .filter(p => p.date === k && (!state.q || p.name.toLowerCase().includes(state.q)))
    .sort((a, b) => a.time.localeCompare(b.time));
  return `<div class="col ${k === todayS ? 'today' : ''}" data-date="${k}">
  <div class="ch"><div><b>${fmt(d, { weekday: 'long' })}</b><small>${fmt(d, { day: 'numeric', month: 'short' })} · ${list.length} cita(s)</small></div><button class="add" data-act="add" data-date="${k}" title="Agregar cita">+</button></div>
  ${list.map(renderCard).join('') || '<div class="empty">Día libre ✨<br>Suelta una tarjeta aquí</div>'}
  </div>`;
}

function render() {
  const todayS = iso(new Date());
  const days = [...Array(7)].map((_, i) => addDays(state.ws, i));
  renderStats(days, todayS);
  $('#range').textContent = fmt(days[0], { day: 'numeric', month: 'long' }) + ' – ' + fmt(days[6], { day: 'numeric', month: 'long', year: 'numeric' });
  $('#board').innerHTML = days.map(d => renderColumn(d, todayS)).join('');
}

// ======== ui/form.js ========
function openForm(id, date) {
  state.editId = id;
  const p = findById(id) || { name: '', date: date || iso(new Date()), time: '09:00', phone: '', notes: '' };
  $('#dt').textContent = id ? 'Editar cita' : 'Nueva cita';
  $('#fn').value = p.name;
  $('#fd').value = p.date;
  $('#fh').value = p.time;
  $('#fp').value = p.phone || '';
  $('#fnote').value = p.notes || '';
  $('#del').style.display = id ? '' : 'none';
  $('#dlg').showModal();
}

async function submitForm() {
  const name = $('#fn').value.trim(), date = $('#fd').value, time = $('#fh').value, phone = $('#fp').value.trim();
  if (!name || !date || !time) { alert('Completa nombre, fecha y hora.'); return; }
  const rec = { name, date, time, phone, notes: $('#fnote').value.trim() };

  if (state.editId) {
    const p = findById(state.editId);
    const moved = p.date !== date || p.time !== time;
    Object.assign(p, rec);
    if (moved && p.status === 'notificado') p.status = 'pendiente';
    const res = await apiUpdate(p);
    if (!res.ok) { alert(res.error || 'Error al actualizar la cita.'); return; }
  } else {
    const nueva = { id: String(Date.now()), status: 'pendiente', ...rec };
    const res = await apiCreate(nueva);
    if (!res.ok) { alert(res.error || 'Error al guardar la cita.'); return; }
    state.data.push(nueva);
  }

  state.ws = monday(parse(date));
  $('#dlg').close();
  render();
}

async function deleteAppointment() {
  if (!confirm('¿Eliminar esta cita?')) return;
  const id = state.editId;
  const res = await apiDelete(id);
  if (!res.ok) { alert(res.error || 'Error al eliminar la cita.'); return; }
  state.data = state.data.filter(x => x.id !== id);
  $('#dlg').close();
  render();
}

function bindForm() {
  $('#ok').onclick = submitForm;
  $('#cancel').onclick = () => $('#dlg').close();
  $('#del').onclick = deleteAppointment;
}

// ======== ui/toolbar.js ========
function bindToolbar() {
  $('#new').onclick = () => openForm(null);
  $('#prev').onclick = () => { state.ws = addDays(state.ws, -7); render(); };
  $('#next').onclick = () => { state.ws = addDays(state.ws, 7); render(); };
  $('#today').onclick = () => { state.ws = monday(new Date()); render(); };
  $('#search').oninput = e => { state.q = e.target.value.toLowerCase(); render(); };
  $('#theme').onclick = () => {
    const r = document.documentElement;
    const dark = getComputedStyle(r).colorScheme === 'dark';
    r.dataset.theme = dark ? 'light' : 'dark';
  };
}

// ======== ui/board-actions.js ========
const boardActions = {
  add: (p, b) => openForm(null, b.dataset.date),
  edit: p => openForm(p.id),
  wa(p) {
    if (!hasPhone(p)) { alert('Este paciente no tiene número de WhatsApp.'); return; }
    window.open(waLink(p), '_blank', 'noopener');
    if (p.status === 'pendiente') p.status = 'notificado';
    return true;
  },
  prev: p => { moveToDate(p, iso(addDays(parse(p.date), -1))); return true; },
  next: p => { moveToDate(p, iso(addDays(parse(p.date), 1))); return true; },
  done: p => { p.status = p.status === 'realizada' ? 'pendiente' : 'realizada'; return true; },
};

function bindBoardActions() {
  $('#board').addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const p = findById(b.dataset.id);
    const handler = boardActions[b.dataset.act];
    if (handler && handler(p, b)) {
      if (p) await apiUpdate(p);
      render();
    }
  });
}

// ======== ui/dnd.js ========
function bindDragAndDrop() {
  const board = $('#board');
  let dragId = null;

  board.addEventListener('dragstart', e => {
    const c = e.target.closest('.card');
    if (!c) return;
    dragId = c.dataset.id;
    c.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragId);
  });

  board.addEventListener('dragend', () => {
    dragId = null;
    document.querySelectorAll('.over,.dragging').forEach(x => x.classList.remove('over', 'dragging'));
  });

  board.addEventListener('dragover', e => {
    const c = e.target.closest('.col');
    if (!c) return;
    e.preventDefault();
    document.querySelectorAll('.over').forEach(x => x.classList.remove('over'));
    c.classList.add('over');
  });

  board.addEventListener('drop', async e => {
    const c = e.target.closest('.col');
    if (!c || !dragId) return;
    e.preventDefault();
    const p = findById(dragId);
    if (p && p.date !== c.dataset.date) {
      moveToDate(p, c.dataset.date);
      await apiUpdate(p);
    }
    render();
  });
}

// ======== main.js ========
(async function init() {
  bindForm();
  bindToolbar();
  bindBoardActions();
  bindDragAndDrop();
  await loadFromServer();
  render();
})();