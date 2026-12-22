import {
  addHabit,
  deleteHabit,
  getDueReminders,
  getStats,
  getWorkoutSummary,
  lastNDays,
  mergeStates,
  normalizeState,
  todayYMD,
  toggleCheckin,
} from './logic.js';
import {
  SESSION_KEYS,
  pairSyncDevice,
  pullStateFromSync,
  pushStateToSync,
  readSessionValue,
  writeSessionValue,
} from './sync.js';

const STORAGE_KEY = 'habitos_app_v1';
const SYNC_APP = 'habitos';

let state = loadState();
const today = todayYMD();
const days = lastNDays(today, 7);

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return normalizeState(null);
    return normalizeState(JSON.parse(raw));
  } catch {
    return normalizeState(null);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota
  }
}

function setStatus(message, kind = 'ok') {
  const el = document.getElementById('syncStatus');
  if (!el) return;
  el.textContent = message;
  el.className = kind === 'err' ? 'error' : 'ok';
}

function dayLabel(ymd) {
  const [, m, d] = ymd.split('-');
  return `${Number(d)}/${Number(m)}`;
}

function renderStats(stats) {
  const el = document.getElementById('stats');
  el.replaceChildren();
  const parts = [
    ['Hábitos', stats.totalHabits],
    ['Hechos hoy', `${stats.doneToday}/${stats.totalHabits}`],
    ['Mejor racha', stats.bestStreak],
  ];
  for (const [label, value] of parts) {
    const pill = document.createElement('span');
    pill.className = 'pill';
    pill.append(`${label}: `);
    const strong = document.createElement('strong');
    strong.textContent = String(value);
    pill.append(strong);
    el.append(pill);
  }
}

function renderHabits(stats) {
  const list = document.getElementById('habitList');
  const empty = document.getElementById('emptyMsg');
  list.replaceChildren();
  empty.classList.toggle('hidden', stats.habitStats.length > 0);
  for (const habit of stats.habitStats) {
    const li = document.createElement('li');
    li.className = 'item';

    const main = document.createElement('div');
    main.className = 'item-main';
    const header = document.createElement('div');
    header.className = 'habit-name';
    header.style.color = habit.color;
    const emoji = document.createElement('span');
    emoji.textContent = habit.emoji;
    const name = document.createElement('span');
    name.textContent = habit.name;
    header.append(emoji, name);

    const streak = document.createElement('span');
    streak.className = 'streak';
    streak.textContent = `🔥 ${habit.streak} · récord ${habit.best}${habit.reminderTime ? ` · ⏰ ${habit.reminderTime}` : ''}`;
    header.append(streak);
    main.append(header);

    const dayRow = document.createElement('div');
    dayRow.className = 'days';
    for (const day of days) {
      const dates = state.checkins[habit.id] || [];
      const checked = dates.includes(day);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `day${checked ? ' done' : ''}${day === today ? ' today' : ''}`;
      btn.title = `Marcar ${day}`;
      btn.textContent = checked ? '✓' : dayLabel(day);
      btn.addEventListener('click', () => {
        state = toggleCheckin(state, habit.id, day);
        saveState();
        render();
      });
      dayRow.append(btn);
    }
    main.append(dayRow);

    const actions = document.createElement('div');
    actions.className = 'actions';
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'danger';
    delBtn.textContent = 'Borrar';
    delBtn.addEventListener('click', () => {
      if (!window.confirm(`¿Borrar el hábito "${habit.name}" y su historial?`)) return;
      state = deleteHabit(state, habit.id);
      saveState();
      render();
    });
    actions.append(delBtn);

    li.append(main, actions);
    list.append(li);
  }
}

function render() {
  const stats = getStats(state, today);
  renderStats(stats);
  renderHabits(stats);
}

function setupForm() {
  const form = document.getElementById('habitForm');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const errorEl = document.getElementById('formError');
    errorEl.textContent = '';
    try {
      state = addHabit(state, {
        name: document.getElementById('name').value,
        emoji: document.getElementById('emoji').value,
        color: document.getElementById('color').value,
        reminderTime: document.getElementById('reminder').value,
      });
      saveState();
      form.reset();
      document.getElementById('emoji').value = '✅';
      document.getElementById('color').value = '#34d399';
      document.getElementById('reminder').value = '';
      render();
    } catch (err) {
      errorEl.textContent = err instanceof Error ? err.message : 'No se pudo añadir el hábito.';
    }
  });
}

function setupSync() {
  const passInput = document.getElementById('syncPassphrase');
  passInput.value = readSessionValue(SESSION_KEYS.syncPassphrase);
  passInput.addEventListener('input', (e) => {
    writeSessionValue(SESSION_KEYS.syncPassphrase, e.target.value.trim());
  });

  document.getElementById('pairBtn').addEventListener('click', async () => {
    const code = document.getElementById('pairCode').value.trim();
    if (!code) {
      setStatus('Introduce el código de emparejamiento.', 'err');
      return;
    }
    setStatus('Emparejando…');
    const result = await pairSyncDevice(code);
    if (!result.ok || !result.token) {
      setStatus(result.error || 'No se pudo emparejar.', 'err');
      return;
    }
    writeSessionValue(SESSION_KEYS.syncToken, result.token);
    document.getElementById('pairCode').value = '';
    const scopes = result.scopes?.length ? result.scopes.join(', ') : 'sin alcances';
    setStatus(`Dispositivo emparejado (${scopes}). Configura la frase y pulsa Sincronizar ahora.`);
  });

  document.getElementById('syncBtn').addEventListener('click', async () => {
    const token = readSessionValue(SESSION_KEYS.syncToken).trim();
    const passphrase = readSessionValue(SESSION_KEYS.syncPassphrase).trim();
    if (!token) {
      setStatus('Empareja este dispositivo con un código de un solo uso.', 'err');
      return;
    }
    if (!passphrase) {
      setStatus('Escribe la frase de cifrado compartida.', 'err');
      return;
    }
    setStatus('Sincronizando…');
    const pulled = await pullStateFromSync({ app: SYNC_APP, token, passphrase });
    if (!pulled.ok) {
      setStatus(pulled.error || 'No se pudieron leer los datos remotos.', 'err');
      return;
    }
    let merged;
    let baseVersion;
    if (pulled.notFound) {
      merged = state;
      baseVersion = 0;
    } else {
      const remote = normalizeState(pulled.state);
      merged = mergeStates(state, remote);
      baseVersion = pulled.version ?? 0;
    }
    const pushed = await pushStateToSync({ app: SYNC_APP, token, state: merged, passphrase, baseVersion });
    if (!pushed.ok) {
      setStatus(pushed.error || 'No se pudo guardar en Personal OS.', 'err');
      return;
    }
    state = merged;
    saveState();
    render();
    setStatus(`Sincronizado con Personal OS (v${pushed.version ?? '?'}).`);
  });
}

const NOTIFIED_KEY = 'habitos_notified_v1';

function loadNotifiedKeys() {
  try {
    const raw = localStorage.getItem(NOTIFIED_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveNotifiedKeys(keys) {
  try {
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify(keys.slice(-500)));
  } catch {
    // ignore
  }
}

function currentHHMM() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function checkReminders() {
  const statusEl = document.getElementById('notifyStatus');
  if (!('Notification' in window)) {
    if (statusEl) statusEl.textContent = 'Este navegador no soporta notificaciones.';
    return;
  }
  if (Notification.permission !== 'granted') return;
  const keys = loadNotifiedKeys();
  const due = getDueReminders(state, today, currentHHMM(), keys);
  for (const id of due) {
    const habit = state.habits.find((h) => h.id === id);
    if (!habit) continue;
    try {
      new Notification(`Hábito pendiente: ${habit.name}`, { body: `Recordatorio ${habit.reminderTime}` });
    } catch {
      // ignore notification errors
    }
    keys.push(`${id}:${today}`);
  }
  if (due.length) saveNotifiedKeys(keys);
  if (statusEl) statusEl.textContent = `Recordatorios activos (${keys.length} avisos registrados).`;
}

function setupReminders() {
  const btn = document.getElementById('notifyBtn');
  const statusEl = document.getElementById('notifyStatus');
  if (!('Notification' in window)) {
    btn.disabled = true;
    statusEl.textContent = 'Este navegador no soporta notificaciones.';
    return;
  }
  const update = () => {
    statusEl.textContent = Notification.permission === 'granted'
      ? 'Recordatorios permitidos: se avisará mientras la app esté abierta.'
      : 'Activa las notificaciones para recibir recordatorios mientras la app esté abierta.';
  };
  update();
  btn.addEventListener('click', async () => {
    try {
      await Notification.requestPermission();
    } catch {
      // ignore
    }
    update();
    checkReminders();
  });
  setInterval(checkReminders, 30000);
  checkReminders();
}

function setupKovaIntegration() {
  document.getElementById('kovaBtn').addEventListener('click', async () => {
    const statusEl = document.getElementById('kovaStatus');
    const token = readSessionValue(SESSION_KEYS.syncToken).trim();
    const passphrase = readSessionValue(SESSION_KEYS.syncPassphrase).trim();
    if (!token || !passphrase) {
      statusEl.textContent = 'Necesitas dispositivo emparejado y frase para leer Kova.';
      return;
    }
    statusEl.textContent = 'Leyendo sesiones de Kova…';
    const pulled = await pullStateFromSync({ app: 'ironlog', token, passphrase });
    if (!pulled.ok) {
      statusEl.textContent = pulled.forbidden
        ? 'Sin permiso para ironlog: genera un código con --scope habitos --scope ironlog:ro.'
        : pulled.error || 'No se pudo leer Kova.';
      return;
    }
    if (pulled.notFound) {
      statusEl.textContent = 'Kova aún no tiene datos sincronizados.';
      return;
    }
    const summary = getWorkoutSummary(pulled.state);
    const minutes = Math.round(summary.totalElapsedSec / 60);
    statusEl.textContent = `Kova: ${summary.count} sesiones · última ${summary.lastDate || '—'} · ${minutes} min registrados`;
  });
}

setupForm();
setupSync();
setupReminders();
setupKovaIntegration();
render();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
