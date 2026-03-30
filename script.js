const TASKS_KEY = "taskManager_tasks_v2";
const HISTORY_KEY = "taskManager_history_v2";

const taskInput = document.getElementById("taskInput");
const taskDaySelect = document.getElementById("taskDaySelect");
const addTaskBtn = document.getElementById("addTaskBtn");
const taskList = document.getElementById("taskList");

const filterButtons = document.querySelectorAll(".filter-btn");
const dayFilterButtons = document.querySelectorAll(".day-filter-btn");
const tabButtons = document.querySelectorAll(".tab-btn");
const bottomNavButtons = document.querySelectorAll(".bottom-nav-btn");

const tasksSection = document.getElementById("tasksSection");
const chartsSection = document.getElementById("chartsSection");

const donutChartBox = document.getElementById("donutChartBox");
const barChartBox = document.getElementById("barChartBox");
const donutChart = document.getElementById("donutChart");
const barChart = document.getElementById("barChart");

const doneCount = document.getElementById("doneCount");
const progressCount = document.getElementById("progressCount");
const notDoneCount = document.getElementById("notDoneCount");
const chartPercent = document.getElementById("chartPercent");
const chartCenterLabel = document.getElementById("chartCenterLabel");

const toast = document.getElementById("toast");

let currentChart = "today";
let currentFilter = "all";
let currentDayFilter = "all";
let toastTimeout = null;

let tasks = JSON.parse(localStorage.getItem(TASKS_KEY)) || [];
let historyData = JSON.parse(localStorage.getItem(HISTORY_KEY)) || {};

function saveTasks() {
  localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
}

function saveHistory() {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(historyData));
}

function getDateKeyFromDate(date) {
  return date.toISOString().split("T")[0];
}

function getTodayKey() {
  return getDateKeyFromDate(new Date());
}

function getTomorrowKey() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return getDateKeyFromDate(date);
}

function getTaskDateKey(dayType) {
  if (dayType === "tomorrow") {
    return getTomorrowKey();
  }
  return getTodayKey();
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString("uk-UA");
}

function getDayLabel(dayType) {
  if (dayType === "tomorrow") return "На завтра";
  return "На сьогодні";
}

function getDayBadgeClass(dayType) {
  if (dayType === "tomorrow") return "badge-tomorrow";
  return "badge-today";
}

function ensureHistoryForDate(dateKey) {
  if (!historyData[dateKey]) {
    historyData[dateKey] = {
      done: 0,
      progress: 0,
      notDone: 0
    };
  }
}

function syncAllHistoryWithTasks() {
  historyData = {};

  tasks.forEach(task => {
    ensureHistoryForDate(task.date);

    if (task.status === "done") {
      historyData[task.date].done += 1;
    } else if (task.status === "progress") {
      historyData[task.date].progress += 1;
    } else {
      historyData[task.date].notDone += 1;
    }
  });

  saveHistory();
}

function getStatusText(status) {
  if (status === "done") return "Виконано";
  if (status === "progress") return "В процесі";
  return "Не виконано";
}

function getStatusBadgeClass(status) {
  if (status === "done") return "badge-done";
  if (status === "progress") return "badge-progress";
  return "badge-notdone";
}

function addTask() {
  const text = taskInput.value.trim();

  if (text === "") {
    alert("Введи назву задачі");
    return;
  }

  const selectedDay = taskDaySelect.value;

  const newTask = {
    id: Date.now(),
    text: text,
    status: "notdone",
    dayType: selectedDay,
    date: getTaskDateKey(selectedDay),
    editing: false
  };

  tasks.push(newTask);
  taskInput.value = "";

  saveTasks();
  syncAllHistoryWithTasks();
  renderTasks();
  renderCharts();
  checkAllTasksDoneToday();
}

function deleteTask(id) {
  tasks = tasks.filter(task => task.id !== id);
  saveTasks();
  syncAllHistoryWithTasks();
  renderTasks();
  renderCharts();
  checkAllTasksDoneToday();
}

function updateTaskStatus(id, newStatus) {
  tasks = tasks.map(task => {
    if (task.id === id) {
      return { ...task, status: newStatus };
    }
    return task;
  });

  saveTasks();
  syncAllHistoryWithTasks();
  renderTasks();
  renderCharts();
  checkAllTasksDoneToday();
}

function startEditTask(id) {
  tasks = tasks.map(task => {
    if (task.id === id) {
      return { ...task, editing: true };
    }
    return { ...task, editing: false };
  });

  saveTasks();
  renderTasks();
}

function cancelEditTask(id) {
  tasks = tasks.map(task => {
    if (task.id === id) {
      return { ...task, editing: false };
    }
    return task;
  });

  saveTasks();
  renderTasks();
}

function saveTaskText(id) {
  const input = document.querySelector(`[data-edit-id="${id}"]`);

  if (!input) return;

  const newText = input.value.trim();

  if (newText === "") {
    alert("Назва задачі не може бути пустою");
    return;
  }

  tasks = tasks.map(task => {
    if (task.id === id) {
      return { ...task, text: newText, editing: false };
    }
    return task;
  });

  saveTasks();
  renderTasks();
}

function getFilteredTasks() {
  let result = [...tasks];

  if (currentDayFilter !== "all") {
    result = result.filter(task => task.dayType === currentDayFilter);
  }

  if (currentFilter !== "all") {
    result = result.filter(task => task.status === currentFilter);
  }

  return result.reverse();
}

function renderTasks() {
  taskList.innerHTML = "";

  const filteredTasks = getFilteredTasks();

  if (filteredTasks.length === 0) {
    taskList.innerHTML = `<p class="empty-text">Немає задач для цього фільтра</p>`;
    return;
  }

  filteredTasks.forEach(task => {
    const taskItem = document.createElement("div");
    taskItem.className = "task-item";

    const taskTitleContent = task.editing
      ? `<input class="edit-input" data-edit-id="${task.id}" type="text" value="${task.text}" />`
      : `<div class="task-title">${task.text}</div>`;

    const actionButtons = task.editing
      ? `
        <button class="small-btn save-btn" data-save-id="${task.id}">Зберегти</button>
        <button class="small-btn" data-cancel-id="${task.id}">Скасувати</button>
      `
      : `
        <button class="small-btn" data-edit-btn-id="${task.id}">Редагувати</button>
        <button class="small-btn delete-btn" data-delete-id="${task.id}">Видалити</button>
      `;

    taskItem.innerHTML = `
      <div class="task-top">
        ${taskTitleContent}

        <div class="task-badges">
          <div class="task-badge ${getDayBadgeClass(task.dayType)}">${getDayLabel(task.dayType)}</div>
          <div class="task-badge ${getStatusBadgeClass(task.status)}">${getStatusText(task.status)}</div>
        </div>
      </div>

      <div class="task-bottom">
        <div class="task-left-controls">
          <select data-id="${task.id}" class="status-select">
            <option value="done" ${task.status === "done" ? "selected" : ""}>Виконано</option>
            <option value="progress" ${task.status === "progress" ? "selected" : ""}>В процесі</option>
            <option value="notdone" ${task.status === "notdone" ? "selected" : ""}>Не виконано</option>
          </select>

          <div class="task-buttons">
            ${actionButtons}
          </div>
        </div>

        <div class="task-date">${formatDate(task.date)}</div>
      </div>
    `;

    taskList.appendChild(taskItem);
  });

  document.querySelectorAll(".status-select").forEach(select => {
    select.addEventListener("change", function () {
      const taskId = Number(this.dataset.id);
      updateTaskStatus(taskId, this.value);
    });
  });

  document.querySelectorAll("[data-delete-id]").forEach(button => {
    button.addEventListener("click", function () {
      const taskId = Number(this.dataset.deleteId);
      deleteTask(taskId);
    });
  });

  document.querySelectorAll("[data-edit-btn-id]").forEach(button => {
    button.addEventListener("click", function () {
      const taskId = Number(this.dataset.editBtnId);
      startEditTask(taskId);
    });
  });

  document.querySelectorAll("[data-save-id]").forEach(button => {
    button.addEventListener("click", function () {
      const taskId = Number(this.dataset.saveId);
      saveTaskText(taskId);
    });
  });

  document.querySelectorAll("[data-cancel-id]").forEach(button => {
    button.addEventListener("click", function () {
      const taskId = Number(this.dataset.cancelId);
      cancelEditTask(taskId);
    });
  });

  document.querySelectorAll(".edit-input").forEach(input => {
    input.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        const taskId = Number(this.dataset.editId);
        saveTaskText(taskId);
      }
    });
  });
}

function renderDonutForDate(dateKey, centerLabelText) {
  ensureHistoryForDate(dateKey);

  const done = historyData[dateKey].done;
  const progress = historyData[dateKey].progress;
  const notDone = historyData[dateKey].notDone;

  doneCount.textContent = done;
  progressCount.textContent = progress;
  notDoneCount.textContent = notDone;
  chartCenterLabel.textContent = centerLabelText;

  const total = done + progress + notDone;

  if (total === 0) {
    donutChart.style.background = `conic-gradient(#2b2b2b 0deg 360deg)`;
    chartPercent.textContent = "0%";
    return;
  }

  const doneDeg = (done / total) * 360;
  const progressDeg = (progress / total) * 360;
  const notDoneDeg = (notDone / total) * 360;
  const percent = Math.round((done / total) * 100);

  chartPercent.textContent = `${percent}%`;

  donutChart.style.background = `
    conic-gradient(
      #22c55e 0deg ${doneDeg}deg,
      #3b82f6 ${doneDeg}deg ${doneDeg + progressDeg}deg,
      #ef4444 ${doneDeg + progressDeg}deg ${doneDeg + progressDeg + notDoneDeg}deg
    )
  `;
}

function getLast7Days() {
  const days = [];
  const today = new Date();

  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(today.getDate() - i);

    days.push({
      key: getDateKeyFromDate(date),
      label: date.toLocaleDateString("uk-UA", { weekday: "short" })
    });
  }

  return days;
}

function buildBarChart(dataArray) {
  barChart.innerHTML = "";

  let maxValue = 1;

  dataArray.forEach(item => {
    const total = item.done + item.notDone;
    if (total > maxValue) {
      maxValue = total;
    }
  });

  dataArray.forEach(item => {
    const doneHeight = item.done === 0 ? 6 : Math.max((item.done / maxValue) * 260, 12);
    const notDoneHeight = item.notDone === 0 ? 6 : Math.max((item.notDone / maxValue) * 260, 12);

    const group = document.createElement("div");
    group.className = "bar-group";

    group.innerHTML = `
      <div class="bars">
        <div class="bar bar-done" style="height: ${doneHeight}px" title="Виконано: ${item.done}"></div>
        <div class="bar bar-notdone" style="height: ${notDoneHeight}px" title="Не виконано: ${item.notDone}"></div>
      </div>
      <div class="bar-label">${item.label}</div>
    `;

    barChart.appendChild(group);
  });
}

function renderWeekChart() {
  const last7Days = getLast7Days();

  const data = last7Days.map(day => {
    const dayInfo = historyData[day.key] || { done: 0, progress: 0, notDone: 0 };

    return {
      label: day.label,
      done: dayInfo.done,
      notDone: dayInfo.progress + dayInfo.notDone
    };
  });

  buildBarChart(data);
}

function renderCharts() {
  if (currentChart === "today") {
    donutChartBox.classList.remove("hidden");
    barChartBox.classList.add("hidden");
    renderDonutForDate(getTodayKey(), "сьогодні");
    return;
  }

  if (currentChart === "tomorrow") {
    donutChartBox.classList.remove("hidden");
    barChartBox.classList.add("hidden");
    renderDonutForDate(getTomorrowKey(), "завтра");
    return;
  }

  donutChartBox.classList.add("hidden");
  barChartBox.classList.remove("hidden");
  renderWeekChart();
}

function showToast() {
  toast.classList.add("show");

  clearTimeout(toastTimeout);

  toastTimeout = setTimeout(() => {
    toast.classList.remove("show");
  }, 7000);
}

function checkAllTasksDoneToday() {
  const todayTasks = tasks.filter(task => task.dayType === "today");

  if (todayTasks.length === 0) {
    return;
  }

  const allDone = todayTasks.every(task => task.status === "done");
  const toastShownKey = `toastShown-${getTodayKey()}`;

  if (allDone) {
    const alreadyShown = localStorage.getItem(toastShownKey);

    if (!alreadyShown) {
      showToast();
      localStorage.setItem(toastShownKey, "true");
    }
  } else {
    localStorage.removeItem(toastShownKey);
  }
}

function switchMobileScreen(screenName) {
  if (window.innerWidth > 768) {
    return;
  }

  if (screenName === "tasks") {
    tasksSection.classList.add("active-screen");
    chartsSection.classList.remove("active-screen");
  }

  if (screenName === "charts") {
    chartsSection.classList.add("active-screen");
    tasksSection.classList.remove("active-screen");
  }

  bottomNavButtons.forEach(button => button.classList.remove("active"));
  document.querySelector(`[data-screen="${screenName}"]`).classList.add("active");
}

function handleResize() {
  if (window.innerWidth > 768) {
    tasksSection.classList.add("active-screen");
    chartsSection.classList.add("active-screen");
  } else {
    const activeButton = document.querySelector(".bottom-nav-btn.active");
    const activeScreen = activeButton ? activeButton.dataset.screen : "tasks";
    switchMobileScreen(activeScreen);
  }
}

filterButtons.forEach(button => {
  button.addEventListener("click", function () {
    filterButtons.forEach(btn => btn.classList.remove("active"));
    this.classList.add("active");
    currentFilter = this.dataset.filter;
    renderTasks();
  });
});

dayFilterButtons.forEach(button => {
  button.addEventListener("click", function () {
    dayFilterButtons.forEach(btn => btn.classList.remove("active"));
    this.classList.add("active");
    currentDayFilter = this.dataset.dayFilter;
    renderTasks();
  });
});

tabButtons.forEach(button => {
  button.addEventListener("click", function () {
    tabButtons.forEach(btn => btn.classList.remove("active"));
    this.classList.add("active");
    currentChart = this.dataset.chart;
    renderCharts();
  });
});

bottomNavButtons.forEach(button => {
  button.addEventListener("click", function () {
    switchMobileScreen(this.dataset.screen);
  });
});

addTaskBtn.addEventListener("click", addTask);

taskInput.addEventListener("keydown", function (event) {
  if (event.key === "Enter") {
    addTask();
  }
});

window.addEventListener("resize", handleResize);

syncAllHistoryWithTasks();
renderTasks();
renderCharts();
checkAllTasksDoneToday();
handleResize();