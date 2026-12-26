/* Đếm ngược: tròn tháng, tròn năm, mỗi 100 ngày, sinh nhật và các mốc timeline.
   Mọi phép tính dùng "số thứ tự ngày" theo lịch Việt Nam. */

const DAY_MS = 86400000;
const UPCOMING_LIMIT = 6;

const dayNumber = (year, month, day) => Date.UTC(year, month - 1, day) / DAY_MS;

function dayParts(number) {
  const date = new Date(number * DAY_MS);
  return [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
}

function vietnamDay(date) {
  const text = new Intl.DateTimeFormat("en-CA", {
    timeZone: LOVE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  return dayNumber(...text.split("-").map(Number));
}

// Lần lặp lại hằng năm gần nhất, tính cả hôm nay.
function nextYearly(origin, today) {
  const [year, month, day] = dayParts(origin);
  let count = Math.max(dayParts(today)[0] - year, 0);
  if (dayNumber(year + count, month, day) < today) count += 1;
  return { count, day: dayNumber(year + count, month, day) };
}

function getMilestones(today, startDay, birthdays, events) {
  const items = [];
  const [startYear, startMonth, startDate] = dayParts(startDay);

  let months = 1;
  while (dayNumber(startYear, startMonth + months, startDate) < today) {
    months += 1;
  }
  if (months % 12) {
    items.push({
      label: t("Tròn {n} tháng bên nhau", { n: months }),
      day: dayNumber(startYear, startMonth + months, startDate),
    });
  }

  const hundreds = Math.max(Math.ceil((today - startDay) / 100), 1) * 100;
  items.push({ label: t("Tròn {n} ngày bên nhau", { n: hundreds }), day: startDay + hundreds });

  const years = Math.max(nextYearly(startDay, today).count, 1);
  items.push({
    label: t("Kỷ niệm {n} năm yêu nhau", { n: years }),
    day: dayNumber(startYear + years, startMonth, startDate),
  });

  birthdays.forEach(({ name, day }) => {
    const next = nextYearly(day, today);
    items.push({ label: t("Sinh nhật {name}, {n} tuổi", { name, n: next.count }), day: next.day });
  });

  const monthDay = (day) => dayParts(day).slice(1).join("/");
  const coveredDates = new Set(
    [startDay, ...birthdays.map((birthday) => birthday.day)].map(monthDay),
  );

  events.forEach(({ label, day }) => {
    // Mốc trùng ngày yêu nhau hoặc ngày sinh đã có dòng riêng ở trên.
    if (coveredDates.has(monthDay(day))) return;
    const next = nextYearly(day, today);
    items.push({
      label: next.count ? t("{n} năm: {label}", { n: next.count, label }) : label,
      day: next.day,
    });
  });

  return items.sort((a, b) => a.day - b.day);
}

function renderMilestones() {
  const today = vietnamDay(new Date());

  const birthdays = [
    { name: "Nhật", text: coupleBirthDates.male },
    { name: "Bình", text: coupleBirthDates.female },
  ].map(({ name, text }) => {
    const [day, month, year] = text.split("/").map(Number);
    return { name, day: dayNumber(year, month, day) };
  });

  const events = timelineCache
    .filter((event) => event.eventDate && event.description)
    .map((event) => ({
      label: event.description.split("\n")[0].slice(0, 80),
      day: dayNumber(...event.eventDate.split("-").map(Number)),
    }));

  const [next, ...rest] = getMilestones(
    today,
    vietnamDay(loveStartDate),
    birthdays,
    events,
  ).slice(0, UPCOMING_LIMIT);

  const remaining = (item) =>
    item.day === today
      ? t("Hôm nay")
      : t("{n} ngày nữa", { n: item.day - today });
  const dateText = (item) =>
    i18n.date(new Date(item.day * DAY_MS), { timeZone: "UTC" });

  $("upcomingList").innerHTML = `
    <div class="upcoming-next" data-fx="petals" data-count="18">
      <b>${remaining(next)}</b>
      <strong>${escapeHtml(next.label)}</strong>
      <span>${dateText(next)}</span>
    </div>
    <ul>
      ${rest
        .map(
          (item) => `
            <li>
              <strong>${escapeHtml(item.label)}</strong>
              <b>${remaining(item)}</b>
              <span>${dateText(item)}</span>
            </li>
          `,
        )
        .join("")}
    </ul>
  `;
  window.LoveFX?.init($("upcomingList"));
}

// Trang mở qua nửa đêm thì tính lại.
let renderedDay = null;
function refreshMilestonesDaily() {
  const today = vietnamDay(new Date());
  if (today === renderedDay) return;
  renderedDay = today;
  renderMilestones();
}
setInterval(refreshMilestonesDaily, 60000);
