// ==============================
// Alarm App with AM/PM & Snooze
// ==============================

const alarmSound = document.getElementById("alarmSound");
const uploadInput = document.getElementById("alarmSoundUpload");
const liveTimeEl = document.getElementById("liveTime");
const statusEl = document.getElementById("status");
const hourSelect = document.getElementById("hourSelect");
const minuteSelect = document.getElementById("minuteSelect");
const ampmSelect = document.getElementById("ampmSelect");
const snoozeMinutesInput = document.getElementById("snoozeMinutes");
const alarmsListEl = document.getElementById("alarmsList");
const nextAlarmTextEl = document.getElementById("nextAlarmText");
const nextAlarmProgressEl = document.getElementById("nextAlarmProgress");
const themeToggleBtn = document.getElementById("themeToggle");

let globalSoundSrc = alarmSound.getAttribute("src") || "alarm.mp3";
let alarms = [];
let tickerIntervalId = null;
let tiltCleanup = null;

// ---------- Utilities ----------
function pad2(value) {
  return String(value).padStart(2, "0");
}

function formatTime12(hours24, minutes) {
  const period = hours24 >= 12 ? "PM" : "AM";
  let hours12 = hours24 % 12;
  if (hours12 === 0) hours12 = 12;
  return `${pad2(hours12)}:${pad2(minutes)} ${period}`;
}

function getTodayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

function to24Hour(hour12, ampm) {
  let h = Number(hour12);
  if (ampm === "AM") {
    if (h === 12) h = 0;
  } else {
    if (h !== 12) h += 12;
  }
  return h;
}

function from24Hour(hour24) {
  const ampm = hour24 >= 12 ? "PM" : "AM";
  let h = hour24 % 12;
  if (h === 0) h = 12;
  return { hour: h, ampm };
}

// ---------- Live Clock ----------
function updateLiveClock() {
  const now = new Date();
  const time = formatTime12(now.getHours(), now.getMinutes());
  const seconds = pad2(now.getSeconds());
  liveTimeEl.innerText = `${time}:${seconds}`;
}

// ---------- Storage ----------
function saveAlarms() {
  try {
    localStorage.setItem("alarms", JSON.stringify(alarms));
  } catch (_) {
    // ignore storage errors
  }
}

function loadAlarms() {
  try {
    const data = localStorage.getItem("alarms");
    alarms = data ? JSON.parse(data) : [];
  } catch (_) {
    alarms = [];
  }
}

function saveTheme(theme) {
  try { localStorage.setItem("theme", theme); } catch (_) {}
}

function loadTheme() {
  try { return localStorage.getItem("theme") || "dark"; } catch (_) { return "dark"; }
}

// ---------- Sound ----------
function ensureSoundSrc() {
  if (uploadInput.files && uploadInput.files.length > 0) {
    const file = uploadInput.files[0];
    globalSoundSrc = URL.createObjectURL(file);
  }
  alarmSound.src = globalSoundSrc;
  alarmSound.loop = true;
}

function playSound() {
  ensureSoundSrc();
  alarmSound.currentTime = 0;
  alarmSound.play();
}

function stopSound() {
  alarmSound.pause();
  alarmSound.currentTime = 0;
}

// ---------- Rendering ----------
function renderAlarms() {
  alarmsListEl.innerHTML = "";
  if (alarms.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = "No alarms yet. Add one above.";
    empty.className = "tag";
    alarmsListEl.appendChild(empty);
    return;
  }

  for (const alarm of alarms) {
    const listItem = document.createElement("li");
    if (alarm.isRinging) listItem.classList.add("ringing");

    const left = document.createElement("div");
    left.className = "alarm-left";
    const title = document.createElement("div");
    title.className = "alarm-title";
    title.textContent = alarm.title || "Alarm";
    const time = document.createElement("div");
    time.className = "alarm-time";
    time.textContent = `${pad2(alarm.hour)}:${pad2(alarm.minute)} ${alarm.ampm}`;
    left.appendChild(title);
    left.appendChild(time);

    const actions = document.createElement("div");
    actions.className = "alarm-actions";

    const enabledTag = document.createElement("span");
    enabledTag.className = "tag";
    enabledTag.textContent = alarm.enabled ? "On" : "Off";
    actions.appendChild(enabledTag);

    const snoozeTag = document.createElement("span");
    snoozeTag.className = "tag";
    snoozeTag.textContent = `Snooze ${alarm.snoozeMinutes}m`;
    actions.appendChild(snoozeTag);

    const toggleBtn = document.createElement("button");
    toggleBtn.textContent = alarm.enabled ? "Disable" : "Enable";
    toggleBtn.dataset.action = "toggle";
    toggleBtn.dataset.id = alarm.id;
    actions.appendChild(toggleBtn);

    if (alarm.isRinging) {
      const stopBtn = document.createElement("button");
      stopBtn.textContent = "Stop";
      stopBtn.dataset.action = "stop";
      stopBtn.dataset.id = alarm.id;
      actions.appendChild(stopBtn);

      const snoozeBtn = document.createElement("button");
      snoozeBtn.textContent = "Snooze";
      snoozeBtn.dataset.action = "snooze";
      snoozeBtn.dataset.id = alarm.id;
      actions.appendChild(snoozeBtn);
    }

    const deleteBtn = document.createElement("button");
    deleteBtn.textContent = "Delete";
    deleteBtn.dataset.action = "delete";
    deleteBtn.dataset.id = alarm.id;
    actions.appendChild(deleteBtn);

    listItem.appendChild(left);
    listItem.appendChild(actions);
    alarmsListEl.appendChild(listItem);
  }
}

// ---------- Actions ----------
function addAlarm() {
  const titleInput = document.getElementById("alarmTitle");
  const title = (titleInput.value || "").trim() || "Alarm";
  const hour = Number(hourSelect.value);
  const minute = Number(minuteSelect.value);
  const ampm = ampmSelect.value;
  const snoozeMinutes = Math.max(1, Math.min(30, Number(snoozeMinutesInput.value || 5)));

  if (!hour || isNaN(minute) || (ampm !== "AM" && ampm !== "PM")) {
    alert("Please select a valid time.");
    return;
  }

  const newAlarm = {
    id: String(Date.now() + Math.random()),
    title,
    hour,
    minute,
    ampm,
    snoozeMinutes,
    enabled: true,
    isRinging: false,
    lastFiredDateKey: null
  };

  alarms.push(newAlarm);
  saveAlarms();
  renderArmsStatus(`✅ "${title}" set for ${pad2(hour)}:${pad2(minute)} ${ampm}`);
  renderArmsUI();
  titleInput.value = "";
  updateNextAlarmIndicators();
}

function deleteAlarm(alarmId) {
  alarms = alarms.filter(a => a.id !== alarmId);
  saveAlarms();
  renderArmsUI();
  updateNextAlarmIndicators();
}

function toggleAlarmEnabled(alarmId) {
  const alarm = alarms.find(a => a.id === alarmId);
  if (!alarm) return;
  alarm.enabled = !alarm.enabled;
  if (!alarm.enabled) {
    alarm.isRinging = false;
    stopSound();
  }
  saveAlarms();
  renderArmsUI();
}

function stopAlarmById(alarmId) {
  const alarm = alarms.find(a => a.id === alarmId);
  if (!alarm) return;
  alarm.isRinging = false;
  saveAlarms();
  renderArmsUI();
  stopSound();
  updateNextAlarmIndicators();
}

function stopAll() {
  let changed = false;
  for (const alarm of alarms) {
    if (alarm.isRinging) {
      alarm.isRinging = false;
      changed = true;
    }
  }
  if (changed) {
    saveAlarms();
    renderArmsUI();
  }
  stopSound();
  renderArmsStatus("⛔ All alarms stopped.");
  updateNextAlarmIndicators();
}

function snoozeAlarm(alarmId) {
  const alarm = alarms.find(a => a.id === alarmId);
  if (!alarm) return;

  // Compute new time after snoozeMinutes from now
  const now = new Date();
  now.setMinutes(now.getMinutes() + Number(alarm.snoozeMinutes || 5));
  const { hour, ampm } = from24Hour(now.getHours());
  alarm.hour = hour;
  alarm.minute = now.getMinutes();
  alarm.ampm = ampm;
  alarm.isRinging = false;
  alarm.enabled = true;
  alarm.lastFiredDateKey = null;
  saveAlarms();
  renderArmsUI();
  stopSound();
  renderArmsStatus(`😴 Snoozed until ${pad2(alarm.hour)}:${pad2(alarm.minute)} ${alarm.ampm}`);
  updateNextAlarmIndicators();
}

// ---------- Scheduler ----------
function tick() {
  updateLiveClock();

  if (!alarms || alarms.length === 0) return;

  const now = new Date();
  const currentDateKey = getTodayKey();
  const currentHour24 = now.getHours();
  const currentMinute = now.getMinutes();
  const { hour: currentHour12, ampm: currentAmPm } = from24Hour(currentHour24);

  for (const alarm of alarms) {
    if (!alarm.enabled || alarm.isRinging) continue;

    if (
      alarm.hour === currentHour12 &&
      alarm.minute === currentMinute &&
      alarm.ampm === currentAmPm
    ) {
      // Ensure we don't fire multiple times per day/minute
      if (alarm.lastFiredDateKey === currentDateKey) {
        continue;
      }
      alarm.isRinging = true;
      alarm.lastFiredDateKey = currentDateKey;
      saveAlarms();
      renderArmsUI();
      playSound();
      renderArmsStatus(`⏰ ${alarm.title || "Alarm"} is ringing!`);
      updateNextAlarmIndicators();
    }
  }
}

// ---------- Helpers to render status and UI ----------
function renderArmsStatus(message) {
  statusEl.innerText = message;
}

function renderArmsUI() {
  renderAlarms();
}

// ---------- Event Wiring ----------
function populateTimeSelects() {
  hourSelect.innerHTML = "";
  minuteSelect.innerHTML = "";
  // 1-12
  for (let h = 1; h <= 12; h += 1) {
    const opt = document.createElement("option");
    opt.value = String(h);
    opt.textContent = pad2(h);
    hourSelect.appendChild(opt);
  }
  // 00-59
  for (let m = 0; m < 60; m += 1) {
    const opt = document.createElement("option");
    opt.value = String(m);
    opt.textContent = pad2(m);
    minuteSelect.appendChild(opt);
  }

  // Default selects to next minute
  const now = new Date();
  now.setMinutes(now.getMinutes() + 1);
  const { hour, ampm } = from24Hour(now.getHours());
  hourSelect.value = String(hour);
  minuteSelect.value = String(now.getMinutes());
  ampmSelect.value = ampm;
}

function onAlarmsListClick(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const action = target.dataset.action;
  const alarmId = target.dataset.id;
  if (!action || !alarmId) return;

  if (action === "delete") {
    deleteAlarm(alarmId);
  } else if (action === "toggle") {
    toggleAlarmEnabled(alarmId);
  } else if (action === "stop") {
    stopAlarmById(alarmId);
  } else if (action === "snooze") {
    snoozeAlarm(alarmId);
  }
}

function testSound() {
  ensureSoundSrc();
  alarmSound.currentTime = 0;
  alarmSound.play();
}

// Expose functions for inline handlers
window.addAlarm = addAlarm;
window.stopAll = stopAll;
window.testSound = testSound;

// ---------- Init ----------
function init() {
  populateTimeSelects();
  loadAlarms();
  renderArmsUI();
  updateLiveClock();
  if (tickerIntervalId) clearInterval(tickerIntervalId);
  tickerIntervalId = setInterval(tick, 1000);
  alarmsListEl.addEventListener("click", onAlarmsListClick);
  initTheme();
  initTilt();
  updateNextAlarmIndicators();
}

init();

// ---------- Next Alarm Indicator ----------
function computeNextAlarm() {
  const now = new Date();
  const candidates = [];
  for (const alarm of alarms) {
    if (!alarm.enabled) continue;
    const hour24 = to24Hour(alarm.hour, alarm.ampm);
    const candidate = new Date(now);
    candidate.setSeconds(0);
    candidate.setMilliseconds(0);
    candidate.setHours(hour24, alarm.minute, 0, 0);
    if (candidate <= now) {
      candidate.setDate(candidate.getDate() + 1);
    }
    candidates.push({ alarm, time: candidate });
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.time - b.time);
  return candidates[0];
}

function updateNextAlarmIndicators() {
  const next = computeNextAlarm();
  if (!next) {
    nextAlarmTextEl.textContent = "No upcoming alarms";
    nextAlarmProgressEl.style.width = "0%";
    return;
  }
  const now = new Date();
  const totalMs = next.time - now;
  const hours = Math.floor(totalMs / (1000 * 60 * 60));
  const minutes = Math.floor((totalMs % (1000 * 60 * 60)) / (1000 * 60));
  nextAlarmTextEl.textContent = `Next: ${next.alarm.title || "Alarm"} at ${pad2(next.alarm.hour)}:${pad2(next.alarm.minute)} ${next.alarm.ampm} (${hours}h ${minutes}m)`;

  // Progress from now to the alarm within a 12-hour window for visualization
  const targetHour24 = to24Hour(next.alarm.hour, next.alarm.ampm);
  const start = new Date(now);
  const end = new Date(now);
  end.setHours(targetHour24, next.alarm.minute, 0, 0);
  if (end <= start) end.setDate(end.getDate() + 1);
  const fullWindowMs = end - start; // dynamic window
  const progress = Math.max(0, Math.min(1, 1 - (end - now) / fullWindowMs));
  nextAlarmProgressEl.style.width = `${(progress * 100).toFixed(1)}%`;
}

// ---------- Theme ----------
function initTheme() {
  const theme = loadTheme();
  document.documentElement.setAttribute("data-theme", theme);
  updateThemeButton(theme);
  themeToggleBtn.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    const themes = ["dark", "midnight", "ocean", "sunrise", "candy", "aurora", "neon"];
    const idx = themes.indexOf(current);
    const next = themes[(idx + 1 + themes.length) % themes.length];
    document.documentElement.setAttribute("data-theme", next);
    saveTheme(next);
    updateThemeButton(next);
  });
}

function updateThemeButton(theme) {
  const map = { dark: "✨", midnight: "🌙", ocean: "🌊", sunrise: "🌅", candy: "🍬", aurora: "🧊", neon: "💡" };
  themeToggleBtn.textContent = map[theme] || "✨";
}

// ---------- Tilt effect ----------
function initTilt() {
  const card = document.querySelector(".alarm-card");
  if (!card) return;
  const onMove = (e) => {
    const rect = card.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (py - 0.5) * 6; // rotateX
    const ry = (px - 0.5) * -6; // rotateY
    card.style.transform = `perspective(600px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
  };
  const onLeave = () => {
    card.style.transform = "perspective(600px) rotateX(0deg) rotateY(0deg)";
  };
  card.addEventListener("mousemove", onMove);
  card.addEventListener("mouseleave", onLeave);
  tiltCleanup = () => {
    card.removeEventListener("mousemove", onMove);
    card.removeEventListener("mouseleave", onLeave);
  };
}
