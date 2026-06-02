const STORAGE_KEY = "daily-activity-log-v2";
const LEGACY_STORAGE_KEY = "daily-activity-log-v1";
const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

const activityTypes = {
  fitness: { label: "健身", icon: "训", hint: "记录训练部位、时长和强度" },
  badminton: { label: "羽毛球", icon: "羽", hint: "记录打了多久、单打双打和强度" },
  english: { label: "英语学习", icon: "英", hint: "记录练习内容和学习时长" },
  custom: { label: "普通活动", icon: "记", hint: "记录完成情况、时长或次数" },
};

const defaultActivities = [
  { id: "fitness", name: "健身", color: "#2f7d6d", type: "fitness" },
  { id: "badminton", name: "打羽毛球", color: "#d88437", type: "badminton" },
  { id: "english", name: "练习英语", color: "#506f9c", type: "english" },
];

const state = loadState();
let selectedDate = toDateKey(new Date());
let visibleMonth = startOfMonth(new Date());
let currentPage = "today";
let activeActivityId = state.activities[0]?.id || "";
let returnPage = "today";

const elements = {
  headerKicker: document.querySelector("#headerKicker"),
  headerTitle: document.querySelector("#headerTitle"),
  todayWeek: document.querySelector("#todayWeek"),
  todayDate: document.querySelector("#todayDate"),
  todayDoneCount: document.querySelector("#todayDoneCount"),
  todayActionHint: document.querySelector("#todayActionHint"),
  todayActivityCards: document.querySelector("#todayActivityCards"),
  recordHero: document.querySelector("#recordHero"),
  recordForm: document.querySelector("#recordForm"),
  recordFields: document.querySelector("#recordFields"),
  recordNote: document.querySelector("#recordNote"),
  clearRecordButton: document.querySelector("#clearRecordButton"),
  backToTodayButton: document.querySelector("#backToTodayButton"),
  monthTitle: document.querySelector("#monthTitle"),
  calendarGrid: document.querySelector("#calendarGrid"),
  selectedDateTitle: document.querySelector("#selectedDateTitle"),
  selectedDateCount: document.querySelector("#selectedDateCount"),
  selectedDayRecords: document.querySelector("#selectedDayRecords"),
  addSelectedDayRecordButton: document.querySelector("#addSelectedDayRecordButton"),
  editSelectedDayButton: document.querySelector("#editSelectedDayButton"),
  activityForm: document.querySelector("#activityForm"),
  activityName: document.querySelector("#activityName"),
  activityType: document.querySelector("#activityType"),
  activityColor: document.querySelector("#activityColor"),
  activityList: document.querySelector("#activityList"),
  prevMonthButton: document.querySelector("#prevMonthButton"),
  nextMonthButton: document.querySelector("#nextMonthButton"),
  jumpTodayButton: document.querySelector("#jumpTodayButton"),
  seedDemoButton: document.querySelector("#seedDemoButton"),
  emptyTemplate: document.querySelector("#emptyTemplate"),
  navButtons: document.querySelectorAll(".nav-button"),
  pages: document.querySelectorAll(".app-page"),
};

bindEvents();
render();

function bindEvents() {
  elements.navButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.page === "today") returnPage = "today";
      showPage(button.dataset.page);
    });
  });

  elements.jumpTodayButton.addEventListener("click", () => {
    const today = new Date();
    selectedDate = toDateKey(today);
    visibleMonth = startOfMonth(today);
    returnPage = "today";
    showPage("today");
  });

  elements.backToTodayButton.addEventListener("click", () => showPage(returnPage));

  elements.addSelectedDayRecordButton.addEventListener("click", () => {
    returnPage = "calendar";
    showPage("today");
  });

  elements.editSelectedDayButton.addEventListener("click", () => {
    returnPage = "calendar";
    showPage("today");
  });

  elements.prevMonthButton.addEventListener("click", () => {
    visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1);
    renderCalendar();
  });

  elements.nextMonthButton.addEventListener("click", () => {
    visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1);
    renderCalendar();
  });

  elements.activityForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = elements.activityName.value.trim();
    if (!name) return;

    state.activities.push({
      id: crypto.randomUUID ? crypto.randomUUID() : `activity-${Date.now()}`,
      name,
      color: elements.activityColor.value,
      type: elements.activityType.value,
    });

    elements.activityForm.reset();
    elements.activityColor.value = randomActivityColor();
    saveAndRender();
  });

  elements.seedDemoButton.addEventListener("click", () => {
    const existingNames = new Set(state.activities.map((activity) => activity.name));
    defaultActivities.forEach((activity) => {
      if (!existingNames.has(activity.name)) {
        state.activities.push({ ...activity, id: `${activity.id}-${Date.now()}` });
      }
    });
    saveAndRender();
  });

  elements.recordFields.addEventListener("click", (event) => {
    const chip = event.target.closest(".choice-chip");
    if (!chip) return;

    const group = chip.dataset.group;
    if (group && chip.dataset.single === "true") {
      elements.recordFields
        .querySelectorAll(`.choice-chip[data-group="${group}"]`)
        .forEach((item) => item.classList.remove("is-selected"));
    }
    chip.classList.toggle("is-selected");
  });

  elements.recordForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const activity = getActivity(activeActivityId);
    if (!activity) return;

    const day = ensureDay(selectedDate);
    day.records[activity.id] = {
      done: true,
      type: activity.type,
      details: collectRecordDetails(activity.type),
      note: elements.recordNote.value.trim(),
      updatedAt: new Date().toISOString(),
    };
    saveAndRender();
    showPage(returnPage);
  });

  elements.clearRecordButton.addEventListener("click", () => {
    const day = state.days[selectedDate];
    if (day?.records?.[activeActivityId]) {
      delete day.records[activeActivityId];
      cleanupEmptyDay(selectedDate);
      saveAndRender();
    }
    showPage(returnPage);
  });
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
  if (!raw) return { activities: defaultActivities, days: {} };

  try {
    const parsed = JSON.parse(raw);
    const activities = normalizeActivities(parsed.activities);
    return {
      activities,
      days: normalizeDays(parsed.days, activities),
    };
  } catch {
    return { activities: defaultActivities, days: {} };
  }
}

function normalizeActivities(activities) {
  if (!Array.isArray(activities) || activities.length === 0) return defaultActivities;

  return activities.map((activity) => ({
    id: activity.id || `activity-${Date.now()}`,
    name: activity.name || "未命名活动",
    color: activity.color || randomActivityColor(),
    type: activity.type || inferActivityType(activity.name || ""),
  }));
}

function normalizeDays(days, activities) {
  if (!days || typeof days !== "object") return {};
  const activityMap = new Map(activities.map((activity) => [activity.id, activity]));
  const normalized = {};

  Object.entries(days).forEach(([dateKey, day]) => {
    const records = {};
    if (day.records && typeof day.records === "object") {
      Object.entries(day.records).forEach(([activityId, record]) => {
        if (!activityMap.has(activityId)) return;
        records[activityId] = {
          done: true,
          type: record.type || activityMap.get(activityId).type,
          details: record.details || {},
          note: record.note || "",
          updatedAt: record.updatedAt || "",
        };
      });
    }

    if (Array.isArray(day.activities)) {
      day.activities.forEach((activityId) => {
        const activity = activityMap.get(activityId);
        if (!activity) return;
        records[activityId] = {
          done: true,
          type: activity.type,
          details: {},
          note: day.note || "",
          updatedAt: "",
        };
      });
    }

    if (Object.keys(records).length > 0) {
      normalized[dateKey] = { records };
    }
  });

  return normalized;
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function saveAndRender() {
  saveState();
  render();
}

function showPage(page) {
  currentPage = page;
  elements.pages.forEach((item) => item.classList.toggle("is-active", item.id === `${page}Page`));
  elements.navButtons.forEach((button) => {
    const activePage = currentPage === "record" ? "today" : currentPage;
    button.classList.toggle("is-active", button.dataset.page === activePage);
  });
  renderHeader();
  render();
}

function render() {
  renderHeader();
  renderToday();
  renderRecord();
  renderCalendar();
  renderActivities();
}

function renderHeader() {
  const isToday = selectedDate === toDateKey(new Date());
  const selectedLabel = isToday ? "今天" : "补记";
  const titles = {
    today: [selectedLabel, isToday ? "每日记录" : "修改记录"],
    record: [formatDate(parseDateKey(selectedDate)), getActivity(activeActivityId)?.name || "活动记录"],
    calendar: ["回看", "活动日历"],
    activities: ["设置", "活动管理"],
  };
  const [kicker, title] = titles[currentPage] || titles.today;
  elements.headerKicker.textContent = kicker;
  elements.headerTitle.textContent = title;
}

function renderToday() {
  const today = parseDateKey(selectedDate);
  const records = getRecordsForDay(selectedDate);

  elements.todayWeek.textContent = WEEKDAYS[today.getDay()];
  elements.todayDate.textContent = formatDate(today);
  elements.todayDoneCount.textContent = String(records.length);
  elements.todayActionHint.textContent = selectedDate === toDateKey(new Date()) ? "点进去记录细节" : "正在修改这一天";
  elements.todayActivityCards.innerHTML = "";

  if (state.activities.length === 0) {
    elements.todayActivityCards.append(elements.emptyTemplate.content.cloneNode(true));
    return;
  }

  state.activities.forEach((activity) => {
    const record = getRecord(selectedDate, activity.id);
    const card = document.createElement("button");
    card.className = `activity-card${record ? " is-done" : ""}`;
    card.type = "button";
    card.style.setProperty("--activity-color", activity.color);
    card.innerHTML = `
      <span class="activity-icon">${escapeHtml(activityTypes[activity.type]?.icon || "记")}</span>
      <span class="activity-main">
        <strong>${escapeHtml(activity.name)}</strong>
        <span>${record ? escapeHtml(summaryForRecord(activity, record)) : escapeHtml(activityTypes[activity.type]?.hint || "记录完成情况")}</span>
      </span>
      <span class="done-mark" aria-hidden="true">
        ${record ? `<svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 7"/></svg>` : `<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>`}
      </span>
    `;
    card.addEventListener("click", () => {
      activeActivityId = activity.id;
      if (returnPage !== "calendar") returnPage = "today";
      showPage("record");
    });
    elements.todayActivityCards.append(card);
  });
}

function renderRecord() {
  const activity = getActivity(activeActivityId);
  if (!activity) return;

  const record = getRecord(selectedDate, activity.id);
  elements.recordHero.style.setProperty("--activity-color", activity.color);
  elements.recordHero.innerHTML = `
    <h2>${escapeHtml(activity.name)}</h2>
    <p>${escapeHtml(formatDate(parseDateKey(selectedDate)))} · ${escapeHtml(activityTypes[activity.type]?.hint || "记录完成情况")}</p>
  `;
  elements.recordFields.style.setProperty("--activity-color", activity.color);
  elements.recordFields.innerHTML = getRecordFieldsHtml(activity.type, record?.details || {});
  elements.recordNote.value = record?.note || "";
}

function renderCalendar() {
  elements.monthTitle.textContent = `${visibleMonth.getFullYear()}年${visibleMonth.getMonth() + 1}月`;
  elements.calendarGrid.innerHTML = "";

  const todayKey = toDateKey(new Date());
  getCalendarDates(visibleMonth).forEach((date) => {
    const dateKey = toDateKey(date);
    const records = getRecordsForDay(dateKey);
    const button = document.createElement("button");
    button.className = "day-cell";
    button.type = "button";
    button.dataset.date = dateKey;
    button.setAttribute("aria-label", `${formatDate(date)}，${records.length}项记录`);
    if (date.getMonth() !== visibleMonth.getMonth()) button.classList.add("is-muted");
    if (dateKey === selectedDate) button.classList.add("is-selected");
    if (dateKey === todayKey) button.classList.add("is-today");

    const dots = records
      .map(({ activity }) => `<span class="day-dot" style="--dot-color:${activity.color}"></span>`)
      .join("");
    button.innerHTML = `<span class="day-number">${date.getDate()}</span><span class="day-dots">${dots}</span>`;
    button.addEventListener("click", () => {
      selectedDate = dateKey;
      if (date.getMonth() !== visibleMonth.getMonth()) visibleMonth = startOfMonth(date);
      render();
    });
    elements.calendarGrid.append(button);
  });

  renderSelectedDayRecords();
}

function renderSelectedDayRecords() {
  const records = getRecordsForDay(selectedDate);
  elements.selectedDateTitle.textContent = formatDate(parseDateKey(selectedDate));
  elements.selectedDateCount.textContent = `${records.length}项`;
  elements.selectedDayRecords.innerHTML = "";

  if (records.length === 0) {
    elements.selectedDayRecords.append(elements.emptyTemplate.content.cloneNode(true));
    return;
  }

  records.forEach(({ activity, record }) => {
    const item = document.createElement("button");
    item.className = "record-item";
    item.type = "button";
    item.style.setProperty("--activity-color", activity.color);
    item.innerHTML = `
      <span class="record-item-main">
        <strong>${escapeHtml(activity.name)}</strong>
        <span class="meta-text">${escapeHtml(summaryForRecord(activity, record))}</span>
        ${record.note ? `<span class="meta-text">${escapeHtml(record.note)}</span>` : ""}
      </span>
      <span class="edit-pill">修改</span>
    `;
    item.addEventListener("click", () => {
      activeActivityId = activity.id;
      returnPage = "calendar";
      showPage("record");
    });
    elements.selectedDayRecords.append(item);
  });
}

function renderActivities() {
  elements.activityList.innerHTML = "";
  if (state.activities.length === 0) {
    elements.activityList.append(elements.emptyTemplate.content.cloneNode(true));
    return;
  }

  state.activities.forEach((activity) => {
    const item = document.createElement("div");
    item.className = "manage-item";
    item.style.setProperty("--activity-color", activity.color);
    item.innerHTML = `
      <span class="activity-dot"></span>
      <span class="activity-main">
        <strong>${escapeHtml(activity.name)}</strong>
        <span>${escapeHtml(activityTypes[activity.type]?.label || "普通活动")}</span>
      </span>
      <button class="delete-button" type="button" aria-label="删除${escapeHtml(activity.name)}">
        <svg viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M6 6l1 16h10l1-16"/></svg>
      </button>
    `;
    item.querySelector("button").addEventListener("click", () => removeActivity(activity.id));
    elements.activityList.append(item);
  });
}

function getRecordFieldsHtml(type, details) {
  if (type === "fitness") {
    return `
      ${chipBlock("训练部位", "muscles", ["胸", "肩", "背", "腿", "手臂", "核心"], details.muscles || [])}
      ${numberField("训练时长", "duration", details.duration || 45, "分钟", 5)}
      ${singleChoiceBlock("训练强度", "intensity", ["轻松", "中等", "高强度"], details.intensity || "中等")}
    `;
  }

  if (type === "badminton") {
    return `
      ${numberField("打球时长", "hours", details.hours || 1.5, "小时", 0.5)}
      ${singleChoiceBlock("类型", "playType", ["单打", "双打", "训练", "混合"], details.playType || "双打")}
      ${singleChoiceBlock("体感强度", "intensity", ["轻松", "中等", "很累"], details.intensity || "中等")}
    `;
  }

  if (type === "english") {
    return `
      ${chipBlock("练习内容", "skills", ["听力", "口语", "阅读", "写作", "单词"], details.skills || [])}
      ${numberField("学习时长", "duration", details.duration || 30, "分钟", 5)}
      ${singleChoiceBlock("状态", "focus", ["一般", "专注", "很顺"], details.focus || "专注")}
    `;
  }

  return `
    ${numberField("投入时长", "duration", details.duration || 30, "分钟", 5)}
    ${singleChoiceBlock("完成状态", "status", ["完成", "部分完成", "计划外加练"], details.status || "完成")}
  `;
}

function chipBlock(title, group, options, selected) {
  const selectedSet = new Set(selected);
  const chips = options
    .map((option) => `<button class="choice-chip${selectedSet.has(option) ? " is-selected" : ""}" type="button" data-group="${group}" data-value="${option}">${option}</button>`)
    .join("");
  return `<div class="field-block"><h3>${title}</h3><div class="chip-grid">${chips}</div></div>`;
}

function singleChoiceBlock(title, group, options, selected) {
  const chips = options
    .map((option) => `<button class="choice-chip${selected === option ? " is-selected" : ""}" type="button" data-group="${group}" data-single="true" data-value="${option}">${option}</button>`)
    .join("");
  return `<div class="field-block"><h3>${title}</h3><div class="segmented">${chips}</div></div>`;
}

function numberField(title, name, value, unit, step) {
  return `
    <div class="field-block">
      <label class="field">
        <span>${title}</span>
        <input data-record-input="${name}" type="number" min="0" step="${step}" value="${value}" />
      </label>
      <span class="meta-text">${unit}</span>
    </div>
  `;
}

function collectRecordDetails(type) {
  const details = {};
  elements.recordFields.querySelectorAll("[data-record-input]").forEach((input) => {
    const value = Number(input.value);
    details[input.dataset.recordInput] = Number.isFinite(value) ? value : 0;
  });

  elements.recordFields.querySelectorAll(".choice-chip.is-selected").forEach((chip) => {
    const group = chip.dataset.group;
    if (chip.dataset.single === "true") {
      details[group] = chip.dataset.value;
      return;
    }
    if (!details[group]) details[group] = [];
    details[group].push(chip.dataset.value);
  });

  if (type === "fitness" && !details.muscles) details.muscles = [];
  if (type === "english" && !details.skills) details.skills = [];
  return details;
}

function summaryForRecord(activity, record) {
  const details = record.details || {};
  if (activity.type === "fitness") {
    const muscles = details.muscles?.length ? details.muscles.join("/") : "未选部位";
    return `${muscles} · ${details.duration || 0}分钟 · ${details.intensity || "中等"}`;
  }
  if (activity.type === "badminton") {
    return `${details.hours || 0}小时 · ${details.playType || "打球"} · ${details.intensity || "中等"}`;
  }
  if (activity.type === "english") {
    const skills = details.skills?.length ? details.skills.join("/") : "英语";
    return `${skills} · ${details.duration || 0}分钟 · ${details.focus || "专注"}`;
  }
  return `${details.duration || 0}分钟 · ${details.status || "完成"}`;
}

function removeActivity(activityId) {
  state.activities = state.activities.filter((activity) => activity.id !== activityId);
  Object.keys(state.days).forEach((dateKey) => {
    delete state.days[dateKey].records[activityId];
    cleanupEmptyDay(dateKey);
  });
  if (activeActivityId === activityId) activeActivityId = state.activities[0]?.id || "";
  saveAndRender();
}

function getActivity(activityId) {
  return state.activities.find((activity) => activity.id === activityId);
}

function getRecord(dateKey, activityId) {
  return state.days[dateKey]?.records?.[activityId] || null;
}

function getRecordsForDay(dateKey) {
  const records = state.days[dateKey]?.records || {};
  return Object.entries(records)
    .map(([activityId, record]) => ({ activity: getActivity(activityId), record }))
    .filter((item) => item.activity);
}

function ensureDay(dateKey) {
  if (!state.days[dateKey]) state.days[dateKey] = { records: {} };
  if (!state.days[dateKey].records) state.days[dateKey].records = {};
  return state.days[dateKey];
}

function cleanupEmptyDay(dateKey) {
  if (state.days[dateKey] && Object.keys(state.days[dateKey].records || {}).length === 0) {
    delete state.days[dateKey];
  }
}

function getCalendarDates(monthDate) {
  const firstDay = startOfMonth(monthDate);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const firstCalendarDay = new Date(firstDay);
  firstCalendarDay.setDate(firstDay.getDate() - mondayOffset);

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(firstCalendarDay);
    date.setDate(firstCalendarDay.getDate() + index);
    return date;
  });
}

function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(date) {
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

function inferActivityType(name) {
  if (name.includes("健身") || name.includes("训练")) return "fitness";
  if (name.includes("羽毛球")) return "badminton";
  if (name.includes("英语") || name.includes("英文")) return "english";
  return "custom";
}

function randomActivityColor() {
  const colors = ["#2f7d6d", "#d88437", "#506f9c", "#8a5a44", "#7b6fb0", "#b84f5a"];
  return colors[Math.floor(Math.random() * colors.length)];
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
