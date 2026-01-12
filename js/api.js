/* ========= НАСТРОЙКИ ========= */
const API_KEY = ''; // <-- ПУСТО = DEMO режим (без API)
const API_BASE = 'http://exam-api-courses.std-900.ist.mospolytech.ru';

/* ========= DEMO DATA ========= */
const DEMO = {
  courses: [
    {
      id: 1,
      name: 'English for Travel',
      description: 'Практический курс английского для путешествий.',
      teacher: 'Anna Petrova',
      level: 'Beginner',
      total_length: 8,
      week_length: 2,
      start_dates: [
        '2026-02-01T09:00:00',
        '2026-02-01T12:00:00',
        '2026-03-01T17:00:00'
      ],
      course_fee_per_hour: 450
    },
    {
      id: 2,
      name: 'Deutsch A2',
      description: 'Немецкий язык, уровень A2.',
      teacher: 'Markus Klein',
      level: 'Intermediate',
      total_length: 10,
      week_length: 3,
      start_dates: [
        '2026-02-10T18:00:00',
        '2026-02-15T12:00:00',
        '2026-03-05T09:00:00'
      ],
      course_fee_per_hour: 550
    },
    {
      id: 3,
      name: 'Spanish Speaking Club',
      description: 'Разговорная практика испанского.',
      teacher: 'Carlos Ruiz',
      level: 'Advanced',
      total_length: 6,
      week_length: 2,
      start_dates: [
        '2026-02-03T17:00:00',
        '2026-02-07T09:00:00',
        '2026-02-20T18:00:00'
      ],
      course_fee_per_hour: 600
    },
    {
      id: 4,
      name: 'French Basics',
      description: 'Французский с нуля.',
      teacher: 'Marie Dubois',
      level: 'Beginner',
      total_length: 8,
      week_length: 2,
      start_dates: [
        '2026-02-02T12:00:00',
        '2026-02-12T09:00:00',
        '2026-03-02T17:00:00'
      ],
      course_fee_per_hour: 500
    },
    {
      id: 5,
      name: 'Italian B1',
      description: 'Итальянский уровень B1.',
      teacher: 'Luca Romano',
      level: 'Intermediate',
      total_length: 12,
      week_length: 4,
      start_dates: [
        '2026-02-04T18:00:00',
        '2026-02-18T12:00:00',
        '2026-03-10T09:00:00'
      ],
      course_fee_per_hour: 520
    },
    {
      id: 6,
      name: 'Business English',
      description: 'Деловой английский для работы и собеседований.',
      teacher: 'Elena Smirnova',
      level: 'Advanced',
      total_length: 8,
      week_length: 5,
      start_dates: [
        '2026-02-06T09:00:00',
        '2026-02-21T18:00:00',
        '2026-03-06T12:00:00'
      ],
      course_fee_per_hour: 700
    }
  ],
  tutors: [
    {
      id: 1,
      name: 'Irina Petrovna',
      work_experience: 5,
      languages_spoken: ['English', 'Spanish', 'Russian'],
      languages_offered: ['English', 'Russian'],
      language_level: 'Advanced',
      price_per_hour: 900
    },
    {
      id: 2,
      name: 'Dmitry Ivanov',
      work_experience: 2,
      languages_spoken: ['German', 'English', 'Russian'],
      languages_offered: ['German'],
      language_level: 'Intermediate',
      price_per_hour: 650
    },
    {
      id: 3,
      name: 'Marie Laurent',
      work_experience: 7,
      languages_spoken: ['French', 'English'],
      languages_offered: ['French'],
      language_level: 'Advanced',
      price_per_hour: 1100
    },
    {
      id: 4,
      name: 'Carlos Ruiz',
      work_experience: 3,
      languages_spoken: ['Spanish', 'English'],
      languages_offered: ['Spanish'],
      language_level: 'Beginner',
      price_per_hour: 600
    }
  ],
  orders: [] // хранится в localStorage
};

function isDemoMode() {
  return !API_KEY || String(API_KEY).trim().length === 0;
}

/* ========= STORAGE (DEMO) ========= */
const ORDERS_KEY = 'lp_demo_orders_v1';

function loadDemoOrders() {
  try {
    const raw = localStorage.getItem(ORDERS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveDemoOrders(orders) {
  localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
}

/* ========= API HELPERS ========= */
function buildUrl(path) {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${cleanPath}?api_key=${encodeURIComponent(API_KEY)}`;
}

async function apiGet(path) {
  if (isDemoMode()) {
    if (path === '/api/courses') return DEMO.courses;
    if (path === '/api/tutors') return DEMO.tutors;
    if (path === '/api/orders') return loadDemoOrders();

    // details
    const cMatch = path.match(/^\/api\/courses\/(\d+)$/);
    if (cMatch) return DEMO.courses.find(c => c.id === Number(cMatch[1])) || null;

    const tMatch = path.match(/^\/api\/tutors\/(\d+)$/);
    if (tMatch) return DEMO.tutors.find(t => t.id === Number(tMatch[1])) || null;

    // legacy endpoint in spec
    const cMatch2 = path.match(/^\/api\/course\/(\d+)$/);
    if (cMatch2) return DEMO.courses.find(c => c.id === Number(cMatch2[1])) || null;

    throw new Error('DEMO: неизвестный GET ' + path);
  }

  const res = await fetch(buildUrl(path));
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Ошибка GET');
  return data;
}

async function apiSend(path, method, bodyObj) {
  if (isDemoMode()) {
    let orders = loadDemoOrders();

    // POST /api/orders
    if (path === '/api/orders' && method === 'POST') {
      const newId = orders.length ? Math.max(...orders.map(o => o.id)) + 1 : 1;
      const item = { id: newId, student_id: 1, ...bodyObj };
      orders.push(item);
      saveDemoOrders(orders);
      return item;
    }

    // PUT /api/orders/{id}
    const putMatch = path.match(/^\/api\/orders\/(\d+)$/);
    if (putMatch && method === 'PUT') {
      const id = Number(putMatch[1]);
      orders = orders.map(o => (o.id === id ? { ...o, ...bodyObj } : o));
      saveDemoOrders(orders);
      return orders.find(o => o.id === id);
    }

    // DELETE /api/orders/{id}
    const delMatch = path.match(/^\/api\/orders\/(\d+)$/);
    if (delMatch && method === 'DELETE') {
      const id = Number(delMatch[1]);
      orders = orders.filter(o => o.id !== id);
      saveDemoOrders(orders);
      return { id };
    }

    throw new Error('DEMO: неизвестный запрос ' + method + ' ' + path);
  }

  const res = await fetch(buildUrl(path), {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(bodyObj || {})
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Ошибка запроса');
  return data;
}

/* ========= UI ALERTS ========= */
function showAlert(message, type = 'success') {
  const box = document.getElementById('alertsArea');
  if (!box) return;

  const id = `a_${Date.now()}`;
  const html = `
    <div class="alert alert-${type} alert-dismissible fade show" id="${id}" role="alert">
      <div>${message}</div>
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Закрыть"></button>
    </div>
  `;
  box.insertAdjacentHTML('afterbegin', html);

  setTimeout(() => {
    const el = document.getElementById(id);
    if (el && window.bootstrap) bootstrap.Alert.getOrCreateInstance(el).close();
  }, 5000);
}

/* ========= DATE/TIME UTILS ========= */
function pad2(n) { return String(n).padStart(2, '0'); }

function toDateInputValue(isoDateTime) { return String(isoDateTime).slice(0, 10); }
function toTimeValue(isoDateTime) { return String(isoDateTime).slice(11, 16); }

function addHoursToTimeHHMM(timeHHMM, hours) {
  const [h, m] = timeHHMM.split(':').map(Number);
  const total = h * 60 + m + Math.round(hours * 60);
  const hh = Math.floor((total % (24 * 60)) / 60);
  const mm = total % 60;
  return `${pad2(hh)}:${pad2(mm)}`;
}

function isWeekend(dateYYYYMMDD) {
  const d = new Date(`${dateYYYYMMDD}T00:00:00`);
  const day = d.getDay();
  return day === 0 || day === 6;
}

function todayYYYYMMDD() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function diffDays(dateA, dateB) {
  const a = new Date(`${dateA}T00:00:00`).getTime();
  const b = new Date(`${dateB}T00:00:00`).getTime();
  return Math.round((a - b) / (24 * 60 * 60 * 1000));
}
