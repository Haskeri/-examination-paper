/* global apiGet, apiSend, showAlert, toDateInputValue, toTimeValue, addHoursToTimeHHMM, computeTotalPrice, todayYYYYMMDD */

let ORDER_MODAL;
let DETAILS_MODAL;
let DELETE_MODAL;

let ORDERS = [];
let ORDERS_PAGE = 1;
const ORDERS_PAGE_SIZE = 5;

let CURRENT_DELETE_ID = null;

// cache for details
const courseCache = new Map();
const tutorCache = new Map();

document.addEventListener('DOMContentLoaded', () => {
  ORDER_MODAL = getModal('orderModal');
  DETAILS_MODAL = getModal('detailsModal');
  DELETE_MODAL = getModal('deleteModal');

  // account page init
  if (document.getElementById('ordersTbody')) {
    loadOrders();
    bindDeleteYes();
  }

  // shared modal form init (index + account)
  if (document.getElementById('orderForm')) {
    bindOrderForm();
  }
});

// Make available for other scripts (courses.js/tutors.js)
window.openOrderModal = openOrderModal;

function getModal(id) {
  const el = document.getElementById(id);
  if (!el || !window.bootstrap) return null;
  return bootstrap.Modal.getOrCreateInstance(el);
}

/* ===================== ORDERS LOAD (account) ===================== */
async function loadOrders() {
  const tbody = document.getElementById('ordersTbody');
  try {
    ORDERS = await apiGet('/api/orders');
    ORDERS_PAGE = 1;
    renderOrders();
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-danger">Ошибка загрузки заявок: ${e.message}</td></tr>`;
    showAlert(`Ошибка загрузки заявок: ${e.message}`, 'danger');
  }
}

function renderOrders() {
  const tbody = document.getElementById('ordersTbody');
  const pag = document.getElementById('ordersPagination');

  const totalPages = Math.max(1, Math.ceil(ORDERS.length / PAGE_SIZE));
  ORDERS_PAGE = Math.min(ORDERS_PAGE, totalPages);

  const slice = ORDERS.slice((ORDERS_PAGE - 1) * PAGE_SIZE, ORDERS_PAGE * PAGE_SIZE);

  if (slice.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-secondary">Заявок пока нет</td></tr>`;
  } else {
    tbody.innerHTML = slice.map((o, idx) => `
      <tr>
        <td>${(ORDERS_PAGE - 1) * PAGE_SIZE + idx + 1}</td>
        <td>${o.course_id ? `Курс #${o.course_id}` : (o.tutor_id ? `Репетитор #${o.tutor_id}` : '—')}</td>
        <td>${escapeHtml(o.date_start)} ${escapeHtml(o.time_start)}</td>
        <td>${Number(o.price)} ₽</td>
        <td class="text-end">
          <div class="btn-group">
            <button class="btn btn-sm btn-outline-secondary" data-act="details" data-id="${o.id}">Подробнее</button>
            <button class="btn btn-sm btn-outline-primary" data-act="edit" data-id="${o.id}">Изменить</button>
            <button class="btn btn-sm btn-outline-danger" data-act="del" data-id="${o.id}">Удалить</button>
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('button[data-act]').forEach(btn => {
      const id = Number(btn.dataset.id);
      const act = btn.dataset.act;
      btn.addEventListener('click', () => {
        const order = ORDERS.find(x => Number(x.id) === id);
        if (!order) return;

        if (act === 'details') openDetails(order);
        if (act === 'edit') openEdit(order);
        if (act === 'del') openDelete(order);
      });
    });
  }

  // pagination
  pag.innerHTML = '';
  for (let i = 1; i <= totalPages; i++) {
    pag.insertAdjacentHTML('beforeend', `
      <li class="page-item ${i === ORDERS_PAGE ? 'active' : ''}">
        <button class="page-link" type="button">${i}</button>
      </li>
    `);
  }
  pag.querySelectorAll('button.page-link').forEach((b, idx) => {
    b.addEventListener('click', () => {
      ORDERS_PAGE = idx + 1;
      renderOrders();
    });
  });
}

/* ===================== CREATE/EDIT MODAL (index + account) ===================== */
function bindOrderForm() {
  const form = document.getElementById('orderForm');
  const dateSel = document.getElementById('dateStart');
  const timeSel = document.getElementById('timeStart');
  const persons = document.getElementById('persons');

  const optIds = ['supplementary', 'personalized', 'excursions', 'assessment', 'interactive'];
  const opts = optIds.map(id => document.getElementById(id)).filter(Boolean);

  dateSel?.addEventListener('change', () => {
    rebuildTimeOptions();
    updatePrice();
  });
  timeSel?.addEventListener('change', updatePrice);
  persons?.addEventListener('input', updatePrice);
  opts.forEach(chk => chk.addEventListener('change', updatePrice));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    try {
      const payload = buildOrderPayload();
      const orderId = (document.getElementById('orderId').value || '').trim();

      if (orderId) {
        await apiSend(`/api/orders/${orderId}`, 'PUT', payload);
        showAlert('Заявка обновлена', 'success');
      } else {
        await apiSend('/api/orders', 'POST', payload);
        showAlert('Заявка создана', 'success');
      }

      ORDER_MODAL?.hide();

      // refresh account page list
      if (document.getElementById('ordersTbody')) {
        await loadOrders();
      }
    } catch (err) {
      showAlert(`Ошибка: ${err.message}`, 'danger');
    }
  });
}

function openOrderModal({ mode, course, tutor, order = null }) {
  // mode: create/edit
  document.getElementById('orderModalTitle').textContent = mode === 'edit'
    ? 'Редактирование заявки'
    : 'Оформление заявки';

  document.getElementById('orderSubmitBtn').textContent = mode === 'edit'
    ? 'Сохранить'
    : 'Отправить';

  document.getElementById('orderId').value = order?.id ? String(order.id) : '';

  // set selected
  window.SELECTED = window.SELECTED || {};
  window.SELECTED.course = course || null;
  window.SELECTED.tutor = tutor || null;

  // reset fields
  setCheckbox('supplementary', false);
  setCheckbox('personalized', false);
  setCheckbox('excursions', false);
  setCheckbox('assessment', false);
  setCheckbox('interactive', false);

  setValue('persons', order?.persons ?? 1);

  if (course) {
    setValue('selectedCourseName', course.name);
    setValue('selectedTeacherName', course.teacher);
    buildDateOptionsFromCourse(course, order?.date_start, order?.time_start);
    setDurationInfo(course);
  } else if (tutor) {
    // Tutor order: simplified — user chooses date/time but duration fixed = 1 hour
    setValue('selectedCourseName', '—');
    setValue('selectedTeacherName', tutor.name);
    buildDateOptionsGeneric(order?.date_start, order?.time_start);
    setValue('durationInfo', '1 час (репетитор)');
  } else {
    setValue('selectedCourseName', '—');
    setValue('selectedTeacherName', '—');
    buildDateOptionsGeneric(order?.date_start, order?.time_start);
    setValue('durationInfo', '—');
  }

  // if editing, restore booleans
  if (order) {
    setCheckbox('supplementary', !!order.supplementary);
    setCheckbox('personalized', !!order.personalized);
    setCheckbox('excursions', !!order.excursions);
    setCheckbox('assessment', !!order.assessment);
    setCheckbox('interactive', !!order.interactive);
  }

  updatePrice();

  ORDER_MODAL?.show();
}

function openEdit(order) {
  // on account page: load course/tutor info for better UI
  Promise.all([getCourse(order.course_id), getTutor(order.tutor_id)])
    .then(([course, tutor]) => {
      openOrderModal({ mode: 'edit', course, tutor, order });
    })
    .catch(e => showAlert(`Ошибка подготовки формы: ${e.message}`, 'danger'));
}

function buildDateOptionsFromCourse(course, selectedDate, selectedTime) {
  const dateSel = document.getElementById('dateStart');
  const timeSel = document.getElementById('timeStart');

  const dates = (course.start_dates || []).map(toDateInputValue);
  const uniqueDates = [...new Set(dates)];

  dateSel.innerHTML = uniqueDates.map(d => `<option value="${d}">${d}</option>`).join('');
  dateSel.value = selectedDate && uniqueDates.includes(selectedDate) ? selectedDate : (uniqueDates[0] || '');

  rebuildTimeOptions(course, selectedTime);
  timeSel.disabled = false;
}

function rebuildTimeOptions(courseOverride = null, selectedTime = null) {
  const course = courseOverride || window.SELECTED?.course;
  const timeSel = document.getElementById('timeStart');
  const dateSel = document.getElementById('dateStart');

  if (!timeSel || !dateSel) return;

  if (!course) {
    // generic
    const times = ['09:00', '12:00', '17:00', '18:00'];
    timeSel.innerHTML = times.map(t => `<option value="${t}">${t} → ${addHoursToTimeHHMM(t, 1)}</option>`).join('');
    timeSel.value = selectedTime && times.includes(selectedTime) ? selectedTime : times[0];
    timeSel.disabled = false;
    return;
  }

  const date = dateSel.value;
  const startTimes = (course.start_dates || [])
    .filter(dt => toDateInputValue(dt) === date)
    .map(toTimeValue);

  const uniqueTimes = [...new Set(startTimes)];
  const lessonHours = Number(course.week_length) || 1;

  timeSel.innerHTML = uniqueTimes.map(t => {
    const end = addHoursToTimeHHMM(t, lessonHours);
    return `<option value="${t}">${t} → ${end}</option>`;
  }).join('');

  timeSel.value = selectedTime && uniqueTimes.includes(selectedTime) ? selectedTime : (uniqueTimes[0] || '');
  timeSel.disabled = uniqueTimes.length === 0;
}

function buildDateOptionsGeneric(selectedDate, selectedTime) {
  const dateSel = document.getElementById('dateStart');
  const timeSel = document.getElementById('timeStart');

  // next 14 days
  const start = new Date();
  const dates = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${day}`);
  }

  dateSel.innerHTML = dates.map(d => `<option value="${d}">${d}</option>`).join('');
  dateSel.value = selectedDate && dates.includes(selectedDate) ? selectedDate : dates[0];

  const times = ['09:00', '12:00', '17:00', '18:00'];
  timeSel.innerHTML = times.map(t => `<option value="${t}">${t} → ${addHoursToTimeHHMM(t, 1)}</option>`).join('');
  timeSel.value = selectedTime && times.includes(selectedTime) ? selectedTime : times[0];
  timeSel.disabled = false;
}

function setDurationInfo(course) {
  const weeks = Number(course.total_length) || 0;
  const weekHours = Number(course.week_length) || 0;
  const durationInHours = weeks * weekHours;

  // rough end date (weeks ahead)
  const dateSel = document.getElementById('dateStart');
  const start = dateSel?.value || todayYYYYMMDD();
  const d = new Date(`${start}T00:00:00`);
  d.setDate(d.getDate() + weeks * 7);
  const end = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  setValue('durationInfo', `${weeks} нед. • ${weekHours} ч/нед • всего ${durationInHours} ч • окончание ~ ${end}`);
}

function updatePrice() {
  const course = window.SELECTED?.course;
  const tutor = window.SELECTED?.tutor;

  const dateStart = getValue('dateStart');
  const timeStart = getValue('timeStart');
  const persons = Number(getValue('persons') || 1);

  const supplementary = isChecked('supplementary');
  const personalized = isChecked('personalized');
  const excursions = isChecked('excursions');
  const assessment = isChecked('assessment');
  const interactive = isChecked('interactive');

  let fee = 0;
  let durationInHours = 1;
  let weekLength = 1;
  let totalLengthWeeks = 1;

  if (course) {
    fee = Number(course.course_fee_per_hour) || 0;
    weekLength = Number(course.week_length) || 1;
    totalLengthWeeks = Number(course.total_length) || 1;
    durationInHours = totalLengthWeeks * weekLength;
  } else if (tutor) {
    fee = Number(tutor.price_per_hour) || 0;
    durationInHours = 1;
    weekLength = 1;
    totalLengthWeeks = 1;
  }

  const { total, auto } = computeTotalPrice({
    courseFeePerHour: fee,
    durationInHours,
    dateStart,
    timeStart,
    persons,
    weekLength,
    totalLengthWeeks,
    supplementary,
    personalized,
    excursions,
    assessment,
    interactive
  });

  const priceEl = document.getElementById('totalPrice');
  if (priceEl) priceEl.textContent = `${total} ₽`;

  // auto badges
  const badges = [];
  if (auto.early_registration) badges.push(`<span class="badge text-bg-success me-1">-10% ранняя</span>`);
  if (auto.group_enrollment) badges.push(`<span class="badge text-bg-success me-1">-15% группа</span>`);
  if (auto.intensive_course) badges.push(`<span class="badge text-bg-warning me-1">+20% интенсив</span>`);

  const badgeEl = document.getElementById('autoBadges');
  if (badgeEl) badgeEl.innerHTML = badges.join('') || `<span class="text-secondary">Автоскидки/надбавки появятся при выполнении условий</span>`;
}

function buildOrderPayload() {
  const course = window.SELECTED?.course;
  const tutor = window.SELECTED?.tutor;

  const date_start = getValue('dateStart');
  const time_start = getValue('timeStart');
  const persons = Number(getValue('persons') || 1);

  const supplementary = isChecked('supplementary');
  const personalized = isChecked('personalized');
  const excursions = isChecked('excursions');
  const assessment = isChecked('assessment');
  const interactive = isChecked('interactive');

  let fee = 0;
  let durationInHours = 1;
  let weekLength = 1;
  let totalLengthWeeks = 1;

  if (course) {
    fee = Number(course.course_fee_per_hour) || 0;
    weekLength = Number(course.week_length) || 1;
    totalLengthWeeks = Number(course.total_length) || 1;
    durationInHours = totalLengthWeeks * weekLength;
  } else if (tutor) {
    fee = Number(tutor.price_per_hour) || 0;
    durationInHours = 1;
  }

  const { total, auto } = computeTotalPrice({
    courseFeePerHour: fee,
    durationInHours,
    dateStart: date_start,
    timeStart: time_start,
    persons,
    weekLength,
    totalLengthWeeks,
    supplementary,
    personalized,
    excursions,
    assessment,
    interactive
  });

  // IMPORTANT: на PUT отсутствие boolean может сбросить в false — поэтому отправляем ВСЕ boolean.
  const payload = {
    tutor_id: tutor ? Number(tutor.id) : 0,
    course_id: course ? Number(course.id) : 0,
    date_start,
    time_start,
    duration: durationInHours,
    persons,
    price: total,

    early_registration: !!auto.early_registration,
    group_enrollment: !!auto.group_enrollment,
    intensive_course: !!auto.intensive_course,

    supplementary: !!supplementary,
    personalized: !!personalized,
    excursions: !!excursions,
    assessment: !!assessment,
    interactive: !!interactive
  };

  // API требует, чтобы было заполнено только одно: tutor_id или course_id
  if (payload.course_id && payload.tutor_id) payload.tutor_id = 0;

  return payload;
}

/* ===================== DETAILS ===================== */
async function openDetails(order) {
  const box = document.getElementById('detailsBody');
  box.textContent = 'Загрузка...';

  try {
    const course = await getCourse(order.course_id);
    const tutor = await getTutor(order.tutor_id);

    const name = course?.name || tutor?.name || (order.course_id ? `Курс #${order.course_id}` : `Репетитор #${order.tutor_id}`);
    const desc = course?.description || `Языки: ${(tutor?.languages_offered || []).join(', ')}`;

    const flags = [
      order.early_registration ? 'ранняя регистрация (-10%)' : null,
      order.group_enrollment ? 'групповая запись (-15%)' : null,
      order.intensive_course ? 'интенсив (+20%)' : null,
      order.supplementary ? 'доп. материалы' : null,
      order.personalized ? 'индив. занятия' : null,
      order.excursions ? 'экскурсии' : null,
      order.assessment ? 'оценка уровня' : null,
      order.interactive ? 'интерактивная платформа' : null
    ].filter(Boolean);

    box.innerHTML = `
      <div class="mb-2"><span class="fw-semibold">Название:</span> ${escapeHtml(name)}</div>
      <div class="mb-2"><span class="fw-semibold">Описание:</span> ${escapeHtml(desc || '—')}</div>
      <div class="mb-2"><span class="fw-semibold">Дата/время:</span> ${escapeHtml(order.date_start)} ${escapeHtml(order.time_start)}</div>
      <div class="mb-2"><span class="fw-semibold">Студентов:</span> ${Number(order.persons)}</div>
      <div class="mb-2"><span class="fw-semibold">Стоимость:</span> ${Number(order.price)} ₽</div>
      <div class="mb-2"><span class="fw-semibold">Скидки/надбавки/опции:</span> ${flags.length ? flags.join(', ') : '—'}</div>
    `;

    DETAILS_MODAL?.show();
  } catch (e) {
    showAlert(`Ошибка: ${e.message}`, 'danger');
  }
}

/* ===================== DELETE ===================== */
function openDelete(order) {
  CURRENT_DELETE_ID = Number(order.id);
  DELETE_MODAL?.show();
}

function bindDeleteYes() {
  const yes = document.getElementById('deleteYesBtn');
  if (!yes) return;

  yes.addEventListener('click', async () => {
    if (!CURRENT_DELETE_ID) return;

    try {
      await apiSend(`/api/orders/${CURRENT_DELETE_ID}`, 'DELETE', {});
      showAlert('Заявка удалена', 'success');
      DELETE_MODAL?.hide();
      CURRENT_DELETE_ID = null;
      await loadOrders();
    } catch (e) {
      showAlert(`Ошибка удаления: ${e.message}`, 'danger');
    }
  });
}

/* ===================== FETCH DETAILS HELPERS ===================== */
async function getCourse(courseId) {
  const id = Number(courseId);
  if (!id) return null;
  if (courseCache.has(id)) return courseCache.get(id);

  // API в ТЗ иногда пишут /api/course/{id}, но часто реально /api/courses/{id}
  const tryPaths = [`/api/courses/${id}`, `/api/course/${id}`];
  for (const p of tryPaths) {
    try {
      const data = await apiGet(p);
      courseCache.set(id, data);
      return data;
    } catch (_) { /* try next */ }
  }
  return null;
}

async function getTutor(tutorId) {
  const id = Number(tutorId);
  if (!id) return null;
  if (tutorCache.has(id)) return tutorCache.get(id);

  const tryPaths = [`/api/tutors/${id}`];
  for (const p of tryPaths) {
    try {
      const data = await apiGet(p);
      tutorCache.set(id, data);
      return data;
    } catch (_) { /* ignore */ }
  }
  return null;
}

/* ===================== UTIL DOM ===================== */
function setValue(id, v) {
  const el = document.getElementById(id);
  if (el) el.value = v ?? '';
}

function getValue(id) {
  const el = document.getElementById(id);
  return el ? el.value : '';
}

function setCheckbox(id, checked) {
  const el = document.getElementById(id);
  if (el) el.checked = !!checked;
}

function isChecked(id) {
  const el = document.getElementById(id);
  return !!el?.checked;
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, s => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
  }[s]));
}
