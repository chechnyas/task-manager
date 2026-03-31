import { translations } from "./translations.js";
import {
  auth,
  provider,
  db,
  isFirebaseConfigured
} from "./firebase-config.js";

import {
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-auth.js";

import {
  doc,
  getDoc,
  setDoc
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";

const STORAGE_KEY = "kiperflow_tasks_v3";
const LANGUAGE_KEY = "kiperflow_language";
const COOKIE_KEY = "kiperflow_cookie_accepted";

const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const daySelect = document.getElementById("daySelect");
const prioritySelect = document.getElementById("prioritySelect");
const filterSelect = document.getElementById("filterSelect");
const languageSelect = document.getElementById("languageSelect");
const taskList = document.getElementById("taskList");
const emptyState = document.getElementById("emptyState");
const progressFill = document.getElementById("progressFill");
const progressText = document.getElementById("progressText");
const cookieBanner = document.getElementById("cookieBanner");
const acceptCookiesBtn = document.getElementById("acceptCookiesBtn");

const heroDoneToday = document.getElementById("heroDoneToday");
const heroActiveTasks = document.getElementById("heroActiveTasks");
const heroProgressPercent = document.getElementById("heroProgressPercent");
const heroStreak = document.getElementById("heroStreak");

const todayCount = document.getElementById("todayCount");
const tomorrowCount = document.getElementById("tomorrowCount");

const todayDonutProgress = document.getElementById("todayDonutProgress");
const tomorrowDonutProgress = document.getElementById("tomorrowDonutProgress");
const todayDonutCenter = document.getElementById("todayDonutCenter");
const tomorrowDonutCenter = document.getElementById("tomorrowDonutCenter");
const todayDonutLabel = document.getElementById("todayDonutLabel");
const tomorrowDonutLabel = document.getElementById("tomorrowDonutLabel");

const weekBars = document.getElementById("weekBars");
const monthBars = document.getElementById("monthBars");

const editModal = document.getElementById("editModal");
const editTaskForm = document.getElementById("editTaskForm");
const editTaskInput = document.getElementById("editTaskInput");
const editDaySelect = document.getElementById("editDaySelect");
const editPrioritySelect = document.getElementById("editPrioritySelect");
const closeEditModalBtn = document.getElementById("closeEditModalBtn");

const calendarModal = document.getElementById("calendarModal");
const openCalendarBtn = document.getElementById("openCalendarBtn");
const closeCalendarModalBtn = document.getElementById("closeCalendarModalBtn");
const calendarGrid = document.getElementById("calendarGrid");
const calendarCurrentStreak = document.getElementById("calendarCurrentStreak");
const calendarBestStreak = document.getElementById("calendarBestStreak");
const calendarActiveDays = document.getElementById("calendarActiveDays");

const googleSignInBtn = document.getElementById("googleSignInBtn");
const signOutBtn = document.getElementById("signOutBtn");
const guestView = document.getElementById("guestView");
const userView = document.getElementById("userView");
const userAvatar = document.getElementById("userAvatar");
const userName = document.getElementById("userName");
const userEmail = document.getElementById("userEmail");

let tasks = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
let currentLanguage = localStorage.getItem(LANGUAGE_KEY) || "uk";
let editingTaskId = null;
let lastAnimatedDoneId = null;
let currentUser = null;

const DONUT_RADIUS = 46;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

function normalizeTasks(rawTasks) {
  return (rawTasks || []).map((task) => ({
    id: task.id,
    title: task.title || "",
    day: task.day || "today",
    status: task.status || "todo",
    priority: task.priority || "medium",
    createdAt: task.createdAt || new Date().toISOString(),
    completedAt: task.completedAt || null
  }));
}

tasks = normalizeTasks(tasks);

function t(key) {
  return translations[currentLanguage]?.[key] || key;
}

function getUserTasksDocRef(userId) {
  if (!db || !userId) return null;
  return doc(db, "users", userId, "data", "tasks");
}

async function loadTasksFromCloud(userId) {
  if (!isFirebaseConfigured || !db || !userId) return null;

  try {
    const ref = getUserTasksDocRef(userId);
    if (!ref) return null;

    const snapshot = await getDoc(ref);

    if (!snapshot.exists()) {
      return [];
    }

    const data = snapshot.data();
    return Array.isArray(data.tasks) ? normalizeTasks(data.tasks) : [];
  } catch (error) {
    console.error("Cloud load error:", error);
    return null;
  }
}

async function saveTasksToCloud() {
  if (!isFirebaseConfigured || !db || !currentUser?.uid) {
    return false;
  }

  try {
    const ref = getUserTasksDocRef(currentUser.uid);
    if (!ref) return false;

    await setDoc(
      ref,
      {
        tasks,
        updatedAt: new Date().toISOString(),
        ownerUid: currentUser.uid,
        ownerEmail: currentUser.email || ""
      },
      { merge: true }
    );

    return true;
  } catch (error) {
    console.error("Cloud save error:", error);
    alert("Не вдалося записати задачі у Firestore. Відкрий Console (F12) і скинь мені текст помилки.");
    return false;
  }
}

async function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));

  if (currentUser) {
    await saveTasksToCloud();
  }
}

function updateSyncPromo() {
  const promo = document.getElementById("syncPromo");
  const title = document.getElementById("syncPromoTitle");
  const text = document.getElementById("syncPromoText");

  if (!promo || !title || !text) return;

  if (currentUser) {
    promo.classList.add("hidden");
    return;
  }

  title.textContent = t("syncPromoTitle");
  text.textContent = t("syncPromoText");
  promo.classList.remove("hidden");
}

function setLanguage(lang) {
  currentLanguage = lang;
  localStorage.setItem(LANGUAGE_KEY, lang);
  document.documentElement.lang = lang;
  languageSelect.value = lang;

  document.querySelectorAll("[data-i18n]").forEach((element) => {
    const key = element.dataset.i18n;
    if (translations[lang] && translations[lang][key]) {
      element.textContent = translations[lang][key];
    }
  });

  if (taskInput) {
    taskInput.placeholder = t("placeholderTask");
  }

  updateSyncPromo();
  renderAll();
}

function createTask(title, day, priority) {
  return {
    id: Date.now() + Math.floor(Math.random() * 1000),
    title: title.trim(),
    day,
    priority,
    status: "todo",
    createdAt: new Date().toISOString(),
    completedAt: null
  };
}

function getTemplateTasks(templateKey) {
  const templateMap = {
    study: [
      createTask(currentLanguage === "uk" ? "Повторити матеріал" : "Review study materials", "today", "high"),
      createTask(currentLanguage === "uk" ? "Зробити практику" : "Do practice tasks", "today", "medium"),
      createTask(currentLanguage === "uk" ? "Підготувати план на завтра" : "Prepare tomorrow's study plan", "tomorrow", "low")
    ],
    work: [
      createTask(currentLanguage === "uk" ? "Перевірити головні задачі" : "Review main tasks", "today", "high"),
      createTask(currentLanguage === "uk" ? "Виконати пріоритетну задачу" : "Complete priority task", "today", "high"),
      createTask(currentLanguage === "uk" ? "Підготувати план на завтра" : "Prepare plan for tomorrow", "tomorrow", "medium")
    ],
    gym: [
      createTask(currentLanguage === "uk" ? "Тренування" : "Workout session", "today", "high"),
      createTask(currentLanguage === "uk" ? "Випити воду / відновлення" : "Hydration / recovery", "today", "medium"),
      createTask(currentLanguage === "uk" ? "Підготувати форму / план" : "Prepare gear / routine", "tomorrow", "low")
    ],
    personal: [
      createTask(currentLanguage === "uk" ? "Купити важливе" : "Buy important things", "today", "medium"),
      createTask(currentLanguage === "uk" ? "Особиста справа" : "Personal errand", "today", "high"),
      createTask(currentLanguage === "uk" ? "Спланувати завтра" : "Plan tomorrow", "tomorrow", "low")
    ]
  };

  return templateMap[templateKey] || [];
}

async function applyTemplate(templateKey) {
  const templateTasks = getTemplateTasks(templateKey);

  if (!templateTasks.length) return;

  tasks = [...templateTasks, ...tasks];
  await saveTasks();
  renderAll();
}

async function addTask(event) {
  event.preventDefault();

  const title = taskInput.value.trim();
  const day = daySelect.value;
  const priority = prioritySelect.value;

  if (!title) return;

  tasks.unshift(createTask(title, day, priority));
  await saveTasks();
  taskForm.reset();
  renderAll();
}

async function updateTaskStatus(taskId, newStatus) {
  tasks = tasks.map((task) => {
    if (task.id !== taskId) return task;

    const updatedTask = { ...task, status: newStatus };

    if (newStatus === "done" && task.status !== "done") {
      updatedTask.completedAt = new Date().toISOString();
      lastAnimatedDoneId = taskId;
    }

    if (newStatus !== "done") {
      updatedTask.completedAt = null;
    }

    return updatedTask;
  });

  await saveTasks();
  renderAll();
}

async function deleteTask(taskId) {
  tasks = tasks.filter((task) => task.id !== taskId);
  await saveTasks();
  renderAll();
}

function openEditModal(taskId) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task) return;

  editingTaskId = taskId;
  editTaskInput.value = task.title;
  editDaySelect.value = task.day;
  editPrioritySelect.value = task.priority;
  editModal.classList.remove("hidden");
}

function closeEditModal() {
  editingTaskId = null;
  editModal.classList.add("hidden");
}

async function saveEditedTask(event) {
  event.preventDefault();
  if (!editingTaskId) return;

  const newTitle = editTaskInput.value.trim();
  if (!newTitle) return;

  tasks = tasks.map((task) =>
    task.id === editingTaskId
      ? {
          ...task,
          title: newTitle,
          day: editDaySelect.value,
          priority: editPrioritySelect.value
        }
      : task
  );

  await saveTasks();
  closeEditModal();
  renderAll();
}

function getFilteredTasks() {
  const selectedFilter = filterSelect.value;
  if (selectedFilter === "all") return tasks;
  return tasks.filter((task) => task.day === selectedFilter);
}

function getTasksByDay(day) {
  return tasks.filter((task) => task.day === day);
}

function getProgressForDay(day) {
  const dayTasks = getTasksByDay(day);
  if (dayTasks.length === 0) return 0;

  const doneCount = dayTasks.filter((task) => task.status === "done").length;
  return Math.round((doneCount / dayTasks.length) * 100);
}

function getStatusLabel(status) {
  if (status === "todo") return t("statusTodo");
  if (status === "inprogress") return t("statusInProgress");
  return t("statusDone");
}

function getDayLabel(day) {
  return day === "today" ? t("tagToday") : t("tagTomorrow");
}

function getPriorityLabel(priority) {
  if (priority === "high") return t("priorityHigh");
  if (priority === "low") return t("priorityLow");
  return t("priorityMedium");
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderTasks() {
  const filteredTasks = getFilteredTasks();
  taskList.innerHTML = "";

  if (filteredTasks.length === 0) {
    emptyState.classList.remove("hidden");
  } else {
    emptyState.classList.add("hidden");
  }

  filteredTasks.forEach((task) => {
    const li = document.createElement("li");
    li.className = "task-item";

    if (lastAnimatedDoneId === task.id) {
      li.classList.add("done-animate");
      setTimeout(() => {
        lastAnimatedDoneId = null;
      }, 900);
    }

    const titleClass = task.status === "done" ? "task-title done" : "task-title";

    li.innerHTML = `
      <div class="task-top">
        <div>
          <p class="${titleClass}">${escapeHtml(task.title)}</p>
        </div>

        <div class="task-meta">
          <span class="tag">${getDayLabel(task.day)}</span>
          <span class="tag priority-${task.priority}">${getPriorityLabel(task.priority)}</span>
          <span class="tag">${getStatusLabel(task.status)}</span>
        </div>
      </div>

      <div class="task-actions">
        <select class="status-select" data-id="${task.id}">
          <option value="todo" ${task.status === "todo" ? "selected" : ""}>${t("statusTodo")}</option>
          <option value="inprogress" ${task.status === "inprogress" ? "selected" : ""}>${t("statusInProgress")}</option>
          <option value="done" ${task.status === "done" ? "selected" : ""}>${t("statusDone")}</option>
        </select>

        <button type="button" class="edit-btn" data-edit-id="${task.id}">${t("editBtn")}</button>
        <button type="button" class="delete-btn" data-delete-id="${task.id}">${t("deleteBtn")}</button>
      </div>
    `;

    taskList.appendChild(li);
  });

  document.querySelectorAll(".status-select").forEach((select) => {
    select.addEventListener("change", async (event) => {
      const taskId = Number(event.target.dataset.id);
      await updateTaskStatus(taskId, event.target.value);
    });
  });

  document.querySelectorAll(".delete-btn").forEach((button) => {
    button.addEventListener("click", async (event) => {
      const taskId = Number(event.target.dataset.deleteId);
      await deleteTask(taskId);
    });
  });

  document.querySelectorAll(".edit-btn").forEach((button) => {
    button.addEventListener("click", (event) => {
      const taskId = Number(event.target.dataset.editId);
      openEditModal(taskId);
    });
  });
}

function updateHeroStats() {
  const todayDone = tasks.filter(
    (task) => task.day === "today" && task.status === "done"
  ).length;

  const activeCount = tasks.filter((task) => task.status !== "done").length;
  const todayProgress = getProgressForDay("today");
  const streakData = calculateStreakData();

  progressFill.style.width = `${todayProgress}%`;
  progressText.textContent = `${todayProgress}%`;

  heroDoneToday.textContent = todayDone;
  heroActiveTasks.textContent = activeCount;
  heroProgressPercent.textContent = `${todayProgress}%`;
  heroStreak.textContent = streakData.current;
  todayCount.textContent = getTasksByDay("today").length;
  tomorrowCount.textContent = getTasksByDay("tomorrow").length;
}

function setDonutProgress(circleEl, percent) {
  const offset = DONUT_CIRCUMFERENCE - (percent / 100) * DONUT_CIRCUMFERENCE;
  circleEl.style.strokeDasharray = DONUT_CIRCUMFERENCE;
  circleEl.style.strokeDashoffset = offset;
}

function renderDonuts() {
  const todayProgress = getProgressForDay("today");
  const tomorrowProgress = getProgressForDay("tomorrow");

  setDonutProgress(todayDonutProgress, todayProgress);
  setDonutProgress(tomorrowDonutProgress, tomorrowProgress);

  todayDonutCenter.textContent = `${todayProgress}%`;
  tomorrowDonutCenter.textContent = `${tomorrowProgress}%`;
  todayDonutLabel.textContent = `${todayProgress}%`;
  tomorrowDonutLabel.textContent = `${tomorrowProgress}%`;
}

function startOfDay(date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getCompletedCountByDate() {
  const map = {};

  tasks.forEach((task) => {
    if (task.status === "done" && task.completedAt) {
      const key = formatLocalDate(new Date(task.completedAt));
      map[key] = (map[key] || 0) + 1;
    }
  });

  return map;
}

function calculateStreakData() {
  const completedMap = getCompletedCountByDate();
  const activeDates = Object.keys(completedMap).sort();

  let current = 0;
  let best = 0;
  let temp = 0;

  if (activeDates.length > 0) {
    let previousDate = null;

    activeDates.forEach((dateStr) => {
      const currentDate = startOfDay(new Date(dateStr));

      if (!previousDate) {
        temp = 1;
      } else {
        const diffDays = Math.round((currentDate - previousDate) / 86400000);
        temp = diffDays === 1 ? temp + 1 : 1;
      }

      if (temp > best) best = temp;
      previousDate = currentDate;
    });

    const today = startOfDay(new Date());
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    let cursor = today;
    while (completedMap[formatLocalDate(cursor)]) {
      current += 1;
      cursor = new Date(cursor);
      cursor.setDate(cursor.getDate() - 1);
    }

    if (
      current === 0 &&
      completedMap[formatLocalDate(yesterday)] &&
      !completedMap[formatLocalDate(today)]
    ) {
      cursor = yesterday;
      while (completedMap[formatLocalDate(cursor)]) {
        current += 1;
        cursor = new Date(cursor);
        cursor.setDate(cursor.getDate() - 1);
      }
    }
  }

  return {
    current,
    best,
    activeDays: activeDates.length
  };
}

function renderWeekBars() {
  weekBars.innerHTML = "";
  const completedMap = getCompletedCountByDate();

  const labels = [
    t("weekDayShort1"),
    t("weekDayShort2"),
    t("weekDayShort3"),
    t("weekDayShort4"),
    t("weekDayShort5"),
    t("weekDayShort6"),
    t("weekDayShort7")
  ];

  const today = startOfDay(new Date());
  const currentDay = today.getDay();
  const mondayOffset = currentDay === 0 ? -6 : 1 - currentDay;
  const monday = new Date(today);
  monday.setDate(today.getDate() + mondayOffset);

  const values = [];

  for (let i = 0; i < 7; i += 1) {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    const key = formatLocalDate(date);
    values.push(completedMap[key] || 0);
  }

  const max = Math.max(...values, 1);

  values.forEach((value, index) => {
    const percent = Math.max((value / max) * 100, value > 0 ? 10 : 4);

    const item = document.createElement("div");
    item.className = "bar-item";
    item.innerHTML = `
      <div class="bar-track">
        <div class="bar-fill" style="height:${percent}%"></div>
      </div>
      <small>${labels[index]}</small>
      <span>${value}</span>
    `;
    weekBars.appendChild(item);
  });
}

function renderMonthBars() {
  monthBars.innerHTML = "";
  const completedMap = getCompletedCountByDate();
  const now = startOfDay(new Date());
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const buckets = [0, 0, 0, 0];

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day);
    const key = formatLocalDate(date);
    const count = completedMap[key] || 0;

    if (day <= 7) buckets[0] += count;
    else if (day <= 14) buckets[1] += count;
    else if (day <= 21) buckets[2] += count;
    else buckets[3] += count;
  }

  const labels = [
    t("monthWeek1"),
    t("monthWeek2"),
    t("monthWeek3"),
    t("monthWeek4")
  ];

  const max = Math.max(...buckets, 1);

  buckets.forEach((value, index) => {
    const percent = Math.max((value / max) * 100, value > 0 ? 10 : 4);

    const item = document.createElement("div");
    item.className = "bar-item";
    item.innerHTML = `
      <div class="bar-track">
        <div class="bar-fill" style="height:${percent}%"></div>
      </div>
      <small>${labels[index]}</small>
      <span>${value}</span>
    `;
    monthBars.appendChild(item);
  });
}

function renderCalendarModal() {
  calendarGrid.innerHTML = "";
  const completedMap = getCompletedCountByDate();
  const streakData = calculateStreakData();

  calendarCurrentStreak.textContent = streakData.current;
  calendarBestStreak.textContent = streakData.best;
  calendarActiveDays.textContent = streakData.activeDays;

  const today = startOfDay(new Date());

  for (let i = 29; i >= 0; i -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);

    const key = formatLocalDate(date);
    const completed = completedMap[key] || 0;

    let levelClass = "";
    if (completed >= 4) levelClass = "level-3";
    else if (completed >= 2) levelClass = "level-2";
    else if (completed >= 1) levelClass = "level-1";

    const dayBox = document.createElement("div");
    dayBox.className = `calendar-day ${levelClass}`;
    dayBox.innerHTML = `
      <strong>${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}</strong>
      <span>${completed > 0 ? `${completed} ${t("completedTasksText")}` : t("noDoneText")}</span>
    `;

    calendarGrid.appendChild(dayBox);
  }
}

function openCalendarModal() {
  renderCalendarModal();
  calendarModal.classList.remove("hidden");
}

function closeCalendarModal() {
  calendarModal.classList.add("hidden");
}

function initCookieBanner() {
  const accepted = localStorage.getItem(COOKIE_KEY);
  if (!accepted) {
    cookieBanner.classList.remove("hidden");
  }

  acceptCookiesBtn.addEventListener("click", () => {
    localStorage.setItem(COOKIE_KEY, "true");
    cookieBanner.classList.add("hidden");
  });
}

async function handleGoogleSignIn() {
  if (!isFirebaseConfigured || !auth || !provider) {
    alert("Firebase ще не налаштований. Спочатку встав свої ключі в firebase-config.js");
    return;
  }

  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    console.error("Google sign-in error:", error);
    alert("Помилка Google входу. Перевір Firebase setup.");
  }
}

async function handleSignOut() {
  if (!auth) return;

  try {
    await signOut(auth);
  } catch (error) {
    console.error("Sign out error:", error);
  }
}

function updateAuthUI(user) {
  currentUser = user;

  if (user) {
    guestView.classList.add("hidden");
    userView.classList.remove("hidden");

    userName.textContent = user.displayName || "Google User";
    userEmail.textContent = user.email || "";
    userAvatar.src = user.photoURL || "";
    userAvatar.alt = user.displayName || "User avatar";
  } else {
    guestView.classList.remove("hidden");
    userView.classList.add("hidden");

    userName.textContent = "User";
    userEmail.textContent = "";
    userAvatar.removeAttribute("src");
    userAvatar.alt = "User avatar";
  }

  updateSyncPromo();
}

function initAuth() {
  if (!isFirebaseConfigured || !auth) {
    console.log("Firebase not configured yet. Auth disabled.");
    updateSyncPromo();
    return;
  }

  onAuthStateChanged(auth, async (user) => {
    updateAuthUI(user);

    if (user) {
      const cloudTasks = await loadTasksFromCloud(user.uid);

      if (cloudTasks && cloudTasks.length > 0) {
        tasks = cloudTasks;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
      } else if (tasks.length > 0) {
        await saveTasksToCloud();
      } else {
        await saveTasksToCloud();
      }

      renderAll();
      return;
    }

    tasks = normalizeTasks(JSON.parse(localStorage.getItem(STORAGE_KEY)) || []);
    renderAll();
  });
}

function renderAll() {
  renderTasks();
  updateHeroStats();
  renderDonuts();
  renderWeekBars();
  renderMonthBars();
}

function initEvents() {
  taskForm.addEventListener("submit", addTask);
  filterSelect.addEventListener("change", renderTasks);

  languageSelect.addEventListener("change", (event) => {
    setLanguage(event.target.value);
  });

  document.querySelectorAll(".template-btn").forEach((button) => {
    button.addEventListener("click", async (event) => {
      const templateKey = event.currentTarget.dataset.template;
      await applyTemplate(templateKey);
    });
  });

  closeEditModalBtn.addEventListener("click", closeEditModal);
  editTaskForm.addEventListener("submit", saveEditedTask);

  document.querySelectorAll("[data-close-modal='true']").forEach((el) => {
    el.addEventListener("click", closeEditModal);
  });

  openCalendarBtn.addEventListener("click", openCalendarModal);
  openCalendarBtn.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openCalendarModal();
    }
  });

  closeCalendarModalBtn.addEventListener("click", closeCalendarModal);

  document.querySelectorAll("[data-close-calendar='true']").forEach((el) => {
    el.addEventListener("click", closeCalendarModal);
  });

  if (googleSignInBtn) {
    googleSignInBtn.addEventListener("click", handleGoogleSignIn);
  }

  if (signOutBtn) {
    signOutBtn.addEventListener("click", handleSignOut);
  }
}

function init() {
  initEvents();
  initCookieBanner();
  initAuth();
  setLanguage(currentLanguage);
  updateSyncPromo();
  renderAll();
}

init();