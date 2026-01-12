/* global apiGet, showAlert */

let TUTORS = [];

document.addEventListener('DOMContentLoaded', initTutors);

async function initTutors() {
  const tbody = document.getElementById('tutorsTbody');
  if (!tbody) return;

  try {
    TUTORS = await apiGet('/api/tutors');

    bindTutorFilters();
    renderTutors();
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-danger">Ошибка загрузки репетиторов: ${e.message}</td></tr>`;
    showAlert(`Ошибка загрузки репетиторов: ${e.message}`, 'danger');
  }
}

function bindTutorFilters() {
  const lvl = document.getElementById('tutorLevel');
  const exp = document.getElementById('tutorExp');
  const courseSel = document.getElementById('tutorCourseLink');
  const reset = document.getElementById('tutorResetBtn');

  const apply = () => renderTutors();

  lvl.addEventListener('change', apply);
  exp.addEventListener('input', apply);
  courseSel.addEventListener('change', apply);

  reset.addEventListener('click', () => {
    lvl.value = '';
    exp.value = '';
    courseSel.value = '';
    renderTutors();
  });
}

function renderTutors() {
  const tbody = document.getElementById('tutorsTbody');
  const lvl = document.getElementById('tutorLevel').value;
  const minExp = Number(document.getElementById('tutorExp').value || 0);
  const courseId = document.getElementById('tutorCourseLink').value;

  let list = [...TUTORS];

  if (lvl) list = list.filter(t => t.language_level === lvl);
  if (!Number.isNaN(minExp) && minExp > 0) list = list.filter(t => Number(t.work_experience) >= minExp);

  // "динамически в зависимости от выбранного курса":
  // трактуем так: показываем репетиторов, у которых languages_offered пересекаются с названием курса
  // (упрощение без строгой связи в API).
  if (courseId && window.SELECTED?.course == null) {
    // если пользователь выбрал курс в фильтре, попробуем найти курс по селекту текста
    const courseName = document.querySelector(`#tutorCourseLink option[value="${courseId}"]`)?.textContent || '';
    const tokens = courseName.toLowerCase().split(/\s+/).filter(Boolean);

    list = list.filter(t => {
      const offered = (t.languages_offered || []).join(' ').toLowerCase();
      return tokens.some(tok => offered.includes(tok));
    });
  }

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-secondary">Нет подходящих репетиторов</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(t => `
    <tr>
      <td>
        <div class="fw-semibold">${escapeHtml(t.name)}</div>
        <div class="small text-secondary d-md-none">${escapeHtml(t.language_level)} • ${Number(t.work_experience)} лет</div>
      </td>
      <td class="d-none d-md-table-cell">${escapeHtml(t.language_level)}</td>
      <td class="d-none d-lg-table-cell">${escapeHtml((t.languages_offered || []).join(', '))}</td>
      <td>${Number(t.work_experience)} лет</td>
      <td>${Number(t.price_per_hour)} ₽</td>
      <td class="text-end">
        <button class="btn btn-sm btn-outline-primary" data-tutor-id="${t.id}">Выбрать</button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('button[data-tutor-id]').forEach(btn => {
    btn.addEventListener('click', () => openTutorOrder(Number(btn.dataset.tutorId)));
  });
}

function openTutorOrder(tutorId) {
  const tutor = TUTORS.find(t => Number(t.id) === Number(tutorId));
  if (!tutor) return;

  // для репетитора открываем заявку без курса (упрощенно)
  if (window.openOrderModal) {
    window.openOrderModal({ mode: 'create', course: null, tutor });
  }
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, s => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
  }[s]));
}

