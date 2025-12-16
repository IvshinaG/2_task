const availableWidgets = [
  {
    id: "weather",
    title: "Погода",
    defaultSettings: { city: "Москва" },
    loadData: (settings) => new Promise((resolve, reject) => {
      setTimeout(() => {
        if (Math.random() < 0.2) reject(new Error(`Ошибка загрузки погоды для ${settings.city}`));
        else resolve(`Погода в ${settings.city}: солнечно ☀️, время ${new Date().toLocaleTimeString()}`);
      }, 1000);
    }),
    settingsFields: [
      { name: "city", label: "Город", type: "text" }
    ]
  },
  {
    id: "news",
    title: "Новости",
    defaultSettings: { region: "Россия" },
    loadData: (settings) => new Promise((resolve, reject) => {
      setTimeout(() => {
        if (Math.random() < 0.2) reject(new Error(`Ошибка загрузки новостей для ${settings.region}`));
        else resolve(`Новости региона ${settings.region} на ${new Date().toLocaleDateString()}`);
      }, 1200);
    }),
    settingsFields: [
      { name: "region", label: "Регион", type: "text" }
    ]
  },
  {
    id: "stocks",
    title: "Акции",
    defaultSettings: { currency: "RUB" },
    loadData: (settings) => new Promise((resolve, reject) => {
      setTimeout(() => {
        if (Math.random() < 0.2) reject(new Error(`Ошибка загрузки акций в ${settings.currency}`));
        else resolve(`Курс акций (${settings.currency}): ${Math.floor(Math.random()*1000)} ₽`);
      }, 800);
    }),
    settingsFields: [
      { name: "currency", label: "Валюта", type: "select", options: ["RUB", "USD", "EUR"] }
    ]
  },
  {
    id: "randomQuote",
    title: "Случайная цитата/факт",
    defaultSettings: {},
    loadData: () => fetch('https://api.quotable.io/random')
      .then(resp => resp.json())
      .then(data => `${data.content} — ${data.author}`),
    settingsFields: []
  },
  {
    id: "timer",
    title: "Таймер",
    defaultSettings: { workMinutes: 25, breakMinutes: 5 },
    loadData: () => Promise.resolve("Таймер готов к запуску"),
    settingsFields: [
      { name: "workMinutes", label: "Время работы (мин)", type: "number" },
      { name: "breakMinutes", label: "Время перерыва (мин)", type: "number" }
    ],
  },
  {
    id: "notes",
    title: "Заметки",
    defaultSettings: {},
    loadData: () => Promise.resolve("Заметки"),
    settingsFields: []
  }
];


let activeWidgets = []; // { id, settings }
const STORAGE_KEY = "dashboardWidgetsConfig";


function loadConfig() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        activeWidgets = parsed.map(item => {
          if (typeof item === "string") {
            const defSettings = availableWidgets.find(w => w.id === item)?.defaultSettings || {};
            return { id: item, settings: {...defSettings} };
          } else {
            return {
              id: item.id,
              settings: item.settings || (availableWidgets.find(w => w.id === item.id)?.defaultSettings || {})
            };
          }
        });
      }
    } catch {}
  }
}


function saveConfig() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(activeWidgets));
}


function renderAvailableWidgets() {
  const container = document.getElementById("availableWidgets");
  container.innerHTML = "";
  availableWidgets.forEach(widget => {
    if (!activeWidgets.find(w => w.id === widget.id)) {
      const btn = document.createElement("button");
      btn.textContent = widget.title;
      btn.className = "available-widget-button";
      btn.onclick = () => {
        addWidget(widget.id);
        saveConfig();
      };
      container.appendChild(btn);
    }
  });
}


function addWidget(id) {
  if (activeWidgets.find(w => w.id === id)) return;
  const defaultSettings = availableWidgets.find(w => w.id === id)?.defaultSettings || {};
  activeWidgets.push({ id, settings: {...defaultSettings} });
  renderDashboard();
  renderAvailableWidgets();
}


function removeWidget(id) {
  activeWidgets = activeWidgets.filter(w => w.id !== id);
  renderDashboard();
  renderAvailableWidgets();
  saveConfig();
}


function renderLoading(widgetEl) {
  const content = widgetEl.querySelector(".widget-content");
  content.innerHTML = `<div class="loading-indicator"><div class="spinner"></div></div>`;
}


function renderError(widgetEl, error, retryCallback) {
  const content = widgetEl.querySelector(".widget-content");
  content.innerHTML = `
    <div class="widget-error">
      <div>${error}</div>
      <button>Повторить</button>
    </div>
  `;
  content.querySelector("button").onclick = retryCallback;
}


// Drag & Drop
let draggedElement = null;
function dragStart(e) {
  draggedElement = e.currentTarget;
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData("text/plain", draggedElement.getAttribute("data-id"));
  draggedElement.classList.add("dragging");
}


function dragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
  const target = e.currentTarget;
  if (target && target !== draggedElement && target.classList.contains("widget")) {
    const container = target.parentNode;
    const draggedIndex = activeWidgets.findIndex(w => w.id === draggedElement.getAttribute("data-id"));
    const targetIndex = activeWidgets.findIndex(w => w.id === target.getAttribute("data-id"));
    if (draggedIndex < targetIndex) {
      container.insertBefore(draggedElement, target.nextSibling);
    } else {
      container.insertBefore(draggedElement, target);
    }
  }
}


function drop(e) {
  e.preventDefault();
  const container = document.getElementById("dashboardGrid");
  const newOrderIds = Array.from(container.children).map(child => child.getAttribute("data-id"));
  activeWidgets.sort((a, b) => newOrderIds.indexOf(a.id) - newOrderIds.indexOf(b.id));
  saveConfig();
}


function dragEnd(e) {
  if (draggedElement) {
    draggedElement.classList.remove("dragging");
    draggedElement = null;
  }
}


async function refreshWidget(id) {
  const item = activeWidgets.find(w => w.id === id);
  if (!item) return;
  const widgetEl = document.querySelector(`.widget[data-id="${id}"]`);
  if (!widgetEl) return;


  if (id === "randomQuote") {
    renderLoading(widgetEl);
    try {
      const data = await availableWidgets.find(w => w.id === id).loadData();
      const content = widgetEl.querySelector(".widget-content");
      content.textContent = data;
      const btnNext = document.createElement("button");
      btnNext.textContent = "Следующая";
      btnNext.style.marginTop = "8px";
      btnNext.onclick = () => refreshWidget(id);
      content.appendChild(btnNext);
    } catch(err) {
      renderError(widgetEl, err.message, () => refreshWidget(id));
    }
    return;
  }


  if (id === "timer" || id === "notes") {
    // Не обновляем через loadData, они имеют свои UI и логику
    return;
  }


  renderLoading(widgetEl);


  const widgetData = availableWidgets.find(w => w.id === id);
  if (!widgetData) return;


  try {
    const data = await widgetData.loadData(item.settings);
    const content = widgetEl.querySelector(".widget-content");
    content.textContent = data;
  } catch(error) {
    renderError(widgetEl, error.message, () => refreshWidget(id));
  }
}


function openSettingsModal(widgetId) {
  const modal = document.getElementById("settingsModal");
  const formFields = document.getElementById("settingsFields");
  formFields.innerHTML = "";
  const widget = availableWidgets.find(w => w.id === widgetId);
  const activeWidget = activeWidgets.find(w => w.id === widgetId);
  if (!widget || !activeWidget) return;


  widget.settingsFields.forEach(field => {
    const label = document.createElement("label");
    label.textContent = field.label;
    label.setAttribute("for", `setting_${field.name}`);


    let input;
    if (field.type === "select") {
      input = document.createElement("select");
      input.id = `setting_${field.name}`;
      field.options.forEach(opt => {
        const option = document.createElement("option");
        option.value = opt;
        option.textContent = opt;
        input.appendChild(option);
      });
      input.value = activeWidget.settings[field.name] || "";
    } else {
      input = document.createElement("input");
      input.type = field.type;
      input.id = `setting_${field.name}`;
      input.value = activeWidget.settings[field.name] || "";
    }
    formFields.appendChild(label);
    formFields.appendChild(input);
  });


  modal.hidden = false;


  const form = document.getElementById("settingsForm");
  form.onsubmit = e => {
    e.preventDefault();
    widget.settingsFields.forEach(field => {
      const input = document.getElementById(`setting_${field.name}`);
      activeWidget.settings[field.name] = input.value;
    });
    saveConfig();
    closeSettingsModal();
    renderDashboard();
  };


  document.getElementById("cancelSettingsBtn").onclick = () => {
    closeSettingsModal();
  };
}


function closeSettingsModal() {
  const modal = document.getElementById("settingsModal");
  modal.hidden = true;
}


function createWidgetElement(widgetData, widgetInstance) {
  const widgetEl = document.createElement("div");
  widgetEl.className = "widget";
  widgetEl.setAttribute("data-id", widgetData.id);
  widgetEl.setAttribute("draggable", "true");
  widgetEl.setAttribute("tabindex", "0");
  widgetEl.addEventListener("dragstart", dragStart);
  widgetEl.addEventListener("dragover", dragOver);
  widgetEl.addEventListener("drop", drop);
  widgetEl.addEventListener("dragend", dragEnd);


  const header = document.createElement("div");
  header.className = "widget-header";


  const title = document.createElement("span");
  title.className = "widget-title";
  title.textContent = widgetData.title;


  const buttons = document.createElement("div");
  buttons.className = "widget-buttons";


  const refreshBtn = document.createElement("button");
  refreshBtn.innerHTML = "&#x21bb;";
  refreshBtn.title = "Обновить";
  refreshBtn.onclick = () => refreshWidget(widgetData.id);


  const removeBtn = document.createElement("button");
  removeBtn.innerHTML = "&#x2716;";
  removeBtn.title = "Удалить";
  removeBtn.onclick = () => {
    removeWidget(widgetData.id);
    saveConfig();
  };


  const settingsBtn = document.createElement("button");
  settingsBtn.innerHTML = "&#9881;";
  settingsBtn.title = "Настройки";
  settingsBtn.onclick = () => openSettingsModal(widgetData.id);


  buttons.appendChild(refreshBtn);
  if(widgetData.settingsFields.length > 0) buttons.appendChild(settingsBtn);
  buttons.appendChild(removeBtn);


  header.appendChild(title);
  header.appendChild(buttons);


  const content = document.createElement("div");
  content.className = "widget-content";


  widgetEl.appendChild(header);
  widgetEl.appendChild(content);


  if (widgetData.id === "randomQuote") {
    // Кнопка Следующая добавляется в refreshWidget, поэтому вызываем refresh
    refreshWidget(widgetData.id);
  }
  else if (widgetData.id === "timer") {
    content.textContent = "";
    const status = document.createElement("div");
    status.className = "timer-status";
    status.textContent = "Готов к запуску";
    content.appendChild(status);


    let timerInterval = null;
    let remainingSeconds = 0;
    let isWorkTime = true;
    let isRunning = false;


    function updateStatus() {
      const phase = isWorkTime ? "Работа" : "Перерыв";
      const mins = Math.floor(remainingSeconds / 60);
      const secs = remainingSeconds % 60;
      status.textContent = `${phase}: ${mins.toString().padStart(2,"0")}:${secs.toString().padStart(2,"0")}`;
    }


    function tick() {
      if (remainingSeconds > 0) {
        remainingSeconds--;
        updateStatus();
      } else {
        clearInterval(timerInterval);
        isRunning = false;
        alert(`Сессия ${isWorkTime ? "работы" : "перерыва"} завершена!`);
        isWorkTime = !isWorkTime;
        remainingSeconds = (isWorkTime ? widgetInstance.settings.workMinutes : widgetInstance.settings.breakMinutes) * 60;
        updateStatus();
      }
    }


    const startBtn = document.createElement("button");
    startBtn.textContent = "Старт";
    startBtn.onclick = () => {
      if (!isRunning) {
        isRunning = true;
        if (remainingSeconds <=0) {
          remainingSeconds = (isWorkTime ? widgetInstance.settings.workMinutes : widgetInstance.settings.breakMinutes) * 60;
        }
        updateStatus();
        timerInterval = setInterval(tick, 1000);
      }
    };


    const pauseBtn = document.createElement("button");
    pauseBtn.textContent = "Пауза";
    pauseBtn.onclick = () => {
      if (isRunning) {
        clearInterval(timerInterval);
        isRunning = false;
      }
    };


    const resetBtn = document.createElement("button");
    resetBtn.textContent = "Сброс";
    resetBtn.onclick = () => {
      clearInterval(timerInterval);
      isRunning = false;
      isWorkTime = true;
      remainingSeconds = widgetInstance.settings.workMinutes * 60;
      updateStatus();
    };


    const controlDiv = document.createElement("div");
    controlDiv.className = "timer-controls";
    controlDiv.style.marginTop = "8px";
    controlDiv.appendChild(startBtn);
    controlDiv.appendChild(pauseBtn);
    controlDiv.appendChild(resetBtn);


    content.appendChild(controlDiv);


    remainingSeconds = widgetInstance.settings.workMinutes * 60;
    updateStatus();
  }
  else if (widgetData.id === "notes") {
    content.textContent = "";
    const notesKey = "notesWidgetData";


    let notes = JSON.parse(localStorage.getItem(notesKey) || "[]");


    const textarea = document.createElement("textarea");
    textarea.style.width = "100%";
    textarea.style.minHeight = "80px";
    textarea.placeholder = "Введите заметку здесь...";
    content.appendChild(textarea);


    const addBtn = document.createElement("button");
    addBtn.textContent = "Добавить заметку";
    addBtn.style.marginTop = "8px";
    content.appendChild(addBtn);


    const notesList = document.createElement("ul");
    notesList.style.paddingLeft = "20px";
    notesList.style.marginTop = "10px";
    content.appendChild(notesList);


    function renderNotes() {
      notesList.innerHTML = "";
      notes.forEach((note, index) => {
        const li = document.createElement("li");
        li.textContent = note;
        const delBtn = document.createElement("button");
        delBtn.textContent = "Удалить";
        delBtn.style.marginLeft = "10px";
        delBtn.onclick = () => {
          notes.splice(index, 1);
          localStorage.setItem(notesKey, JSON.stringify(notes));
          renderNotes();
        };
        li.appendChild(delBtn);
        notesList.appendChild(li);
      });
    }


    addBtn.onclick = () => {
      const val = textarea.value.trim();
      if (val.length > 0) {
        notes.push(val);
        textarea.value = "";
        localStorage.setItem(notesKey, JSON.stringify(notes));
        renderNotes();
      }
    };


    renderNotes();
  }


  return widgetEl;
}


function renderDashboard() {
  const container = document.getElementById("dashboardGrid");
  container.innerHTML = "";
  activeWidgets.forEach(item => {
    const widgetData = availableWidgets.find(w => w.id === item.id);
    if (!widgetData) return;
    const widgetEl = createWidgetElement(widgetData, item);
    container.appendChild(widgetEl);
  });
}


// Экспорт / импорт конфигурации
function exportConfig() {
  const dataStr = JSON.stringify(activeWidgets, null, 2);
  const blob = new Blob([dataStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "dashboard-config.json";
  a.click();
  URL.revokeObjectURL(url);
}


function importConfig(file) {
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const imported = JSON.parse(e.target.result);
      if (Array.isArray(imported)) {
        activeWidgets = imported.map(item => {
          if (typeof item === "string") {
            const defSettings = availableWidgets.find(w => w.id === item)?.defaultSettings || {};
            return { id: item, settings: {...defSettings} };
          } else {
            return {
              id: item.id,
              settings: item.settings || (availableWidgets.find(w => w.id === item.id)?.defaultSettings || {})
            };
          }
        });
        saveConfig();
        renderAvailableWidgets();
        renderDashboard();
        alert("Конфигурация успешно импортирована.");
      } else {
        alert("Неверный формат файла.");
      }
    } catch (ex) {
      alert("Ошибка при чтении файла: " + ex.message);
    }
  };
  reader.readAsText(file);
}


document.getElementById("exportBtn").onclick = exportConfig;
document.getElementById("importBtn").onclick = () => {
  document.getElementById("importInput").click();
};
document.getElementById("importInput").addEventListener("change", (e) => {
  if (e.target.files.length > 0) {
    importConfig(e.target.files[0]);
    e.target.value = "";
  }
});


// Инициализация
loadConfig();
renderAvailableWidgets();
renderDashboard();
closeSettingsModal();  // Добавлено для скрытия модального окна при загрузке
