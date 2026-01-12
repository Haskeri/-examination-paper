/* global apiGet, showAlert, toDateInputValue, toTimeValue, addHoursToTimeHHMM */

let COURSES = [];
let COURSES_FILTERED = [];
let COURSES_PAGE = 1;
const PAGE_SIZE = 5;

// order state shared
window.SELECTED = {
  course: null,
  tutor: null
};

document.addEventListener('DOMContentLoaded', initCourses);

async function initCourses() {
  const tbody = document.getElementById('coursesTbody');
  if (!tbody) return; // if not on index

  try {
    COURSES = await apiGet('/api/courses');
    COURSES_FILTERED = [...COURSES];
    COURSES_PAGE = 1;

    fillCourseSelectForTutors(COURSES);
    bindCourseSearch();

    renderCourses();
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-danger">Ошибка загрузки курсов: ${e.message}</td></tr>`;
    showAlert(`Ошибка загрузки курсов: ${e.message}`, 'danger');
  }
}

function bindCourseSearch() {
  const q = document.getElementById('courseQuery');
  const lvl = document.getElementById('courseLevel');
  const reset = document.getElementById('courseResetBtn');

  const apply = () => {
    const query = (q.value || '').trim().toLowerCase();
    const level = lvl.value || '';

    COURSES_FILTERED = COURSES.filter(c => {
      const nameOk = !query || String(c.name).toLowerCase().includes(query) || String(c.level).toLowerCase().includes(query);
      const levelOk = !level || c.level === level;
      return nameOk && levelOk;
    });

    COURSES_PAGE = 1;
    renderCourses();
  };

  q.addEventListener('input', apply);
  lvl.addEventListener('change', apply);

  reset.addEventListener('click', () => {
    q.value = '';
    lvl.value = '';
    COURSES_FILTERED = [...COURSES];
    COURSES_PAGE = 1;
    renderCourses();
  });
}

function renderCourses() {
  const tbody = document.getElementById('coursesTbody');
  const pag = document.getElementById('coursesPagination');

  const totalPages = Math.max(1, Math.ceil(COURSES_FILTERED.length / PAGE_SIZE));
  COURSES_PAGE = Math.min(COURSES_PAGE, totalPages);

  const slice = COURSES_FILTERED.slice((COURSES_PAGE - 1) * PAGE_SIZE, COURSES_PAGE * PAGE_SIZE);

  if (slice.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-secondary">Ничего не найдено</td></tr>`;
  } else {
    tbody.innerHTML = slice.map(c => {
      const weeks = Number(c.total_length);
      const weekHours = Number(c.week_length);
      return `
        <tr>
          <td>
            <div class="fw-semibold">${escapeHtml(c.name)}</div>
            <div class="small text-secondary d-md-none">${escapeHtml(c.level)} • ${escapeHtml(c.teacher)}</div>
          </td>
          <td class="d-none d-md-table-cell">${escapeHtml(c.level)}</td>
          <td class="d-none d-lg-table-cell">${escapeHtml(c.teacher)}</td>
          <td class="d-none d-lg-table-cell">${weeks} нед. • ${weekHours} ч/нед</td>
          <td class="text-end">
            <button class="btn btn-sm btn-primary" data-course-id="${c.id}">Подать заявку</button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('button[data-course-id]').forEach(btn => {
      btn.addEventListener('click', () => openCourseOrder(Number(btn.dataset.courseId)));
    });
  }

  // pagination
  pag.innerHTML = '';
  for (let i = 1; i <= totalPages; i++) {
    pag.insertAdjacentHTML('beforeend', `
      <li class="page-item ${i === COURSES_PAGE ? 'active' : ''}">
        <button class="page-link" type="button">${i}</button>
      </li>
    `);
  }
  pag.querySelectorAll('button.page-link').forEach((b, idx) => {
    b.addEventListener('click', () => {
      COURSES_PAGE = idx + 1;
      renderCourses();
    });
  });
}

function fillCourseSelectForTutors(courses) {
  const sel = document.getElementById('tutorCourseLink');
  if (!sel) return;

  const current = sel.value;
  sel.innerHTML = `<option value="">Любой курс</option>` + courses.map(c =>
    `<option value="${c.id}">${escapeHtml(c.name)}</option>`
  ).join('');
  sel.value = current || '';
}

async function openCourseOrder(courseId) {
  const course = COURSES.find(c => Number(c.id) === Number(courseId));
  if (!course) return;

  window.SELECTED.course = course;
  window.SELECTED.tutor = null;

  // open modal via orders.js helper
  if (window.openOrderModal) {
    window.openOrderModal({ mode: 'create', course, tutor: null });
  }
}

/* tiny helper */
function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, s => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
  }[s]));
}
