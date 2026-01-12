function computeAutoFlags({ dateStart, persons, weekLength }) {
  const now = todayYYYYMMDD();
  const daysAhead = diffDays(dateStart, now);

  const early_registration = daysAhead >= 30;
  const group_enrollment = Number(persons) >= 5;
  const intensive_course = Number(weekLength) >= 5;

  return { early_registration, group_enrollment, intensive_course };
}

function computeTotalPrice({
  courseFeePerHour,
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
}) {
  const isWeekendOrHoliday = isWeekend(dateStart) ? 1.5 : 1;

  const hour = Number(String(timeStart).slice(0, 2));
  const minute = Number(String(timeStart).slice(3, 5));
  const startMinutes = hour * 60 + minute;

  const morningSurcharge = (startMinutes >= 9 * 60 && startMinutes < 12 * 60) ? 400 : 0;
  const eveningSurcharge = (startMinutes >= 18 * 60 && startMinutes < 20 * 60) ? 1000 : 0;

  let base = ((courseFeePerHour * durationInHours * isWeekendOrHoliday) + morningSurcharge + eveningSurcharge) * persons;

  // авто-флаги
  const auto = computeAutoFlags({ dateStart, persons, weekLength });

  // скидки
  if (auto.early_registration) base *= 0.9;
  if (auto.group_enrollment) base *= 0.85;

  // надбавка за интенсив
  if (auto.intensive_course) base *= 1.2;

  // пользовательские опции
  if (supplementary) base += 2000 * persons;
  if (personalized) base += 1500 * Number(totalLengthWeeks || 0);
  if (excursions) base *= 1.25;
  if (assessment) base += 300;
  if (interactive) base *= 1.5;

  return {
    total: Math.max(0, Math.round(base)),
    auto
  };
}
