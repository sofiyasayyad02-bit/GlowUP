(() => {
    "use strict";

    const KEYS = {
        theme: "glowup.theme",
        tasks: "glowup.tasks",
        habits: "glowup.habits",
        goals: "glowup.goals",
        moods: "glowup.moods",
        focus: "glowup.focusSessions",
        profile: "glowup.profile"
    };
    const today = toISODate(new Date());
    const moodDetails = {
        great: { emoji: "😊", label: "Great", message: "There’s joy in this moment. Let yourself feel it." },
        good: { emoji: "🙂", label: "Good", message: "A good day can be made of simple, quiet things." },
        okay: { emoji: "😐", label: "Okay", message: "You don’t have to feel any particular way. Okay is enough." },
        low: { emoji: "😔", label: "Low", message: "Be gentle with yourself. You deserve care on the hard days, too." },
        rough: { emoji: "😣", label: "Rough", message: "You’re allowed to take this one moment at a time." }
    };

    function toISODate(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, (character) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]);
    }

    function readStore(key, fallback) {
        let raw;
        try {
            raw = localStorage.getItem(key);
        } catch (error) {
            console.error(`Unable to read GlowUp storage key "${key}".`, error);
            showToast("Your browser blocked local storage. Changes may not be saved.", true);
            return fallback;
        }
        if (raw === null) return fallback;
        try {
            return JSON.parse(raw);
        } catch (error) {
            console.error(`GlowUp storage key "${key}" contains invalid JSON.`, error);
            showToast("Saved data could not be read. You can export or clear browser data in settings.", true);
            return fallback;
        }
    }

    function writeStore(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (error) {
            console.error(`Unable to save GlowUp storage key "${key}".`, error);
            showToast("Could not save your changes. Check your browser storage settings.", true);
            return false;
        }
    }

    function readArray(key) {
        const value = readStore(key, []);
        return Array.isArray(value) ? value : [];
    }

    function createId() {
        if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
        return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    }

    function showToast(message, isError) {
        const region = document.getElementById("appToastRegion");
        if (!region) return;
        const toast = document.createElement("div");
        toast.className = `app-toast${isError ? " is-error" : ""}`;
        toast.setAttribute("role", isError ? "alert" : "status");
        toast.textContent = message;
        region.appendChild(toast);
        window.setTimeout(() => toast.remove(), 4200);
    }

    function formatDate(dateString, options) {
        const date = new Date(`${dateString}T12:00:00`);
        if (Number.isNaN(date.getTime())) return "";
        return new Intl.DateTimeFormat(undefined, options || { month: "short", day: "numeric" }).format(date);
    }

    function applyTheme(theme) {
        const selected = theme === "night" ? "night" : "day";
        document.documentElement.dataset.theme = selected;
        const themeColor = document.querySelector('meta[name="theme-color"]');
        if (themeColor) themeColor.content = selected === "night" ? "#21161c" : "#f5e6d8";
        const button = document.getElementById("themeToggle");
        if (button) {
            const isNight = selected === "night";
            button.setAttribute("aria-label", `Switch to ${isNight ? "day" : "night"} mode`);
            button.innerHTML = `<i class="bi ${isNight ? "bi-sun-fill" : "bi-moon-stars-fill"} theme-toggle-icon" aria-hidden="true"></i><span class="theme-toggle-label">${isNight ? "Day mode" : "Night mode"}</span>`;
        }
        document.querySelectorAll("[data-theme-choice]").forEach((choice) => {
            const active = choice.dataset.themeChoice === selected;
            choice.classList.toggle("active", active);
            choice.setAttribute("aria-pressed", String(active));
        });
        if (window.Chart && Chart.instances) {
            Object.values(Chart.instances).forEach((chart) => {
                chart.options.scales.x.ticks.color = getComputedStyle(document.documentElement).getPropertyValue("--muted").trim();
                chart.options.scales.y.ticks.color = getComputedStyle(document.documentElement).getPropertyValue("--muted").trim();
                chart.options.scales.x.grid.color = getComputedStyle(document.documentElement).getPropertyValue("--border").trim();
                chart.options.scales.y.grid.color = getComputedStyle(document.documentElement).getPropertyValue("--border").trim();
                chart.update("none");
            });
        }
    }

    function initializeTheme() {
        const savedTheme = readStore(KEYS.theme, "day");
        applyTheme(savedTheme);
        const button = document.getElementById("themeToggle");
        if (button) {
            button.addEventListener("click", () => {
                document.body.classList.add("theme-transition");
                const nextTheme = document.documentElement.dataset.theme === "night" ? "day" : "night";
                applyTheme(nextTheme);
                writeStore(KEYS.theme, nextTheme);
                window.setTimeout(() => document.body.classList.remove("theme-transition"), 350);
            });
        }
        document.querySelectorAll("[data-theme-choice]").forEach((choice) => {
            choice.addEventListener("click", () => {
                const nextTheme = choice.dataset.themeChoice === "night" ? "night" : "day";
                applyTheme(nextTheme);
                writeStore(KEYS.theme, nextTheme);
            });
        });
    }

    function initializeShared() {
        document.querySelectorAll("[data-current-year]").forEach((element) => {
            element.textContent = String(new Date().getFullYear());
        });
        const profile = readStore(KEYS.profile, {});
        const name = profile && typeof profile.name === "string" ? profile.name.trim() : "";
        document.querySelectorAll("[data-user-name]").forEach((element) => {
            element.textContent = name || "friend";
        });
    }

    function setEmptyState(container, icon, title, message, actionHref, actionLabel) {
        if (!container) return;
        const action = actionHref ? `<a class="btn-soft" href="${actionHref}">${escapeHTML(actionLabel || "Get started")} <i class="bi bi-arrow-right"></i></a>` : "";
        container.innerHTML = `<div class="empty-state"><span class="empty-icon"><i class="bi ${icon}" aria-hidden="true"></i></span><h3>${escapeHTML(title)}</h3><p>${escapeHTML(message)}</p>${action}</div>`;
    }

    function initializeHome() {
        const tasks = readArray(KEYS.tasks);
        const habits = readArray(KEYS.habits);
        const goals = readArray(KEYS.goals);
        const completedTasks = tasks.filter((task) => task.completed).length;
        const habitCheckins = habits.reduce((total, habit) => total + (Array.isArray(habit.checks) ? habit.checks.length : 0), 0);
        const activeGoals = goals.filter((goal) => Number(goal.progress) < 100).length;
        const values = {
            homeTaskCount: completedTasks,
            homeHabitStreak: habitCheckins,
            homeHabitCount: habits.length,
            homeGoalCount: activeGoals
        };
        Object.entries(values).forEach(([id, value]) => {
            const element = document.getElementById(id);
            if (element) element.textContent = String(value);
        });
    }

    function getCalendarWeekDates() {
        const profile = readStore(KEYS.profile, {});
        const weekStartsOn = profile && profile.weekStart === "sunday" ? 0 : 1;
        const start = new Date();
        start.setHours(12, 0, 0, 0);
        const daysSinceStart = (start.getDay() - weekStartsOn + 7) % 7;
        start.setDate(start.getDate() - daysSinceStart);
        return Array.from({ length: 7 }, (_, index) => {
            const date = new Date(start);
            date.setDate(start.getDate() + index);
            return toISODate(date);
        });
    }

    function getRecentDates(days) {
        return Array.from({ length: days }, (_, index) => {
            const date = new Date();
            date.setHours(12, 0, 0, 0);
            date.setDate(date.getDate() - (days - index - 1));
            return toISODate(date);
        });
    }

    function initializeDashboard() {
        const tasks = readArray(KEYS.tasks);
        const habits = readArray(KEYS.habits);
        const goals = readArray(KEYS.goals);
        const todayTasks = tasks.filter((task) => task.date === today);
        const completedToday = todayTasks.filter((task) => task.completed).length;
        const totalToday = todayTasks.length;
        const progress = totalToday ? Math.round((completedToday / totalToday) * 100) : 0;
        const todayLabel = formatDate(today, { weekday: "long", month: "long", day: "numeric" });

        document.getElementById("dashboardDateGreeting").textContent = `It’s ${todayLabel}. A fresh day is another chance to show up for yourself.`;
        document.getElementById("dashScheduleDate").textContent = todayLabel;
        document.getElementById("dashTaskTotal").textContent = String(totalToday);
        document.getElementById("dashTaskComplete").textContent = String(completedToday);
        document.getElementById("dashHabitTotal").textContent = String(habits.length);
        document.getElementById("dashGoalTotal").textContent = String(goals.filter((goal) => Number(goal.progress) < 100).length);
        document.getElementById("dailyProgressValue").textContent = `${progress}%`;
        document.getElementById("dailyProgressCircle").style.background = `conic-gradient(var(--burgundy) ${progress}%, color-mix(in srgb, var(--rose) 14%, var(--surface)) ${progress}%)`;
        document.getElementById("dailyProgressCircle").setAttribute("aria-label", `${progress} percent of today's tasks completed`);
        document.getElementById("dailyProgressCaption").textContent = progress === 100 && totalToday ? "Look at you go!" : (progress ? "You’re making progress" : "A fresh start");
        document.getElementById("dailyProgressMessage").textContent = totalToday ? "Every step counts, however small." : "Add a task when you’re ready.";
        document.getElementById("dailyTaskRatio").textContent = `${completedToday} / ${totalToday}`;
        const bar = document.getElementById("dailyProgressBar");
        bar.style.width = `${progress}%`;
        bar.setAttribute("aria-valuenow", String(progress));

        const schedule = document.getElementById("dashScheduleList");
        if (!todayTasks.length) {
            setEmptyState(schedule, "bi-calendar2-heart", "A day with room to grow", "Add a task to start shaping today.", "planner.html", "Open your planner");
        } else {
            schedule.innerHTML = [...todayTasks].sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99")).map((task) => `
                <div class="schedule-item">
                    <span class="schedule-time">${task.time ? escapeHTML(formatDateTime(task.time)) : "Anytime"}</span>
                    <span class="schedule-item-main"><strong>${escapeHTML(task.title)}</strong><small>${escapeHTML(task.description || (task.priority ? `${task.priority} priority` : "A little thing for today"))}</small></span>
                    <button class="schedule-check${task.completed ? " is-done" : ""}" type="button" data-schedule-task="${escapeHTML(task.id)}" aria-label="${task.completed ? "Mark as not done" : "Mark as done"}: ${escapeHTML(task.title)}"><i class="bi bi-check-lg"></i></button>
                </div>`).join("");
            schedule.querySelectorAll("[data-schedule-task]").forEach((button) => {
                button.addEventListener("click", () => toggleTask(button.dataset.scheduleTask));
            });
        }
        renderRecentActivities(tasks, habits, goals);
        renderProductivityChart(tasks);

        const coachForm = document.getElementById("coachForm");
        coachForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            await requestCoachSuggestion();
        });
    }

    function formatDateTime(time) {
        const [hour, minute] = time.split(":").map(Number);
        if (!Number.isInteger(hour) || !Number.isInteger(minute)) return time;
        return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(2000, 0, 1, hour, minute));
    }

    function renderProductivityChart(tasks) {
        const canvas = document.getElementById("weeklyProductivityChart");
        if (!canvas || !window.Chart) return;
        const labels = getCalendarWeekDates();
        const data = labels.map((date) => tasks.filter((task) => task.completed && task.completedAt && task.completedAt.slice(0, 10) === date).length);
        const muted = getComputedStyle(document.documentElement).getPropertyValue("--muted").trim();
        const border = getComputedStyle(document.documentElement).getPropertyValue("--border").trim();
        new Chart(canvas, {
            type: "bar",
            data: {
                labels: labels.map((date) => formatDate(date, { weekday: "short" })),
                datasets: [{ data, backgroundColor: "rgba(188, 104, 127, .75)", hoverBackgroundColor: "#70263D", borderRadius: 7, maxBarThickness: 30 }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false }, tooltip: { displayColors: false } },
                scales: {
                    x: { grid: { display: false }, ticks: { color: muted, font: { family: "DM Sans", size: 10 } } },
                    y: { beginAtZero: true, ticks: { precision: 0, color: muted, font: { family: "DM Sans", size: 9 } }, grid: { color: border } }
                }
            }
        });
    }

    function renderRecentActivities(tasks, habits, goals) {
        const container = document.getElementById("recentActivities");
        const activities = [];
        tasks.filter((task) => task.completed && task.completedAt).forEach((task) => activities.push({
            date: task.completedAt,
            icon: "bi-check2-circle",
            title: `Completed “${task.title}”`,
            note: formatDate(task.completedAt.slice(0, 10))
        }));
        habits.forEach((habit) => (habit.checks || []).forEach((date) => activities.push({
            date: `${date}T12:00:00`,
            icon: "bi-arrow-repeat",
            title: `Checked in: ${habit.title}`,
            note: formatDate(date)
        })));
        goals.filter((goal) => Number(goal.progress) >= 100).forEach((goal) => activities.push({
            date: goal.completedAt || goal.updatedAt || goal.createdAt || "",
            icon: "bi-stars",
            title: `Celebrated “${goal.title}”`,
            note: formatDate((goal.completedAt || goal.updatedAt || goal.createdAt || "").slice(0, 10))
        }));
        activities.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
        if (!activities.length) {
            setEmptyState(container, "bi-stars", "Your story starts here", "Your completed tasks and habit check-ins will appear here.", null);
            return;
        }
        container.innerHTML = activities.slice(0, 5).map((activity) => `<div class="activity-item"><span class="activity-icon"><i class="bi ${activity.icon}"></i></span><span><strong>${escapeHTML(activity.title)}</strong><small>${escapeHTML(activity.note || "A little progress")}</small></span></div>`).join("");
    }

    async function requestCoachSuggestion() {
        const input = document.getElementById("coachQuestion");
        const status = document.getElementById("coachStatus");
        const button = document.querySelector("#coachForm button[type='submit']");
        const question = input.value.trim();
        if (!question) {
            input.focus();
            showToast("Add a question for your coach first.", true);
            return;
        }
        button.disabled = true;
        status.textContent = "Connecting to your secure coach service…";
        try {
            const tasks = readArray(KEYS.tasks);
            const habits = readArray(KEYS.habits);
            const goals = readArray(KEYS.goals);
            // The same-origin backend owns Gemini credentials and returns a { reply } payload.
            const response = await fetch("/api/coach", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    message: question,
                    context: {
                        todayTasks: tasks.filter((task) => task.date === today).map((task) => ({ title: task.title, completed: Boolean(task.completed), time: task.time || "" })),
                        habits: habits.map((habit) => habit.title),
                        activeGoals: goals.filter((goal) => Number(goal.progress) < 100).map((goal) => ({ title: goal.title, progress: Number(goal.progress) || 0 }))
                    }
                })
            });
            if (!response.ok) throw new Error(`Coach service returned ${response.status}.`);
            const payload = await response.json();
            if (!payload || typeof payload.reply !== "string" || !payload.reply.trim()) throw new Error("Coach service returned no suggestion.");
            status.textContent = payload.reply.trim();
        } catch (error) {
            console.error("GlowUp coach request failed.", error);
            status.textContent = "The secure coach service isn’t connected. No suggestion was generated. Please try again when the backend is available.";
            showToast("Coach service unavailable. No AI response was generated.", true);
        } finally {
            button.disabled = false;
        }
    }

    function toggleTask(taskId) {
        const tasks = readArray(KEYS.tasks);
        const task = tasks.find((item) => item.id === taskId);
        if (!task) return;
        task.completed = !task.completed;
        task.completedAt = task.completed ? new Date().toISOString() : "";
        if (writeStore(KEYS.tasks, tasks)) window.location.reload();
    }

    function initializePlanner() {
        const dateLabel = formatDate(today, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
        document.getElementById("plannerTodayDate").textContent = `Today is ${dateLabel}. Add the things that matter, leave room to breathe.`;
        document.getElementById("plannerDayName").textContent = formatDate(today, { weekday: "long", month: "short", day: "numeric" });
        const dateInput = document.getElementById("taskDate");
        dateInput.value = today;
        let activeFilter = "all";
        const form = document.getElementById("taskForm");
        const list = document.getElementById("plannerTaskList");

        function renderTasks() {
            const tasks = readArray(KEYS.tasks);
            const todayTasks = tasks.filter((task) => task.date === today);
            const complete = todayTasks.filter((task) => task.completed).length;
            const percent = todayTasks.length ? Math.round(complete / todayTasks.length * 100) : 0;
            document.getElementById("plannerProgressPercent").textContent = `${percent}%`;
            document.getElementById("plannerProgressBar").style.width = `${percent}%`;
            document.getElementById("plannerProgressBar").setAttribute("aria-valuenow", String(percent));
            document.getElementById("plannerProgressText").textContent = todayTasks.length ? `${complete} of ${todayTasks.length} tasks done. Every little win counts.` : "Your first little win is waiting.";
            let visible = [...tasks];
            if (activeFilter === "pending") visible = visible.filter((task) => !task.completed);
            if (activeFilter === "completed") visible = visible.filter((task) => task.completed);
            if (activeFilter === "high") visible = visible.filter((task) => task.priority === "high");
            visible.sort((a, b) => `${a.date || ""} ${a.time || "99:99"}`.localeCompare(`${b.date || ""} ${b.time || "99:99"}`));
            document.getElementById("plannerVisibleCount").textContent = `${visible.length} ${visible.length === 1 ? "task" : "tasks"}`;
            if (!visible.length) {
                setEmptyState(list, "bi-calendar2-heart", activeFilter === "all" ? "Nothing on your list yet" : "No tasks match this view", activeFilter === "all" ? "Add one small thing you’d like to make space for." : "Try another filter, or add a new task.", null);
                return;
            }
            list.innerHTML = visible.map((task) => `
                <article class="surface-card task-card${task.completed ? " is-complete" : ""}">
                    <button class="task-toggle${task.completed ? " is-complete" : ""}" type="button" data-task-action="toggle" data-task-id="${escapeHTML(task.id)}" aria-label="${task.completed ? "Mark pending" : "Mark completed"}: ${escapeHTML(task.title)}"><i class="bi bi-check-lg"></i></button>
                    <div class="task-card-content"><div class="task-card-title-row"><h3 class="task-card-title">${escapeHTML(task.title)}</h3><span class="priority-badge ${escapeHTML(task.priority || "medium")}">${escapeHTML(task.priority || "medium")}</span></div>
                    ${task.description ? `<p class="task-description">${escapeHTML(task.description)}</p>` : ""}
                    <div class="task-card-meta"><span><i class="bi bi-calendar3"></i>${escapeHTML(formatDate(task.date))}</span>${task.time ? `<span><i class="bi bi-clock"></i>${escapeHTML(formatDateTime(task.time))}</span>` : ""}</div></div>
                    <div class="task-card-actions"><button class="task-action" type="button" data-task-action="edit" data-task-id="${escapeHTML(task.id)}" aria-label="Edit ${escapeHTML(task.title)}"><i class="bi bi-pencil"></i></button><button class="task-action" type="button" data-task-action="delete" data-task-id="${escapeHTML(task.id)}" aria-label="Delete ${escapeHTML(task.title)}"><i class="bi bi-trash3"></i></button></div>
                </article>`).join("");
        }

        function resetForm() {
            form.reset();
            document.getElementById("taskEditId").value = "";
            dateInput.value = today;
            document.getElementById("taskFormHeading").textContent = "Add a task";
            document.getElementById("taskSubmitButton").innerHTML = '<i class="bi bi-plus-lg"></i> Add task';
            document.getElementById("taskCancelEdit").classList.add("d-none");
        }

        form.addEventListener("submit", (event) => {
            event.preventDefault();
            const title = document.getElementById("taskTitle").value.trim();
            const date = dateInput.value;
            if (!title || !date) {
                showToast("Add a task name and date to save your task.", true);
                return;
            }
            const tasks = readArray(KEYS.tasks);
            const editId = document.getElementById("taskEditId").value;
            const details = {
                title,
                description: document.getElementById("taskDescription").value.trim(),
                date,
                time: document.getElementById("taskTime").value,
                priority: document.getElementById("taskPriority").value,
                updatedAt: new Date().toISOString()
            };
            if (editId) {
                const task = tasks.find((item) => item.id === editId);
                if (!task) {
                    showToast("That task could not be found. Refresh and try again.", true);
                    return;
                }
                Object.assign(task, details);
            } else {
                tasks.push({ id: createId(), ...details, completed: false, completedAt: "", createdAt: new Date().toISOString() });
            }
            if (writeStore(KEYS.tasks, tasks)) {
                showToast(editId ? "Your task has been updated." : "Task added. You’ve got this.");
                resetForm();
                renderTasks();
            }
        });

        document.getElementById("taskCancelEdit").addEventListener("click", resetForm);
        document.querySelectorAll("[data-task-filter]").forEach((button) => {
            button.addEventListener("click", () => {
                activeFilter = button.dataset.taskFilter;
                document.querySelectorAll("[data-task-filter]").forEach((item) => item.classList.toggle("active", item === button));
                renderTasks();
            });
        });
        list.addEventListener("click", (event) => {
            const button = event.target.closest("[data-task-action]");
            if (!button) return;
            const action = button.dataset.taskAction;
            const taskId = button.dataset.taskId;
            const tasks = readArray(KEYS.tasks);
            const task = tasks.find((item) => item.id === taskId);
            if (!task) return;
            if (action === "toggle") {
                task.completed = !task.completed;
                task.completedAt = task.completed ? new Date().toISOString() : "";
            } else if (action === "delete") {
                if (!window.confirm(`Delete “${task.title}”?`)) return;
                const remaining = tasks.filter((item) => item.id !== taskId);
                if (writeStore(KEYS.tasks, remaining)) showToast("Task deleted.");
                renderTasks();
                return;
            } else if (action === "edit") {
                document.getElementById("taskEditId").value = task.id;
                document.getElementById("taskTitle").value = task.title;
                document.getElementById("taskDescription").value = task.description || "";
                dateInput.value = task.date || today;
                document.getElementById("taskTime").value = task.time || "";
                document.getElementById("taskPriority").value = task.priority || "medium";
                document.getElementById("taskFormHeading").textContent = "Edit task";
                document.getElementById("taskSubmitButton").innerHTML = '<i class="bi bi-check2"></i> Save changes';
                document.getElementById("taskCancelEdit").classList.remove("d-none");
                document.getElementById("taskTitle").focus();
                return;
            }
            if (writeStore(KEYS.tasks, tasks)) {
                showToast(task.completed ? "Task complete. Nice work." : "Task marked as pending.");
                renderTasks();
            }
        });
        renderTasks();
    }

    function getStreak(checks) {
        const dates = new Set(Array.isArray(checks) ? checks : []);
        let date = new Date();
        date.setHours(12, 0, 0, 0);
        let streak = 0;
        if (!dates.has(toISODate(date))) date.setDate(date.getDate() - 1);
        while (dates.has(toISODate(date))) {
            streak += 1;
            date.setDate(date.getDate() - 1);
        }
        return streak;
    }

    function initializeHabits() {
        document.getElementById("habitTodayDate").textContent = formatDate(today, { weekday: "short", month: "short", day: "numeric" });
        const list = document.getElementById("habitList");

        function renderHabits() {
            const habits = readArray(KEYS.habits);
            const allChecks = habits.reduce((total, habit) => total + (Array.isArray(habit.checks) ? habit.checks.length : 0), 0);
            const doneToday = habits.filter((habit) => Array.isArray(habit.checks) && habit.checks.includes(today)).length;
            const bestStreak = habits.reduce((best, habit) => Math.max(best, getStreak(habit.checks)), 0);
            const weekDates = getCalendarWeekDates();
            const weekCheckins = habits.reduce((total, habit) => total + (habit.checks || []).filter((date) => weekDates.includes(date)).length, 0);
            const totalPossible = habits.length * 7;
            document.getElementById("habitTotal").textContent = String(habits.length);
            document.getElementById("habitDoneToday").textContent = String(doneToday);
            document.getElementById("habitBestStreak").textContent = String(bestStreak);
            document.getElementById("habitWeekPercent").textContent = `${totalPossible ? Math.round(weekCheckins / totalPossible * 100) : 0}%`;
            document.getElementById("habitTodayCount").textContent = `${doneToday} of ${habits.length}`;
            if (!habits.length) {
                setEmptyState(list, "bi-flower1", "Nothing to track just yet", "Add a gentle ritual you’d like to make space for.", null);
            } else {
                list.innerHTML = habits.map((habit) => {
                    const checked = Array.isArray(habit.checks) && habit.checks.includes(today);
                    return `<article class="habit-item" data-habit-id="${escapeHTML(habit.id)}"><span class="habit-item-icon"><i class="bi ${escapeHTML(habit.icon || "bi-stars")}"></i></span><span class="habit-item-main"><strong>${escapeHTML(habit.title)}</strong><small><span class="habit-streak"><i class="bi bi-fire"></i> ${getStreak(habit.checks)} day streak</span></small></span><button type="button" class="habit-check-button${checked ? " is-done" : ""}" data-habit-action="toggle" aria-label="${checked ? "Undo" : "Check off"} ${escapeHTML(habit.title)}"><i class="bi bi-check-lg"></i></button><button type="button" class="habit-remove" data-habit-action="delete" aria-label="Delete ${escapeHTML(habit.title)}"><i class="bi bi-trash3"></i></button></article>`;
                }).join("");
            }
            renderHabitWeek(habits, weekDates);
        }

        document.getElementById("habitForm").addEventListener("submit", (event) => {
            event.preventDefault();
            const input = document.getElementById("habitName");
            const title = input.value.trim();
            if (!title) return;
            const habits = readArray(KEYS.habits);
            habits.push({ id: createId(), title, icon: document.getElementById("habitIcon").value, checks: [], createdAt: new Date().toISOString() });
            if (writeStore(KEYS.habits, habits)) {
                input.value = "";
                showToast("Habit added. May it grow at your pace.");
                renderHabits();
            }
        });
        list.addEventListener("click", (event) => {
            const button = event.target.closest("[data-habit-action]");
            if (!button) return;
            const habitId = button.closest("[data-habit-id]").dataset.habitId;
            const habits = readArray(KEYS.habits);
            const habit = habits.find((item) => item.id === habitId);
            if (!habit) return;
            if (button.dataset.habitAction === "delete") {
                if (!window.confirm(`Delete the habit “${habit.title}” and its check-in history?`)) return;
                if (writeStore(KEYS.habits, habits.filter((item) => item.id !== habitId))) {
                    showToast("Habit and its check-in history deleted.");
                    renderHabits();
                }
                return;
            }
            if (!Array.isArray(habit.checks)) habit.checks = [];
            habit.checks = habit.checks.includes(today) ? habit.checks.filter((date) => date !== today) : [...habit.checks, today];
            if (writeStore(KEYS.habits, habits)) {
                showToast(habit.checks.includes(today) ? "Habit check-in saved." : "Today’s check-in undone.");
                renderHabits();
            }
        });
        renderHabits();
    }

    function renderHabitWeek(habits, dates) {
        const container = document.getElementById("habitWeekChart");
        if (!container) return;
        const counts = dates.map((date) => habits.reduce((count, habit) => count + (Array.isArray(habit.checks) && habit.checks.includes(date) ? 1 : 0), 0));
        const max = Math.max(1, habits.length);
        container.innerHTML = dates.map((date, index) => {
            const height = habits.length ? Math.max(4, counts[index] / max * 95) : 4;
            return `<div class="habit-day-column"><span class="habit-day-bar-track"><span class="habit-day-bar" style="height:${height}px" title="${counts[index]} check-ins"></span></span><small>${escapeHTML(formatDate(date, { weekday: "short" }))}</small></div>`;
        }).join("");
    }

    function initializeGoals() {
        const form = document.getElementById("goalForm");
        const list = document.getElementById("goalList");
        const progressInput = document.getElementById("goalProgress");
        let activeFilter = "all";
        progressInput.addEventListener("input", () => {
            document.getElementById("goalProgressOutput").value = `${progressInput.value}%`;
            document.getElementById("goalProgressOutput").textContent = `${progressInput.value}%`;
        });

        function renderGoals() {
            const goals = readArray(KEYS.goals);
            const active = goals.filter((goal) => Number(goal.progress) < 100).length;
            document.getElementById("goalTotal").textContent = String(goals.length);
            document.getElementById("goalInProgress").textContent = String(active);
            document.getElementById("goalCompleted").textContent = String(goals.length - active);
            document.getElementById("goalActiveCount").textContent = `${active} ${active === 1 ? "dream" : "dreams"} in progress`;
            let visible = goals;
            if (activeFilter !== "all") visible = goals.filter((goal) => goal.type === activeFilter);
            if (!visible.length) {
                setEmptyState(list, "bi-bullseye", activeFilter === "all" ? "Your next dream can start here" : `No ${activeFilter}-term goals yet`, "Add a goal and give it a first small step.", null);
                return;
            }
            list.innerHTML = visible.map((goal) => {
                const progress = Math.max(0, Math.min(100, Number(goal.progress) || 0));
                const complete = progress >= 100;
                return `<article class="surface-card goal-card${complete ? " goal-card-complete" : ""}" data-goal-id="${escapeHTML(goal.id)}"><div class="goal-card-top"><span class="goal-card-icon"><i class="bi ${complete ? "bi-trophy" : "bi-stars"}"></i></span><div class="goal-card-main"><h3>${escapeHTML(goal.title)}</h3><div class="goal-card-meta"><span>${goal.type === "long" ? "Long-term" : "Short-term"}</span>${goal.deadline ? `<span><i class="bi bi-calendar3"></i> ${escapeHTML(formatDate(goal.deadline))}</span>` : ""}${complete ? "<span>Celebrated</span>" : ""}</div></div><div class="goal-card-actions"><button type="button" data-goal-action="edit" aria-label="Edit ${escapeHTML(goal.title)}"><i class="bi bi-pencil"></i></button><button type="button" data-goal-action="delete" aria-label="Delete ${escapeHTML(goal.title)}"><i class="bi bi-trash3"></i></button></div></div><div class="goal-progress-heading"><span>${complete ? "Look what you did" : "Your progress"}</span><strong>${progress}%</strong></div><div class="progress"><div class="progress-bar" role="progressbar" style="width:${progress}%" aria-valuenow="${progress}" aria-valuemin="0" aria-valuemax="100"></div></div>${!complete ? `<button type="button" class="btn-soft mt-3" data-goal-action="step"><i class="bi bi-plus-lg"></i> Add a little progress</button>` : ""}</article>`;
            }).join("");
        }

        function resetGoalForm() {
            form.reset();
            document.getElementById("goalEditId").value = "";
            progressInput.value = "0";
            document.getElementById("goalProgressOutput").value = "0%";
            document.getElementById("goalProgressOutput").textContent = "0%";
            document.getElementById("goalFormHeading").textContent = "Plant a new goal";
            document.getElementById("goalSubmitButton").innerHTML = '<i class="bi bi-plus-lg"></i> Save goal';
            document.getElementById("goalCancelEdit").classList.add("d-none");
        }

        form.addEventListener("submit", (event) => {
            event.preventDefault();
            const title = document.getElementById("goalTitle").value.trim();
            if (!title) return;
            const goals = readArray(KEYS.goals);
            const editId = document.getElementById("goalEditId").value;
            const progress = Number(progressInput.value);
            const data = { title, type: document.getElementById("goalType").value, deadline: document.getElementById("goalDeadline").value, progress, updatedAt: new Date().toISOString() };
            if (editId) {
                const goal = goals.find((item) => item.id === editId);
                if (!goal) {
                    showToast("That goal could not be found. Refresh and try again.", true);
                    return;
                }
                Object.assign(goal, data, { completedAt: progress >= 100 ? (goal.completedAt || new Date().toISOString()) : "" });
            } else {
                goals.push({ id: createId(), ...data, completedAt: progress >= 100 ? new Date().toISOString() : "", createdAt: new Date().toISOString() });
            }
            if (writeStore(KEYS.goals, goals)) {
                showToast(editId ? "Your goal has been updated." : "A new dream is growing.");
                resetGoalForm();
                renderGoals();
            }
        });
        document.getElementById("goalCancelEdit").addEventListener("click", resetGoalForm);
        document.querySelectorAll("[data-goal-filter]").forEach((button) => button.addEventListener("click", () => {
            activeFilter = button.dataset.goalFilter;
            document.querySelectorAll("[data-goal-filter]").forEach((item) => item.classList.toggle("active", item === button));
            renderGoals();
        }));
        list.addEventListener("click", (event) => {
            const button = event.target.closest("[data-goal-action]");
            if (!button) return;
            const goalId = button.closest("[data-goal-id]").dataset.goalId;
            const goals = readArray(KEYS.goals);
            const goal = goals.find((item) => item.id === goalId);
            if (!goal) return;
            if (button.dataset.goalAction === "delete") {
                if (!window.confirm(`Delete the goal “${goal.title}”?`)) return;
                if (writeStore(KEYS.goals, goals.filter((item) => item.id !== goalId))) {
                    showToast("Goal deleted.");
                    renderGoals();
                }
            } else if (button.dataset.goalAction === "edit") {
                document.getElementById("goalEditId").value = goal.id;
                document.getElementById("goalTitle").value = goal.title;
                document.getElementById("goalType").value = goal.type || "short";
                document.getElementById("goalDeadline").value = goal.deadline || "";
                progressInput.value = String(Math.max(0, Math.min(100, Number(goal.progress) || 0)));
                document.getElementById("goalProgressOutput").value = `${progressInput.value}%`;
                document.getElementById("goalProgressOutput").textContent = `${progressInput.value}%`;
                document.getElementById("goalFormHeading").textContent = "Nurture your goal";
                document.getElementById("goalSubmitButton").innerHTML = '<i class="bi bi-check2"></i> Save changes';
                document.getElementById("goalCancelEdit").classList.remove("d-none");
                document.getElementById("goalTitle").focus();
            } else if (button.dataset.goalAction === "step") {
                goal.progress = Math.min(100, (Number(goal.progress) || 0) + 10);
                goal.updatedAt = new Date().toISOString();
                if (goal.progress >= 100) goal.completedAt = new Date().toISOString();
                if (writeStore(KEYS.goals, goals)) {
                    showToast(goal.progress >= 100 ? "Goal complete. Celebrate this moment!" : "Progress saved. Every step counts.");
                    renderGoals();
                }
            }
        });
        renderGoals();
    }

    function initializeMood() {
        document.getElementById("moodTodayDate").textContent = formatDate(today, { weekday: "short", month: "short", day: "numeric" });
        const form = document.getElementById("moodForm");
        form.addEventListener("submit", (event) => {
            event.preventDefault();
            const selection = form.querySelector('input[name="mood"]:checked');
            if (!selection || !moodDetails[selection.value]) {
                showToast("Choose the mood that feels closest today.", true);
                return;
            }
            const moods = readArray(KEYS.moods);
            const entry = { date: today, mood: selection.value, note: document.getElementById("moodJournal").value.trim(), updatedAt: new Date().toISOString() };
            const existingIndex = moods.findIndex((item) => item.date === today);
            if (existingIndex >= 0) moods[existingIndex] = entry;
            else moods.push(entry);
            if (writeStore(KEYS.moods, moods)) {
                showToast(existingIndex >= 0 ? "Today’s check-in has been updated." : "Check-in saved. Thank you for showing up.");
                renderMoodHistory();
            }
        });
        renderMoodHistory();
    }

    function renderMoodHistory() {
        const moods = readArray(KEYS.moods).sort((a, b) => b.date.localeCompare(a.date));
        const currentMonthEntries = moods.filter((entry) => entry.date && entry.date.slice(0, 7) === today.slice(0, 7));
        const latest = moods[0];
        const details = latest && moodDetails[latest.mood];
        document.getElementById("moodEntryCount").textContent = `${currentMonthEntries.length} ${currentMonthEntries.length === 1 ? "check-in" : "check-ins"}`;
        const moodCounts = currentMonthEntries.reduce((counts, entry) => {
            if (moodDetails[entry.mood]) counts[entry.mood] = (counts[entry.mood] || 0) + 1;
            return counts;
        }, {});
        const commonMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0];
        document.getElementById("moodMostCommon").textContent = commonMood ? moodDetails[commonMood[0]].label : "—";
        if (details) {
            document.getElementById("latestMoodEmoji").textContent = details.emoji;
            document.getElementById("latestMoodTitle").textContent = `You felt ${details.label.toLowerCase()}.`;
            document.getElementById("latestMoodMessage").textContent = details.message;
        }
        const todayEntry = moods.find((entry) => entry.date === today);
        if (todayEntry) {
            const radio = document.querySelector(`input[name="mood"][value="${todayEntry.mood}"]`);
            if (radio) radio.checked = true;
            document.getElementById("moodJournal").value = todayEntry.note || "";
        }
        renderMoodCalendar(moods);
        renderJournalEntries(moods);
    }

    function renderMoodCalendar(moods) {
        const container = document.getElementById("moodCalendar");
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();
        const profile = readStore(KEYS.profile, {});
        const weekStartsOn = profile && profile.weekStart === "sunday" ? 0 : 1;
        const firstWeekday = (new Date(year, month, 1).getDay() - weekStartsOn + 7) % 7;
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const byDate = new Map(moods.map((entry) => [entry.date, entry]));
        const headings = weekStartsOn === 0 ? ["S", "M", "T", "W", "T", "F", "S"] : ["M", "T", "W", "T", "F", "S", "S"];
        const pieces = headings.map((day) => `<span class="mood-calendar-heading">${day}</span>`);
        for (let index = 0; index < firstWeekday; index += 1) pieces.push('<span class="mood-calendar-day is-empty" aria-hidden="true"></span>');
        for (let day = 1; day <= daysInMonth; day += 1) {
            const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const entry = byDate.get(date);
            const mood = entry && moodDetails[entry.mood];
            const classes = ["mood-calendar-day"];
            if (entry) classes.push("has-mood");
            if (date === today) classes.push("is-today");
            pieces.push(`<span class="${classes.join(" ")}" ${mood ? `title="${escapeHTML(`${mood.label}: ${date}`)}"` : ""}>${mood ? mood.emoji : day}</span>`);
        }
        container.innerHTML = pieces.join("");
    }

    function renderJournalEntries(moods) {
        const container = document.getElementById("moodJournalHistory");
        const entries = moods.filter((entry) => entry.note && moodDetails[entry.mood]).slice(0, 7);
        if (!entries.length) {
            setEmptyState(container, "bi-journal-heart", "Your notes will find a home here", "Add a few words to a mood check-in. They’re saved on this device.", null);
            return;
        }
        container.innerHTML = entries.map((entry) => `<article class="journal-entry"><span class="journal-entry-emoji">${moodDetails[entry.mood].emoji}</span><p>${escapeHTML(entry.note)}</p><time datetime="${escapeHTML(entry.date)}">${escapeHTML(formatDate(entry.date, { month: "short", day: "numeric" }))}</time></article>`).join("");
    }

    function initializeFocus() {
        let mode = "focus";
        let focusDuration = 25 * 60;
        let duration = focusDuration;
        let remaining = duration;
        let endAt = 0;
        let timerId = 0;
        let running = false;
        const display = document.getElementById("focusTimer");
        const label = document.getElementById("focusTimerLabel");
        const status = document.getElementById("focusTimerStatus");
        const startButton = document.getElementById("focusStart");
        const ring = document.getElementById("focusRing");

        function renderClock() {
            const minutes = Math.floor(remaining / 60);
            const seconds = remaining % 60;
            display.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
            const elapsed = duration ? 1 - remaining / duration : 0;
            const degrees = Math.max(0, Math.min(100, elapsed * 100));
            ring.style.background = `conic-gradient(var(--burgundy) ${degrees}%, color-mix(in srgb, var(--blush) 20%, var(--surface)) ${degrees}%)`;
            document.title = `${display.textContent} — ${mode === "focus" ? "Focus" : "Break"} | GlowUp`;
        }

        function stopTimer() {
            window.clearInterval(timerId);
            timerId = 0;
            running = false;
            startButton.innerHTML = '<i class="bi bi-play-fill"></i> Start focus';
        }

        function completeTimer() {
            stopTimer();
            remaining = 0;
            renderClock();
            if (mode === "focus") {
                const sessions = readArray(KEYS.focus);
                sessions.push({ id: createId(), date: today, minutes: Math.round(duration / 60), task: document.getElementById("focusTask").value.trim(), completedAt: new Date().toISOString() });
                if (writeStore(KEYS.focus, sessions)) showToast("Focus session complete. Take a gentle break.");
                status.textContent = "Focus session complete. Let yourself take a break.";
                updateFocusStats();
            } else {
                status.textContent = "Break complete. You can begin again when you’re ready.";
                showToast("Break complete. Ready when you are.");
            }
        }

        function tick() {
            remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
            renderClock();
            if (remaining <= 0) completeTimer();
        }

        function resetTimer() {
            stopTimer();
            remaining = duration;
            status.textContent = "Ready when you are.";
            renderClock();
        }

        startButton.addEventListener("click", () => {
            if (running) {
                remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
                stopTimer();
                status.textContent = "Paused. Your progress is saved for this visit.";
                renderClock();
                return;
            }
            if (remaining <= 0) remaining = duration;
            running = true;
            endAt = Date.now() + remaining * 1000;
            startButton.innerHTML = '<i class="bi bi-pause-fill"></i> Pause';
            status.textContent = mode === "focus" ? "You’re in focus time. One thing at a time." : "Rest is part of the rhythm.";
            timerId = window.setInterval(tick, 250);
        });
        document.getElementById("focusReset").addEventListener("click", resetTimer);

        document.querySelectorAll("[data-focus-mode]").forEach((button) => button.addEventListener("click", () => {
            if (running) {
                showToast("Pause or finish this timer before changing modes.", true);
                return;
            }
            mode = button.dataset.focusMode;
            document.querySelectorAll("[data-focus-mode]").forEach((item) => item.classList.toggle("active", item === button));
            document.querySelectorAll("[data-focus-minutes]").forEach((item) => item.disabled = mode === "break");
            duration = mode === "focus" ? focusDuration : 5 * 60;
            remaining = duration;
            label.textContent = mode === "focus" ? "TIME TO FOCUS" : "A MOMENT TO REST";
            startButton.innerHTML = `<i class="bi bi-play-fill"></i> Start ${mode}`;
            status.textContent = mode === "focus" ? "Ready when you are." : "A five-minute break, just for you.";
            renderClock();
        }));
        document.querySelectorAll("[data-focus-minutes]").forEach((button) => button.addEventListener("click", () => {
            if (mode !== "focus" || running) return;
            focusDuration = Number(button.dataset.focusMinutes) * 60;
            duration = focusDuration;
            remaining = duration;
            document.querySelectorAll("[data-focus-minutes]").forEach((item) => item.classList.toggle("active", item === button));
            renderClock();
        }));
        updateFocusStats();
        renderClock();
        window.addEventListener("beforeunload", () => window.clearInterval(timerId), { once: true });

        function updateFocusStats() {
            const sessions = readArray(KEYS.focus).filter((session) => session.date === today);
            document.getElementById("focusSessionCount").textContent = String(sessions.length);
            document.getElementById("focusMinutesToday").textContent = `${sessions.reduce((sum, session) => sum + (Number(session.minutes) || 0), 0)} min`;
        }
    }

    function initializeAnalytics() {
        let range = 7;
        document.querySelectorAll("[data-analytics-range]").forEach((button) => button.addEventListener("click", () => {
            range = button.dataset.analyticsRange === "month" ? 30 : 7;
            document.querySelectorAll("[data-analytics-range]").forEach((item) => item.classList.toggle("active", item === button));
            renderAnalytics(range);
        }));
        renderAnalytics(range);
    }

    function renderAnalytics(days) {
        const tasks = readArray(KEYS.tasks);
        const habits = readArray(KEYS.habits);
        const goals = readArray(KEYS.goals);
        const sessions = readArray(KEYS.focus);
        const dates = getRecentDates(days);
        const isInRange = (value) => value && dates.includes(value.slice(0, 10));
        const completedTasks = tasks.filter((task) => task.completed && isInRange(task.completedAt));
        const habitCheckins = habits.reduce((count, habit) => count + (Array.isArray(habit.checks) ? habit.checks.filter(isInRange).length : 0), 0);
        const focusSessions = sessions.filter((session) => isInRange(session.completedAt));
        document.getElementById("analyticsTasksDone").textContent = String(completedTasks.length);
        document.getElementById("analyticsHabitDone").textContent = String(habitCheckins);
        document.getElementById("analyticsFocusTime").textContent = `${focusSessions.reduce((total, session) => total + (Number(session.minutes) || 0), 0)} min`;
        document.getElementById("analyticsGoalsActive").textContent = String(goals.filter((goal) => Number(goal.progress) < 100).length);
        document.getElementById("analyticsTaskPeriod").textContent = `in the past ${days} days`;
        document.getElementById("analyticsHabitPeriod").textContent = `in the past ${days} days`;
        document.getElementById("analyticsFocusPeriod").textContent = `in the past ${days} days`;
        if (!window.Chart) {
            showToast("Charts could not load. Check your connection and refresh.", true);
            return;
        }
        const labels = dates.map((date) => formatDate(date, days === 7 ? { weekday: "short" } : { month: "short", day: "numeric" }));
        const taskData = dates.map((date) => tasks.filter((task) => task.completed && task.completedAt && task.completedAt.slice(0, 10) === date).length);
        const habitData = dates.map((date) => habits.reduce((count, habit) => count + (Array.isArray(habit.checks) && habit.checks.includes(date) ? 1 : 0), 0));
        drawAnalyticsChart("analyticsTaskChart", "bar", labels, taskData);
        drawAnalyticsChart("analyticsHabitChart", "line", labels, habitData);
    }

    const analyticsCharts = {};

    function drawAnalyticsChart(canvasId, type, labels, values) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        if (analyticsCharts[canvasId]) analyticsCharts[canvasId].destroy();
        const muted = getComputedStyle(document.documentElement).getPropertyValue("--muted").trim();
        const border = getComputedStyle(document.documentElement).getPropertyValue("--border").trim();
        analyticsCharts[canvasId] = new Chart(canvas, {
            type,
            data: {
                labels,
                datasets: [{
                    data: values,
                    backgroundColor: type === "bar" ? "rgba(188, 104, 127, .75)" : "rgba(188, 104, 127, .12)",
                    borderColor: "#70263D",
                    borderWidth: 2,
                    borderRadius: type === "bar" ? 6 : 0,
                    fill: type === "line",
                    tension: .35,
                    pointRadius: type === "line" ? 3 : 0,
                    pointBackgroundColor: "#70263D",
                    maxBarThickness: 25
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false }, tooltip: { displayColors: false } },
                scales: {
                    x: { grid: { display: false }, ticks: { color: muted, maxTicksLimit: 10, font: { family: "DM Sans", size: 9 } } },
                    y: { beginAtZero: true, ticks: { precision: 0, color: muted, font: { family: "DM Sans", size: 9 } }, grid: { color: border } }
                }
            }
        });
    }

    function initializeProfile() {
        const profile = readStore(KEYS.profile, {});
        const nameInput = document.getElementById("profileName");
        const emailInput = document.getElementById("profileEmail");
        const weekInput = document.getElementById("profileWeekStart");
        nameInput.value = profile.name || "";
        emailInput.value = profile.email || "";
        weekInput.value = profile.weekStart === "sunday" ? "sunday" : "monday";
        updateProfilePreview(profile);
        document.getElementById("profileForm").addEventListener("submit", (event) => {
            event.preventDefault();
            const updated = {
                name: nameInput.value.trim(),
                email: emailInput.value.trim(),
                weekStart: weekInput.value
            };
            if (writeStore(KEYS.profile, updated)) {
                updateProfilePreview(updated);
                document.querySelectorAll("[data-user-name]").forEach((element) => element.textContent = updated.name || "friend");
                showToast("Your preferences have been saved.");
            }
        });
        document.getElementById("profileExport").addEventListener("click", exportUserData);
    }

    function updateProfilePreview(profile) {
        const name = typeof profile.name === "string" && profile.name.trim() ? profile.name.trim() : "Your GlowUp";
        document.getElementById("profileDisplayName").textContent = name;
        document.getElementById("profileDisplayEmail").textContent = profile.email || "A little space to grow";
        document.getElementById("profileAvatar").textContent = name === "Your GlowUp" ? "G" : Array.from(name)[0].toUpperCase();
    }

    function exportUserData() {
        const data = {
            exportedAt: new Date().toISOString(),
            theme: readStore(KEYS.theme, "day"),
            tasks: readArray(KEYS.tasks),
            habits: readArray(KEYS.habits),
            goals: readArray(KEYS.goals),
            moods: readArray(KEYS.moods),
            focusSessions: readArray(KEYS.focus),
            profile: readStore(KEYS.profile, {})
        };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `glowup-data-${today}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast("Your data export is ready.");
    }

    const pageInitializers = {
        home: initializeHome,
        dashboard: initializeDashboard,
        planner: initializePlanner,
        habits: initializeHabits,
        goals: initializeGoals,
        mood: initializeMood,
        focus: initializeFocus,
        analytics: initializeAnalytics,
        profile: initializeProfile
    };

    initializeTheme();
    initializeShared();
    const page = document.body.dataset.page;
    if (pageInitializers[page]) pageInitializers[page]();
})();