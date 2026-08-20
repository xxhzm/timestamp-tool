"use strict";

const $ = (id) => document.getElementById(id);

const elements = {
  timezone: $("timezoneSelect"),
  headerCurrentTime: $("headerCurrentTime"),
  currentDateTime: $("currentDateTime"),
  currentDateTimeMs: $("currentDateTimeMs"),
  currentSeconds: $("currentSeconds"),
  currentMilliseconds: $("currentMilliseconds"),
  currentZoneLabel: $("currentZoneLabel"),
  timestampInput: $("timestampInput"),
  timestampError: $("timestampError"),
  timestampResult: $("timestampResult"),
  selectedZoneLabel: $("selectedZoneLabel"),
  timestampLocalResult: $("timestampLocalResult"),
  timestampUtcResult: $("timestampUtcResult"),
  timestampIsoResult: $("timestampIsoResult"),
  timestampDetectedUnit: $("timestampDetectedUnit"),
  dateTimeTextInput: $("dateTimeTextInput"),
  dateTimePicker: $("dateTimePicker"),
  dateError: $("dateError"),
  dateResult: $("dateResult"),
  dateSecondsResult: $("dateSecondsResult"),
  dateMillisecondsResult: $("dateMillisecondsResult"),
  dateZoneHint: $("dateZoneHint"),
  unitInput: $("unitInput"),
  unitError: $("unitError"),
  unitResult: $("unitResult"),
  unitResultLabel: $("unitResultLabel"),
  unitResultValue: $("unitResultValue"),
  quickResult: $("quickResult"),
  quickDateResult: $("quickDateResult"),
  quickSecondsResult: $("quickSecondsResult"),
  quickMillisecondsResult: $("quickMillisecondsResult"),
  diffStartInput: $("diffStartInput"),
  diffEndInput: $("diffEndInput"),
  diffError: $("diffError"),
  diffResult: $("diffResult"),
  diffSummary: $("diffSummary"),
  diffSecondsResult: $("diffSecondsResult"),
  diffMillisecondsResult: $("diffMillisecondsResult"),
  toast: $("toast")
};

const zoneLabels = {
  local: "本地时间",
  UTC: "UTC",
  "Asia/Shanghai": "UTC+8 / 上海",
  "Asia/Tokyo": "东京",
  "America/New_York": "纽约",
  "Europe/London": "伦敦"
};

let toastTimer = null;
let autoConvertTimer = null;

function pad(value, length = 2) {
  return String(value).padStart(length, "0");
}

function getSelectedZone() {
  return elements.timezone.value;
}

function getZoneLabel(zone = getSelectedZone()) {
  return zoneLabels[zone] || zone;
}

// 将一个绝对时间转换成指定时区的年月日时分秒。
function getDateParts(date, zone = getSelectedZone()) {
  if (zone === "local") {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
      hour: date.getHours(),
      minute: date.getMinutes(),
      second: date.getSeconds(),
      millisecond: date.getMilliseconds()
    };
  }

  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  });
  const values = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") values[part.type] = Number(part.value);
  }
  return { ...values, millisecond: date.getMilliseconds() };
}

function formatDate(date, zone = getSelectedZone(), includeMilliseconds = false) {
  const parts = getDateParts(date, zone);
  const base = `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(parts.day)} ${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`;
  return includeMilliseconds ? `${base}.${pad(parts.millisecond, 3)}` : base;
}

function partsMatch(left, right) {
  return ["year", "month", "day", "hour", "minute", "second"].every((key) => left[key] === right[key]);
}

// 把指定时区的“墙上时间”换算为 UTC 时刻；迭代可覆盖带夏令时的常见时区。
function zonedPartsToDate(parts, zone) {
  if (zone === "local") {
    const date = new Date(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second, parts.millisecond);
    return partsMatch(getDateParts(date, "local"), parts) ? date : null;
  }

  let timestamp = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second, parts.millisecond);
  for (let index = 0; index < 4; index += 1) {
    const actual = getDateParts(new Date(timestamp), zone);
    const wantedUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const actualUtc = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second);
    const adjustment = wantedUtc - actualUtc;
    timestamp += adjustment;
    if (adjustment === 0) break;
  }

  const date = new Date(timestamp);
  return partsMatch(getDateParts(date, zone), parts) ? date : null;
}

function parseDateTime(value, zone = getSelectedZone()) {
  const text = value.trim();
  const match = text.match(/^(\d{4})[-\/]?(\d{2})[-\/]?(\d{2})(?:[T\s]+)(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.(\d{1,3}))?$/);
  if (!match) return null;

  const parts = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: Number(match[6] || 0),
    millisecond: Number((match[7] || "0").padEnd(3, "0"))
  };

  if (
    parts.year < 100 || parts.month < 1 || parts.month > 12 || parts.day < 1 || parts.day > 31 ||
    parts.hour > 23 || parts.minute > 59 || parts.second > 59
  ) return null;

  try {
    return zonedPartsToDate(parts, zone);
  } catch (_error) {
    return null;
  }
}

function detectTimestampUnit(text) {
  const digits = text.replace(/^[-+]/, "").replace(/^0+/, "") || "0";
  // 11 位值优先按毫秒处理，可覆盖 1971～1973 年附近的历史毫秒时间戳；
  // 9～10 位仍按常见 Unix 秒级时间戳处理。
  return digits.length >= 11 ? "milliseconds" : "seconds";
}

function parseTimestamp(value) {
  const text = value.trim();
  if (!/^[-+]?\d+$/.test(text)) return null;

  const numericValue = Number(text);
  if (!Number.isSafeInteger(numericValue)) return null;

  const unit = detectTimestampUnit(text);
  const milliseconds = unit === "seconds" ? numericValue * 1000 : numericValue;
  if (!Number.isSafeInteger(milliseconds)) return null;

  const date = new Date(milliseconds);
  if (Number.isNaN(date.getTime())) return null;
  return { date, unit, milliseconds };
}

function getCurrentTimestamp() {
  const milliseconds = Date.now();
  return { seconds: Math.floor(milliseconds / 1000), milliseconds };
}

function showMessage(message, isError = false) {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.toggle("is-error", isError);
  elements.toast.classList.add("is-visible");
  toastTimer = setTimeout(() => elements.toast.classList.remove("is-visible"), 1600);
}

async function copyToClipboard(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "已复制";
    button.classList.add("is-copied");
    showMessage("已复制到剪贴板");
    setTimeout(() => {
      button.textContent = "复制";
      button.classList.remove("is-copied");
    }, 1400);
  } catch (_error) {
    showMessage("复制失败，请手动复制", true);
  }
}

function setError(errorElement, resultElement, message = "") {
  errorElement.textContent = message;
  if (message && resultElement) resultElement.hidden = true;
}

function updateCurrentTime() {
  const now = new Date();
  const timestamps = getCurrentTimestamp();
  elements.headerCurrentTime.textContent = formatDate(now);
  elements.currentDateTime.textContent = formatDate(now);
  elements.currentDateTimeMs.textContent = formatDate(now, getSelectedZone(), true);
  elements.currentSeconds.textContent = String(timestamps.seconds);
  elements.currentMilliseconds.textContent = String(timestamps.milliseconds);
}

function convertTimestamp() {
  const value = elements.timestampInput.value;
  if (!value.trim()) {
    setError(elements.timestampError, elements.timestampResult);
    elements.timestampResult.hidden = true;
    return;
  }

  const parsed = parseTimestamp(value);
  if (!parsed) {
    setError(elements.timestampError, elements.timestampResult, "请输入有效的整数时间戳");
    return;
  }

  setError(elements.timestampError, elements.timestampResult);
  elements.timestampLocalResult.textContent = formatDate(parsed.date);
  elements.timestampUtcResult.textContent = formatDate(parsed.date, "UTC");
  elements.timestampIsoResult.textContent = parsed.date.toISOString();
  elements.timestampDetectedUnit.textContent = parsed.unit === "seconds" ? "已识别为秒级时间戳" : "已识别为毫秒级时间戳";
  elements.timestampResult.hidden = false;
}

function convertDateToTimestamp() {
  const value = elements.dateTimeTextInput.value;
  if (!value.trim()) {
    setError(elements.dateError, elements.dateResult, "请输入日期时间");
    return;
  }

  const date = parseDateTime(value);
  if (!date) {
    setError(elements.dateError, elements.dateResult, "请输入有效时间，格式为 YYYY-MM-DD HH:mm:ss");
    return;
  }

  const milliseconds = date.getTime();
  setError(elements.dateError, elements.dateResult);
  elements.dateSecondsResult.textContent = String(Math.floor(milliseconds / 1000));
  elements.dateMillisecondsResult.textContent = String(milliseconds);
  elements.dateResult.hidden = false;
}

function floorDivide(value, divisor) {
  let result = value / divisor;
  if (value < 0n && value % divisor !== 0n) result -= 1n;
  return result;
}

function convertTimestampUnit() {
  const text = elements.unitInput.value.trim();
  if (!text) {
    setError(elements.unitError, elements.unitResult);
    elements.unitResult.hidden = true;
    return;
  }
  if (!/^[-+]?\d+$/.test(text)) {
    setError(elements.unitError, elements.unitResult, "请输入有效的整数时间戳");
    return;
  }

  try {
    const input = BigInt(text);
    const unit = detectTimestampUnit(text);
    elements.unitResultLabel.textContent = unit === "seconds" ? "毫秒级" : "秒级";
    elements.unitResultValue.textContent = String(unit === "seconds" ? input * 1000n : floorDivide(input, 1000n));
    setError(elements.unitError, elements.unitResult);
    elements.unitResult.hidden = false;
  } catch (_error) {
    setError(elements.unitError, elements.unitResult, "请输入有效的整数时间戳");
  }
}

function getQuickDate(action) {
  const now = new Date();
  if (action === "now") return now;

  const zone = getSelectedZone();
  const currentParts = getDateParts(now, zone);
  const dayOffset = action.startsWith("yesterday") ? -1 : action.startsWith("tomorrow") ? 1 : 0;
  const base = new Date(Date.UTC(currentParts.year, currentParts.month - 1, currentParts.day + dayOffset));
  const isEnd = action.endsWith("end");
  const parts = {
    year: base.getUTCFullYear(),
    month: base.getUTCMonth() + 1,
    day: base.getUTCDate(),
    hour: isEnd ? 23 : 0,
    minute: isEnd ? 59 : 0,
    second: isEnd ? 59 : 0,
    millisecond: 0
  };
  return zonedPartsToDate(parts, zone);
}

function showQuickTime(action) {
  const date = getQuickDate(action);
  if (!date) {
    showMessage("无法计算该时区的快捷时间", true);
    return;
  }
  const milliseconds = date.getTime();
  elements.quickDateResult.textContent = formatDate(date);
  elements.quickSecondsResult.textContent = String(Math.floor(milliseconds / 1000));
  elements.quickMillisecondsResult.textContent = String(milliseconds);
  elements.quickResult.hidden = false;
}

function parseFlexibleTime(value) {
  const text = value.trim();
  return /^[-+]?\d+$/.test(text) ? parseTimestamp(text)?.date || null : parseDateTime(text);
}

function calculateDifference() {
  if (!elements.diffStartInput.value.trim() || !elements.diffEndInput.value.trim()) {
    setError(elements.diffError, elements.diffResult, "请输入开始时间和结束时间");
    return;
  }

  const start = parseFlexibleTime(elements.diffStartInput.value);
  const end = parseFlexibleTime(elements.diffEndInput.value);
  if (!start || !end) {
    setError(elements.diffError, elements.diffResult, "请输入有效日期时间或时间戳");
    return;
  }

  const difference = end.getTime() - start.getTime();
  const absolute = Math.abs(difference);
  const totalSecondsAbsolute = Math.floor(absolute / 1000);
  const days = Math.floor(totalSecondsAbsolute / 86400);
  const hours = Math.floor((totalSecondsAbsolute % 86400) / 3600);
  const minutes = Math.floor((totalSecondsAbsolute % 3600) / 60);
  const seconds = totalSecondsAbsolute % 60;
  const prefix = difference < 0 ? "-" : "";

  elements.diffSummary.textContent = `${prefix}${days}天 ${hours}小时 ${minutes}分钟 ${seconds}秒`;
  elements.diffSecondsResult.textContent = String(Math.trunc(difference / 1000));
  elements.diffMillisecondsResult.textContent = String(difference);
  setError(elements.diffError, elements.diffResult);
  elements.diffResult.hidden = false;
}

function updateZoneUi() {
  const zone = getSelectedZone();
  const label = getZoneLabel(zone);
  elements.selectedZoneLabel.textContent = label;
  elements.currentZoneLabel.textContent = `当前时间 · ${label}`;
  elements.dateZoneHint.textContent = `按${label}解析`;
  updateCurrentTime();
  if (elements.timestampInput.value.trim()) convertTimestamp();
  if (elements.dateTimeTextInput.value.trim() && !elements.dateResult.hidden) convertDateToTimestamp();
  elements.quickResult.hidden = true;
  elements.diffResult.hidden = true;
}

function switchTab(button) {
  document.querySelectorAll(".tab").forEach((tab) => {
    const active = tab === button;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    const active = panel.id === `panel${button.dataset.tab[0].toUpperCase()}${button.dataset.tab.slice(1)}`;
    panel.classList.toggle("is-active", active);
    panel.hidden = !active;
  });
}

function fillInitialValues() {
  const now = new Date();
  const formatted = formatDate(now);
  elements.dateTimeTextInput.value = formatted;
  elements.dateTimePicker.value = formatted.replace(" ", "T");
  elements.diffStartInput.value = formatted;
  const oneHourLater = new Date(now.getTime() + 3600000);
  elements.diffEndInput.value = formatDate(oneHourLater);
}

document.addEventListener("click", (event) => {
  const copyButton = event.target.closest("[data-copy-target]");
  if (copyButton) {
    const target = $(copyButton.dataset.copyTarget);
    if (target && target.textContent && target.textContent !== "-") copyToClipboard(target.textContent, copyButton);
    return;
  }

  const tabButton = event.target.closest("[data-tab]");
  if (tabButton) {
    switchTab(tabButton);
    return;
  }

  const quickButton = event.target.closest("[data-quick]");
  if (quickButton) showQuickTime(quickButton.dataset.quick);
});

$("timestampConvertButton").addEventListener("click", convertTimestamp);
$("dateConvertButton").addEventListener("click", convertDateToTimestamp);
$("diffCalculateButton").addEventListener("click", calculateDifference);
elements.timezone.addEventListener("change", updateZoneUi);

elements.timestampInput.addEventListener("input", () => {
  clearTimeout(autoConvertTimer);
  autoConvertTimer = setTimeout(convertTimestamp, 220);
});
elements.unitInput.addEventListener("input", convertTimestampUnit);
elements.dateTimePicker.addEventListener("change", () => {
  if (elements.dateTimePicker.value) elements.dateTimeTextInput.value = elements.dateTimePicker.value.replace("T", " ");
});
elements.dateTimeTextInput.addEventListener("input", () => {
  const text = elements.dateTimeTextInput.value.trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(text)) elements.dateTimePicker.value = text.replace(" ", "T");
});

[
  [elements.timestampInput, convertTimestamp],
  [elements.dateTimeTextInput, convertDateToTimestamp],
  [elements.unitInput, convertTimestampUnit],
  [elements.diffStartInput, calculateDifference],
  [elements.diffEndInput, calculateDifference]
].forEach(([input, action]) => {
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      action();
    }
  });
});

fillInitialValues();
updateZoneUi();
setInterval(updateCurrentTime, 1000);
