console.log("TaskFlow upgraded version loaded successfully!");

// ==========================================
// 1. GET HTML ELEMENTS
// ==========================================

const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const taskDescription = document.getElementById("taskDescription");
const taskPriority = document.getElementById("taskPriority");
const taskDueDate = document.getElementById("taskDueDate");

const searchInput = document.getElementById("searchInput");
const filterPriority = document.getElementById("filterPriority");
const filterStatus = document.getElementById("filterStatus");
const sortTasks = document.getElementById("sortTasks");

const todoList = document.getElementById("todoList");
const progressList = document.getElementById("progressList");
const doneList = document.getElementById("doneList");

const todoCount = document.getElementById("todoCount");
const progressCount = document.getElementById("progressCount");
const doneCount = document.getElementById("doneCount");

const totalTasks = document.getElementById("totalTasks");
const completedTasks = document.getElementById("completedTasks");
const pendingTasks = document.getElementById("pendingTasks");
const completionRate = document.getElementById("completionRate");

const progressBar = document.getElementById("progressBar");
const progressPercent = document.getElementById("progressPercent");
const productivityMessage = document.getElementById("productivityMessage");

const visibleTaskCount = document.getElementById("visibleTaskCount");

const editModal = document.getElementById("editModal");
const editForm = document.getElementById("editForm");
const editTaskName = document.getElementById("editTaskName");
const editTaskDescription = document.getElementById("editTaskDescription");
const editTaskPriority = document.getElementById("editTaskPriority");
const editTaskDueDate = document.getElementById("editTaskDueDate");

const cancelEditBtn = document.getElementById("cancelEditBtn");
const closeModalBtn = document.getElementById("closeModalBtn");

const themeToggle = document.getElementById("themeToggle");
const exportBtn = document.getElementById("exportBtn");
const importBtn = document.getElementById("importBtn");
const importFile = document.getElementById("importFile");

const toast = document.getElementById("toast");
const todayLabel = document.getElementById("todayLabel");

const columns = document.querySelectorAll(".column");

// ==========================================
// 2. APP DATA
// ==========================================

const STORAGE_KEY = "taskFlowTasks";
const THEME_KEY = "taskFlowTheme";
const STATUS_ORDER = ["todo", "progress", "done"];

let tasks = [];
let editingTaskId = null;
let draggedTaskId = null;
let toastTimeout;

// Default tasks are used only when there is no saved data.
const sampleTasks = [
    {
        id: "sample-1",
        name: "Complete Java assignment",
        description: "Finish the pending programming questions.",
        priority: "high",
        dueDate: "",
        status: "todo"
    },
    {
        id: "sample-2",
        name: "Prepare project presentation",
        description: "Organise slides and project details.",
        priority: "medium",
        dueDate: "",
        status: "todo"
    },
    {
        id: "sample-3",
        name: "Study data structures",
        description: "Revise arrays and linked lists.",
        priority: "high",
        dueDate: "",
        status: "progress"
    },
    {
        id: "sample-4",
        name: "Revise mathematics",
        description: "Practise important numerical questions.",
        priority: "medium",
        dueDate: "",
        status: "progress"
    },
    {
        id: "sample-5",
        name: "Submit lab record",
        description: "Check the record before submission.",
        priority: "low",
        dueDate: "",
        status: "done"
    },
    {
        id: "sample-6",
        name: "Complete HTML basics",
        description: "Revise the basic HTML structure.",
        priority: "low",
        dueDate: "",
        status: "done"
    }
];

// ==========================================
// 3. HELPER FUNCTIONS
// ==========================================

function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
        return window.crypto.randomUUID();
    }

    return "task-" + Date.now() + "-" + Math.random().toString(36).slice(2, 9);
}

function getTodayISO() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function formatDate(dateString) {
    if (!dateString) return "";

    const parts = dateString.split("-");

    if (parts.length !== 3) return dateString;

    const date = new Date(
        Number(parts[0]),
        Number(parts[1]) - 1,
        Number(parts[2])
    );

    if (Number.isNaN(date.getTime())) return dateString;

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function normalizeDueDate(value) {
    if (!value) return "";

    let cleaned = String(value).trim();

    cleaned = cleaned.replace(/^Due:\s*/i, "");

    if (!cleaned || /not specified/i.test(cleaned)) {
        return "";
    }

    // Already in YYYY-MM-DD format.
    if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
        const date = new Date(cleaned + "T00:00:00");

        if (!Number.isNaN(date.getTime())) {
            return cleaned;
        }
    }

    // Convert older date formats if possible.
    const parsed = new Date(cleaned);

    if (!Number.isNaN(parsed.getTime())) {
        const year = parsed.getFullYear();
        const month = String(parsed.getMonth() + 1).padStart(2, "0");
        const day = String(parsed.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    return "";
}

function normalizeTask(task) {
    const validStatuses = ["todo", "progress", "done"];
    const validPriorities = ["low", "medium", "high"];

    const name = String(task.name || task.title || "").trim();

    if (!name) return null;

    return {
        id: String(task.id || createId()),
        name: name.slice(0, 100),
        description: String(task.description || "").slice(0, 300),
        priority: validPriorities.includes(task.priority)
            ? task.priority
            : "medium",
        dueDate: normalizeDueDate(task.dueDate),
        status: validStatuses.includes(task.status)
            ? task.status
            : "todo",
        createdAt: task.createdAt || new Date().toISOString(),
        updatedAt: task.updatedAt || task.createdAt || new Date().toISOString()
    };
}

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimeout);

    toastTimeout = setTimeout(() => {
        toast.classList.remove("show");
    }, 2600);
}

// ==========================================
// 4. LOCAL STORAGE
// ==========================================

function saveTasks() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
        console.error("Could not save tasks:", error);
        showToast("Unable to save tasks. Check browser storage.");
    }
}

function loadTasks() {
    try {
        const savedTasks = localStorage.getItem(STORAGE_KEY);

        if (savedTasks !== null) {
            const parsedTasks = JSON.parse(savedTasks);

            if (!Array.isArray(parsedTasks)) {
                throw new Error("Saved task data is not an array.");
            }

            tasks = parsedTasks
                .map(normalizeTask)
                .filter(Boolean);
        } else {
            tasks = sampleTasks.map(normalizeTask).filter(Boolean);
            saveTasks();
        }
    } catch (error) {
        console.error("Could not load saved tasks:", error);

        tasks = sampleTasks.map(normalizeTask).filter(Boolean);
        saveTasks();

        showToast("Saved data could not be read. Sample tasks loaded.");
    }
}

// ==========================================
// 5. TASK CARD CREATION
// ==========================================

function createTaskCard(task) {
    const card = document.createElement("article");

    card.className = "task-card";
    card.draggable = true;
    card.dataset.id = task.id;

   const title = document.createElement("h4");
title.textContent = task.name;
title.title = "Double-click to edit task title";

    card.appendChild(title);

    if (task.description) {
        const description = document.createElement("p");
        description.className = "task-description";
        description.textContent = task.description;
        card.appendChild(description);
    }

    const meta = document.createElement("div");
    meta.className = "task-meta";

    const priority = document.createElement("span");
    priority.className = `priority priority-${task.priority}`;
    priority.textContent = task.priority;

    meta.appendChild(priority);

    const due = document.createElement("span");
    due.className = "due-date";

    if (task.dueDate) {
        const today = getTodayISO();

        due.textContent = formatDate(task.dueDate);

        if (task.status === "done") {
            due.classList.add("completed-date");
        } else if (task.dueDate < today) {
            due.textContent = "Overdue · " + formatDate(task.dueDate);
            due.classList.add("overdue");
        } else if (task.dueDate === today) {
            due.textContent = "Due today";
            due.classList.add("upcoming");
        } else {
            const difference = Math.round(
                (new Date(task.dueDate + "T00:00:00") -
                 new Date(today + "T00:00:00")) / 86400000
            );

            if (difference <= 3) {
                due.textContent = "Due soon · " + formatDate(task.dueDate);
                due.classList.add("upcoming");
            } else {
                due.textContent = formatDate(task.dueDate);
            }
        }
    } else {
        due.textContent = "No due date";
    }

    meta.appendChild(due);
    card.appendChild(meta);

    const statusSelect = document.createElement("select");
    statusSelect.className = "status-select";
    statusSelect.setAttribute("aria-label", "Change task status");

    const statusOptions = [
        { value: "todo", text: "To Do" },
        { value: "progress", text: "In Progress" },
        { value: "done", text: "Done" }
    ];

    statusOptions.forEach(optionData => {
        const option = document.createElement("option");
        option.value = optionData.value;
        option.textContent = optionData.text;
        statusSelect.appendChild(option);
    });

    statusSelect.value = task.status;
    card.appendChild(statusSelect);

    const actions = document.createElement("div");
    actions.className = "task-actions";

    // Move tasks left or right using buttons.
    const statusIndex = STATUS_ORDER.indexOf(task.status);

    const moveLeftButton = document.createElement("button");
    moveLeftButton.type = "button";
    moveLeftButton.className = "task-action move-left";
    moveLeftButton.dataset.action = "move-left";
    moveLeftButton.dataset.id = task.id;
    moveLeftButton.textContent = "← Move left";
    moveLeftButton.disabled = statusIndex === 0;
    moveLeftButton.title = statusIndex === 0
        ? "Already in the first column"
        : "Move to previous column";

    const moveRightButton = document.createElement("button");
    moveRightButton.type = "button";
    moveRightButton.className = "task-action move-right";
    moveRightButton.dataset.action = "move-right";
    moveRightButton.dataset.id = task.id;
    moveRightButton.textContent = "Move right →";
    moveRightButton.disabled = statusIndex === STATUS_ORDER.length - 1;
    moveRightButton.title = statusIndex === STATUS_ORDER.length - 1
        ? "Already in the last column"
        : "Move to next column";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "task-action edit";
    editButton.dataset.action = "edit";
    editButton.dataset.id = task.id;
    editButton.textContent = "✎ Edit";

    const duplicateButton = document.createElement("button");
    duplicateButton.type = "button";
    duplicateButton.className = "task-action duplicate";
    duplicateButton.dataset.action = "duplicate";
    duplicateButton.dataset.id = task.id;
    duplicateButton.textContent = "⧉ Copy";

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "task-action delete";
    deleteButton.dataset.action = "delete";
    deleteButton.dataset.id = task.id;
    deleteButton.textContent = "× Delete";

    actions.append(
        moveLeftButton,
        moveRightButton,
        editButton,
        duplicateButton,
        deleteButton
    );

    card.appendChild(actions);

    return card;
}

// ==========================================
// 6. SORTING AND FILTERING
// ==========================================

function getFilteredAndSortedTasks() {
    const searchTerm = searchInput.value.trim().toLowerCase();
    const selectedPriority = filterPriority.value;
    const selectedStatus = filterStatus.value;
    const sortValue = sortTasks.value;

    let result = tasks.filter(task => {
        const matchesSearch =
            task.name.toLowerCase().includes(searchTerm) ||
            task.description.toLowerCase().includes(searchTerm);

        const matchesPriority =
            selectedPriority === "all" ||
            task.priority === selectedPriority;

        const matchesStatus =
            selectedStatus === "all" ||
            task.status === selectedStatus;

        return matchesSearch && matchesPriority && matchesStatus;
    });

    const priorityOrder = {
        high: 3,
        medium: 2,
        low: 1
    };

    result.sort((a, b) => {
        if (sortValue === "newest") {
            return new Date(b.createdAt) - new Date(a.createdAt);
        }

        if (sortValue === "oldest") {
            return new Date(a.createdAt) - new Date(b.createdAt);
        }

        if (sortValue === "due") {
            if (!a.dueDate && !b.dueDate) return 0;
            if (!a.dueDate) return 1;
            if (!b.dueDate) return -1;
            return a.dueDate.localeCompare(b.dueDate);
        }

        if (sortValue === "priority-high") {
            return priorityOrder[b.priority] - priorityOrder[a.priority];
        }

        if (sortValue === "priority-low") {
            return priorityOrder[a.priority] - priorityOrder[b.priority];
        }

        return 0;
    });

    return result;
}

// ==========================================
// 7. RENDER BOARD
// ==========================================

function renderBoard() {
    todoList.innerHTML = "";
    progressList.innerHTML = "";
    doneList.innerHTML = "";

    const filteredTasks = getFilteredAndSortedTasks();

    const lists = {
        todo: todoList,
        progress: progressList,
        done: doneList
    };

    // Counts reflect cards currently visible after filtering.
    const visibleCounts = {
        todo: 0,
        progress: 0,
        done: 0
    };

    filteredTasks.forEach(task => {
        visibleCounts[task.status]++;
    });

    filteredTasks.forEach(task => {
        const card = createTaskCard(task);
        lists[task.status].appendChild(card);
    });

    const emptyMessages = {
        todo: "No tasks here yet.<br>Add a task or move one here.",
        progress: "Nothing in progress.<br>Move a task here when you start it.",
        done: "No completed tasks yet.<br>Finish a task to see it here."
    };

    Object.entries(lists).forEach(([status, list]) => {
        if (list.children.length === 0) {
            const empty = document.createElement("div");
            empty.className = "empty-state";
            empty.innerHTML = emptyMessages[status];
            list.appendChild(empty);
        }
    });

    todoCount.textContent = visibleCounts.todo;
    progressCount.textContent = visibleCounts.progress;
    doneCount.textContent = visibleCounts.done;

    visibleTaskCount.textContent =
        `${filteredTasks.length} of ${tasks.length} tasks`;

    updateDashboard();
}

// ==========================================
// 8. DASHBOARD AND PROGRESS
// ==========================================

function updateDashboard() {
    const total = tasks.length;
    const completed = tasks.filter(task => task.status === "done").length;
    const pending = total - completed;

    const rate = total === 0
        ? 0
        : Math.round((completed / total) * 100);

    totalTasks.textContent = total;
    completedTasks.textContent = completed;
    pendingTasks.textContent = pending;
    completionRate.textContent = rate + "%";

    progressPercent.textContent = rate + "%";
    progressBar.style.width = rate + "%";

    if (total === 0) {
        productivityMessage.textContent =
            "Add your first task to get started.";
    } else if (rate === 100) {
        productivityMessage.textContent =
            "Everything is complete. Excellent work!";
    } else if (rate >= 60) {
        productivityMessage.textContent =
            "Great progress! You're getting things done.";
    } else if (rate > 0) {
        productivityMessage.textContent =
            "You're making progress. Keep going!";
    } else {
        productivityMessage.textContent =
            "Pick a task and take the first step.";
    }
}

// ==========================================
// 9. ADD TASK
// ==========================================

taskForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const name = taskInput.value.trim();

    if (!name) {
        showToast("Please enter a task name.");
        taskInput.focus();
        return;
    }

    const newTask = {
        id: createId(),
        name: name,
        description: taskDescription.value.trim(),
        priority: taskPriority.value,
        dueDate: taskDueDate.value,
        status: "todo",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    tasks.push(newTask);

    saveTasks();
    renderBoard();

    taskForm.reset();
    taskPriority.value = "medium";
    taskInput.focus();

    showToast("Task added successfully!");
});

// ==========================================
// 10. EDIT TASK
// ==========================================

function openEditModal(taskId) {
    const task = tasks.find(item => item.id === taskId);

    if (!task) return;

    editingTaskId = taskId;

    editTaskName.value = task.name;
    editTaskDescription.value = task.description;
    editTaskPriority.value = task.priority;
    editTaskDueDate.value = task.dueDate;

    editModal.classList.add("open");
    editModal.setAttribute("aria-hidden", "false");

    editTaskName.focus();
}

function closeEditModal() {
    editModal.classList.remove("open");
    editModal.setAttribute("aria-hidden", "true");
    editingTaskId = null;
}

editForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const task = tasks.find(item => item.id === editingTaskId);

    if (!task) return;

    const newName = editTaskName.value.trim();

    if (!newName) {
        showToast("Task name cannot be empty.");
        return;
    }

    task.name = newName;
    task.description = editTaskDescription.value.trim();
    task.priority = editTaskPriority.value;
    task.dueDate = editTaskDueDate.value;
    task.updatedAt = new Date().toISOString();

    saveTasks();
    renderBoard();
    closeEditModal();

    showToast("Task updated successfully!");
});

cancelEditBtn.addEventListener("click", closeEditModal);
closeModalBtn.addEventListener("click", closeEditModal);

editModal.addEventListener("click", function(event) {
    if (event.target === editModal) {
        closeEditModal();
    }
});

document.addEventListener("keydown", function(event) {
    if (event.key === "Escape" && editModal.classList.contains("open")) {
        closeEditModal();
    }
});

// ==========================================
// 11. DELETE AND DUPLICATE TASKS
// ==========================================

function deleteTask(taskId) {
    const task = tasks.find(item => item.id === taskId);

    if (!task) return;

    const confirmed = window.confirm(
        `Are you sure you want to delete "${task.name}"?`
    );

    if (!confirmed) return;

    tasks = tasks.filter(item => item.id !== taskId);

    saveTasks();
    renderBoard();

    showToast("Task deleted.");
}

function duplicateTask(taskId) {
    const original = tasks.find(item => item.id === taskId);

    if (!original) return;

    const copy = {
        ...original,
        id: createId(),
        name: original.name + " (Copy)",
        status: "todo",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    tasks.push(copy);

    saveTasks();
    renderBoard();

    showToast("Task duplicated.");
}

// ==========================================
// 12. TASK BUTTONS AND STATUS CHANGES
// ==========================================

function moveTask(taskId, direction) {
    const task = tasks.find(item => item.id === taskId);
    if (!task) return;

    const currentIndex = STATUS_ORDER.indexOf(task.status);
    const nextIndex = currentIndex + direction;

    // Prevent moving beyond the first or last column.
    if (
        currentIndex < 0 ||
        nextIndex < 0 ||
        nextIndex >= STATUS_ORDER.length
    ) {
        return;
    }

    task.status = STATUS_ORDER[nextIndex];
    task.updatedAt = new Date().toISOString();

    saveTasks();
    renderBoard();

    showToast(
        `Task moved to ${
            task.status === "todo"
                ? "To Do"
                : task.status === "progress"
                    ? "In Progress"
                    : "Done"
        }.`
    );
}

// One board-level click listener handles every task-card button.
document.getElementById("board").addEventListener("click", function(event) {
    const button = event.target.closest("button[data-action][data-id]");

    if (!button) return;

    const taskId = button.dataset.id;
    const action = button.dataset.action;

    if (action === "edit") {
        openEditModal(taskId);
    } else if (action === "delete") {
        deleteTask(taskId);
    } else if (action === "duplicate") {
        duplicateTask(taskId);
    } else if (action === "move-left") {
        moveTask(taskId, -1);
    } else if (action === "move-right") {
        moveTask(taskId, 1);
    }
});
// ==========================================
// DOUBLE-CLICK TO EDIT TASK TITLE
// ==========================================

document.getElementById("board").addEventListener("dblclick", function(event) {
    const titleElement = event.target.closest(".task-card h4");

    if (!titleElement) return;

    const card = titleElement.closest(".task-card");
    if (!card) return;

    const task = tasks.find(item => item.id === card.dataset.id);
    if (!task) return;

    const newTitle = window.prompt(
        "Edit task title:",
        task.name
    );

    // User pressed Cancel.
    if (newTitle === null) return;

    const cleanedTitle = newTitle.trim();

    if (!cleanedTitle) {
        showToast("Task title cannot be empty.");
        return;
    }

    task.name = cleanedTitle.slice(0, 100);
    task.updatedAt = new Date().toISOString();

    saveTasks();
    renderBoard();

    showToast("Task title updated successfully!");
});
document.getElementById("board").addEventListener("change", function(event) {
    if (!event.target.classList.contains("status-select")) return;

    const card = event.target.closest(".task-card");

    if (!card) return;

    const task = tasks.find(item => item.id === card.dataset.id);

    if (!task) return;

    task.status = event.target.value;
    task.updatedAt = new Date().toISOString();

    saveTasks();
    renderBoard();

    showToast("Task status updated.");
});

// ==========================================
// 13. DRAG AND DROP
// ==========================================

document.getElementById("board").addEventListener("dragstart", function(event) {
    const card = event.target.closest(".task-card");

    if (!card) return;

    draggedTaskId = card.dataset.id;

    card.classList.add("dragging");

    if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", draggedTaskId);
    }
});

document.getElementById("board").addEventListener("dragend", function(event) {
    const card = event.target.closest(".task-card");

    if (card) {
        card.classList.remove("dragging");
    }

    columns.forEach(column => column.classList.remove("drag-over"));
    draggedTaskId = null;
});

columns.forEach(column => {
    column.addEventListener("dragover", function(event) {
        event.preventDefault();
        column.classList.add("drag-over");

        if (event.dataTransfer) {
            event.dataTransfer.dropEffect = "move";
        }
    });

    column.addEventListener("dragleave", function(event) {
        if (!column.contains(event.relatedTarget)) {
            column.classList.remove("drag-over");
        }
    });

    column.addEventListener("drop", function(event) {
        event.preventDefault();
        column.classList.remove("drag-over");

        const taskId =
            draggedTaskId ||
            (event.dataTransfer && event.dataTransfer.getData("text/plain"));

        const newStatus = column.dataset.status;
        const task = tasks.find(item => item.id === taskId);

        if (!task || !newStatus) return;

        if (task.status !== newStatus) {
            task.status = newStatus;
            task.updatedAt = new Date().toISOString();

            saveTasks();
            renderBoard();

            showToast("Task moved successfully.");
        }
    });
});

// ==========================================
// 14. SEARCH, FILTER AND SORT
// ==========================================

searchInput.addEventListener("input", renderBoard);
filterPriority.addEventListener("change", renderBoard);
filterStatus.addEventListener("change", renderBoard);
sortTasks.addEventListener("change", renderBoard);

// ==========================================
// 15. LIGHT AND DARK THEME
// ==========================================

function applyTheme(theme) {
    const selectedTheme = theme === "dark" ? "dark" : "light";

    document.body.dataset.theme = selectedTheme;

    themeToggle.textContent = selectedTheme === "dark" ? "☀️" : "🌙";

    themeToggle.title = selectedTheme === "dark"
        ? "Switch to light mode"
        : "Switch to dark mode";

    localStorage.setItem(THEME_KEY, selectedTheme);
}

function loadTheme() {
    const savedTheme = localStorage.getItem(THEME_KEY);
    applyTheme(savedTheme === "dark" ? "dark" : "light");
}

themeToggle.addEventListener("click", function() {
    const currentTheme = document.body.dataset.theme;
    const newTheme = currentTheme === "dark" ? "light" : "dark";

    applyTheme(newTheme);

    showToast(
        newTheme === "dark"
            ? "Dark mode enabled."
            : "Light mode enabled."
    );
});

// ==========================================
// 16. EXPORT TASKS TO JSON
// ==========================================

exportBtn.addEventListener("click", function() {
    const backup = {
        app: "TaskFlow",
        version: 1,
        exportedAt: new Date().toISOString(),
        tasks: tasks
    };

    const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "TaskFlow-backup.json";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    showToast("JSON backup downloaded.");
});

// ==========================================
// 17. IMPORT TASKS FROM JSON
// ==========================================

importBtn.addEventListener("click", function() {
    importFile.click();
});

importFile.addEventListener("change", function() {
    const file = importFile.files[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = function(event) {
        try {
            const importedData = JSON.parse(event.target.result);

            const importedTasks = Array.isArray(importedData)
                ? importedData
                : importedData.tasks;

            if (!Array.isArray(importedTasks)) {
                throw new Error("Invalid TaskFlow backup format.");
            }

            const cleanedTasks = importedTasks
                .map(normalizeTask)
                .filter(Boolean);

            if (cleanedTasks.length === 0 && importedTasks.length > 0) {
                throw new Error("No valid tasks were found in this file.");
            }

            const confirmed = window.confirm(
                `Import ${cleanedTasks.length} tasks? This will replace your current task list.`
            );

            if (!confirmed) {
                importFile.value = "";
                return;
            }

            tasks = cleanedTasks;

            saveTasks();
            renderBoard();

            showToast("Tasks imported successfully!");
        } catch (error) {
            console.error("Import error:", error);
            showToast("Invalid JSON file. Please select a TaskFlow backup.");
        }

        importFile.value = "";
    };

    reader.onerror = function() {
        showToast("Could not read the selected file.");
        importFile.value = "";
    };

    reader.readAsText(file);
});

// ==========================================
// 18. DATE AND INITIAL APP STARTUP
// ==========================================

function displayToday() {
    todayLabel.textContent = new Date().toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function initializeApp() {
    loadTheme();
    loadTasks();
    displayToday();
    renderBoard();

    console.log("TaskFlow is ready.");
}

initializeApp();