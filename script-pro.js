// ===== COMPREHENSIVE STATE MANAGEMENT =====
let appState = {
    // Timer State
    timer: {
        workDuration: 25 * 60,
        breakDuration: 5 * 60,
        longBreakDuration: 15 * 60,
        sessionsBeforeLongBreak: 4,
        timeLeft: 25 * 60,
        isRunning: false,
        isWorkSession: true,
        timerInterval: null,
        currentSessionNum: 1,
        sessionsCompleted: 0
    },

    // Projects
    projects: [],
    currentProject: null,

    // Tasks
    tasks: [],

    // Templates
    templates: [],

    // Statistics & History
    stats: {
        sessionsCompleted: 0,
        totalFocusTime: 0,
        breaksTaken: 0,
        tasksCompleted: 0,
        dailyHistory: {}, // { "2024-03-18": { sessions: 4, focusTime: 100, projects: {...} } }
        projectStats: {} // { projectId: { focusTime: 100, sessions: 4 } }
    },

    // Settings
    settings: {
        workDuration: 25,
        breakDuration: 5,
        longBreakDuration: 15,
        sessionsBeforeLongBreak: 4,
        soundEnabled: true,
        volumeLevel: 70,
        alarmSound: 'bell',
        bgSound: 'none',
        autoStartBreak: false,
        autoStartSession: false,
        estPomodoros: 2,
        theme: 'dark'
    },

    // Integrations
    integrations: {
        todoist: {
            connected: false,
            token: null
        }
    }
};

// ===== INITIALIZATION =====
document.addEventListener('DOMContentLoaded', () => {
    loadAllData();
    initializeApp();
    setupEventListeners();
    requestNotificationPermission();
    
    // Update timer display
    updateTimerDisplay();
    
    // Auto-save every 30 seconds
    setInterval(() => {
        saveAllData();
    }, 30000);
});

function initializeApp() {
    // Populate project selector
    updateProjectSelector();
    
    // Render initial data
    renderProjects();
    renderTasks();
    renderTemplates();
    updateStats();
    updateReports();
}

function setupEventListeners() {
    // Keyboard shortcuts
    document.addEventListener('keydown', handleKeyboardShortcuts);
}

// ===== LOCAL STORAGE =====
function saveAllData() {
    localStorage.setItem('pomodoroState', JSON.stringify(appState));
}

function loadAllData() {
    const saved = localStorage.getItem('pomodoroState');
    if (saved) {
        const loaded = JSON.parse(saved);
        appState = { ...appState, ...loaded };
    }

    // Load theme preference
    const theme = localStorage.getItem('theme') || 'dark';
    if (theme === 'light') {
        document.body.classList.add('light-theme');
        appState.settings.theme = 'light';
    }
}

// ===== PAGE NAVIGATION =====
function switchPage(pageName) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    
    document.getElementById(pageName).classList.add('active');
    document.querySelector(`[data-page="${pageName}"]`).classList.add('active');
    
    // Pause timer when navigating away
    if (pageName !== 'timer' && appState.timer.isRunning) {
        pauseTimer();
    }

    // Re-initialize charts on reports page
    if (pageName === 'reports') {
        setTimeout(() => updateReports(), 100);
    }
}

function toggleSidebar() {
    document.querySelector('.sidebar').classList.toggle('active');
}

// ===== TIMER FUNCTIONS =====
function startTimer() {
    if (appState.timer.isRunning) return;
    
    appState.timer.isRunning = true;
    document.getElementById('startBtn').disabled = true;
    document.getElementById('pauseBtn').disabled = false;
    
    appState.timer.timerInterval = setInterval(() => {
        appState.timer.timeLeft--;
        
        if (appState.timer.timeLeft <= 0) {
            completeSession();
        }
        
        updateTimerDisplay();
        updateProgressRing();
    }, 1000);
}

function pauseTimer() {
    appState.timer.isRunning = false;
    clearInterval(appState.timer.timerInterval);
    document.getElementById('startBtn').disabled = false;
    document.getElementById('pauseBtn').disabled = true;
}

function resetTimer() {
    pauseTimer();
    appState.timer.currentSessionNum = 1;
    appState.timer.timeLeft = appState.timer.workDuration;
    appState.timer.isWorkSession = true;
    updateTimerDisplay();
    updateProgressRing();
}

function completeSession() {
    pauseTimer();
    playNotificationSound();
    
    if (appState.timer.isWorkSession) {
        // Work session completed
        appState.timer.sessionsCompleted++;
        appState.stats.sessionsCompleted++;
        appState.stats.totalFocusTime += appState.timer.workDuration;
        
        // Add to current project if selected
        if (appState.currentProject) {
            if (!appState.stats.projectStats[appState.currentProject]) {
                appState.stats.projectStats[appState.currentProject] = { focusTime: 0, sessions: 0 };
            }
            appState.stats.projectStats[appState.currentProject].focusTime += appState.timer.workDuration;
            appState.stats.projectStats[appState.currentProject].sessions++;
        }

        appState.timer.isWorkSession = false;
        
        // Check for long break
        const isLongBreak = appState.timer.sessionsCompleted % appState.timer.sessionsBeforeLongBreak === 0;
        appState.timer.timeLeft = isLongBreak ? appState.timer.longBreakDuration : appState.timer.breakDuration;
        
        showNotification('Work Session Complete! 🔥', 
            isLongBreak ? 'Time for a long break!' : 'Take a short break');
        
        // Auto-start break if enabled
        if (appState.settings.autoStartBreak) {
            setTimeout(() => startTimer(), 2000);
        }
    } else {
        // Break completed
        appState.stats.breaksTaken++;
        appState.timer.isWorkSession = true;
        appState.timer.currentSessionNum++;
        appState.timer.timeLeft = appState.timer.workDuration;
        
        showNotification('Break Complete! ✨', 'Ready for another work session?');
        
        // Auto-start next session if enabled
        if (appState.settings.autoStartSession) {
            setTimeout(() => startTimer(), 2000);
        }
    }
    
    updateTimerDisplay();
    updateProgressRing();
    updateDailyStats();
    saveAllData();
}

function updateTimerDisplay() {
    const minutes = Math.floor(appState.timer.timeLeft / 60);
    const seconds = appState.timer.timeLeft % 60;
    
    document.getElementById('timerDisplay').textContent = 
        `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    
    const typeLabel = appState.timer.isWorkSession ? 'Work' : 'Break';
    document.getElementById('sessionTypeLabel').textContent = typeLabel;
    
    const sessionType = document.getElementById('sessionType');
    sessionType.textContent = appState.timer.isWorkSession ? 'Work Session' : 'Break Time';
    
    document.getElementById('currentSession').textContent = 
        `${appState.timer.currentSessionNum}/${appState.timer.sessionsBeforeLongBreak}`;
    
    document.getElementById('sessionsToday').textContent = appState.stats.sessionsCompleted;
    document.getElementById('focusTimeToday').textContent = 
        `${Math.floor(appState.stats.totalFocusTime / 60)}h`;
}

function updateProgressRing() {
    const circle = document.querySelector('.progress-ring-circle');
    const maxTime = appState.timer.isWorkSession ? 
        appState.timer.workDuration : appState.timer.breakDuration;
    
    const progress = ((maxTime - appState.timer.timeLeft) / maxTime) * 100;
    const circumference = 2 * Math.PI * 130;
    const offset = circumference - (progress / 100) * circumference;
    
    circle.style.strokeDasharray = circumference;
    circle.style.strokeDashoffset = offset;
}

// ===== ESTIMATE FINISH TIME =====
function estimateFinishTime() {
    const activeTasks = appState.tasks.filter(t => !t.completed);
    const totalPomodoros = activeTasks.reduce((sum, task) => 
        sum + (task.estimatedPomodoros || appState.settings.estPomodoros), 0);
    
    const totalMinutes = totalPomodoros * appState.timer.workDuration / 60;
    const now = new Date();
    const finishTime = new Date(now.getTime() + totalMinutes * 60000);
    
    return finishTime;
}

// ===== PROJECTS =====
function openProjectModal() {
    document.getElementById('projectModal').classList.add('active');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

function saveProject() {
    const name = document.getElementById('projectName').value.trim();
    const desc = document.getElementById('projectDesc').value.trim();
    const color = document.querySelector('.color-option.selected')?.style.background || '#667eea';
    
    if (!name) {
        alert('Please enter a project name');
        return;
    }
    
    const project = {
        id: Date.now(),
        name,
        desc,
        color,
        createdAt: new Date().toISOString()
    };
    
    appState.projects.push(project);
    appState.stats.projectStats[project.id] = { focusTime: 0, sessions: 0 };
    
    renderProjects();
    updateProjectSelector();
    closeModal('projectModal');
    
    // Clear form
    document.getElementById('projectName').value = '';
    document.getElementById('projectDesc').value = '';
    
    saveAllData();
}

function switchProject(projectId) {
    appState.currentProject = projectId || null;
    document.getElementById('currentTaskDisplay').innerHTML = 
        `<span class="task-label">Project:</span>
         <span class="task-name">${projectId ? appState.projects.find(p => p.id == projectId)?.name : 'No project'}</span>`;
}

function deleteProject(projectId) {
    if (confirm('Delete this project? This cannot be undone.')) {
        appState.projects = appState.projects.filter(p => p.id !== projectId);
        delete appState.stats.projectStats[projectId];
        renderProjects();
        updateProjectSelector();
        saveAllData();
    }
}

function renderProjects() {
    const grid = document.getElementById('projectsGrid');
    
    if (appState.projects.length === 0) {
        grid.innerHTML = '<p class="empty-state">No projects yet. Create one to get started!</p>';
        return;
    }
    
    grid.innerHTML = appState.projects.map(project => {
        const stats = appState.stats.projectStats[project.id] || { focusTime: 0, sessions: 0 };
        const hours = Math.floor(stats.focusTime / 3600);
        
        return `
            <div class="project-card" style="border-left-color: ${project.color}">
                <div class="project-name">${project.name}</div>
                <div class="project-desc">${project.desc}</div>
                <div class="project-stats">
                    <div class="project-stat-item">
                        <span class="project-stat-value">${stats.sessions}</span>
                        <span>Sessions</span>
                    </div>
                    <div class="project-stat-item">
                        <span class="project-stat-value">${hours}h</span>
                        <span>Focus Time</span>
                    </div>
                    <button class="btn btn-sm btn-danger" onclick="deleteProject(${project.id})">Delete</button>
                </div>
            </div>
        `;
    }).join('');
}

function updateProjectSelector() {
    const selector = document.getElementById('projectSelector');
    selector.innerHTML = '<option value="">Select Project...</option>' + 
        appState.projects.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
}

// ===== TASKS =====
function addTask() {
    const input = document.getElementById('taskInput');
    const taskText = input.value.trim();
    
    if (!taskText) return;
    
    const task = {
        id: Date.now(),
        text: taskText,
        completed: false,
        estimatedPomodoros: appState.settings.estPomodoros,
        createdAt: new Date().toISOString(),
        completedAt: null,
        project: appState.currentProject
    };
    
    appState.tasks.push(task);
    input.value = '';
    renderTasks();
    saveAllData();
}

function handleTaskKeyPress(event) {
    if (event.key === 'Enter') {
        addTask();
    }
}

function toggleTask(taskId) {
    const task = appState.tasks.find(t => t.id === taskId);
    if (task) {
        task.completed = !task.completed;
        if (task.completed) {
            appState.stats.tasksCompleted++;
            task.completedAt = new Date().toISOString();
        }
        renderTasks();
        updateStats();
        saveAllData();
    }
}

function deleteTask(taskId) {
    appState.tasks = appState.tasks.filter(t => t.id !== taskId);
    renderTasks();
    saveAllData();
}

function renderTasks() {
    const activeTasks = appState.tasks.filter(t => !t.completed);
    const completedTasks = appState.tasks.filter(t => t.completed && isToday(new Date(t.completedAt)));
    
    const activeHtml = activeTasks.length === 0 ?
        '<p class="empty-state">No active tasks</p>' :
        activeTasks.map(task => `
            <div class="task-item">
                <span class="task-text">${task.text}</span>
                <div class="task-actions">
                    <button class="task-btn" onclick="toggleTask(${task.id})" title="Complete">✓</button>
                    <button class="task-btn" onclick="deleteTask(${task.id})" title="Delete">🗑️</button>
                </div>
            </div>
        `).join('');
    
    const completedHtml = completedTasks.length === 0 ?
        '<p class="empty-state">No completed tasks</p>' :
        completedTasks.map(task => `
            <div class="task-item completed">
                <span class="task-text">${task.text}</span>
                <div class="task-actions">
                    <button class="task-btn" onclick="deleteTask(${task.id})" title="Delete">🗑️</button>
                </div>
            </div>
        `).join('');
    
    document.getElementById('activeTasks').innerHTML = activeHtml;
    document.getElementById('completedTasks').innerHTML = completedHtml;
}

// ===== TEMPLATES =====
let currentTemplateData = {
    tasks: []
};

function openTemplateModal() {
    currentTemplateData.tasks = appState.tasks.filter(t => !t.completed).map(t => ({
        text: t.text,
        estimatedPomodoros: t.estimatedPomodoros
    }));
    
    document.getElementById('templateModal').classList.add('active');
    renderTemplateTasksList();
}

function addTemplateTask() {
    const input = document.getElementById('templateTaskInput');
    const taskText = input.value.trim();
    
    if (!taskText) return;
    
    currentTemplateData.tasks.push({
        text: taskText,
        estimatedPomodoros: appState.settings.estPomodoros
    });
    
    input.value = '';
    renderTemplateTasksList();
}

function renderTemplateTasksList() {
    const list = document.getElementById('templateTasksList');
    list.innerHTML = currentTemplateData.tasks.map((task, idx) => `
        <div class="task-item">
            <span>${task.text}</span>
            <button class="task-btn" onclick="removeTemplateTask(${idx})">✕</button>
        </div>
    `).join('');
}

function removeTemplateTask(idx) {
    currentTemplateData.tasks.splice(idx, 1);
    renderTemplateTasksList();
}

function saveTemplate() {
    const name = document.getElementById('templateName').value.trim();
    
    if (!name) {
        alert('Please enter a template name');
        return;
    }
    
    if (currentTemplateData.tasks.length === 0) {
        alert('Add at least one task to the template');
        return;
    }
    
    const template = {
        id: Date.now(),
        name,
        tasks: currentTemplateData.tasks,
        createdAt: new Date().toISOString()
    };
    
    appState.templates.push(template);
    renderTemplates();
    closeModal('templateModal');
    saveAllData();
}

function applyTemplate(templateId) {
    const template = appState.templates.find(t => t.id === templateId);
    if (!template) return;
    
    template.tasks.forEach(taskData => {
        appState.tasks.push({
            id: Date.now() + Math.random(),
            text: taskData.text,
            estimatedPomodoros: taskData.estimatedPomodoros,
            completed: false,
            createdAt: new Date().toISOString(),
            project: appState.currentProject
        });
    });
    
    renderTasks();
    saveAllData();
    alert('Template tasks added!');
}

function deleteTemplate(templateId) {
    if (confirm('Delete this template?')) {
        appState.templates = appState.templates.filter(t => t.id !== templateId);
        renderTemplates();
        saveAllData();
    }
}

function renderTemplates() {
    const grid = document.getElementById('templatesGrid');
    
    if (appState.templates.length === 0) {
        grid.innerHTML = '<p class="empty-state">No templates saved. Create one to save time!</p>';
        return;
    }
    
    grid.innerHTML = appState.templates.map(template => `
        <div class="template-card">
            <div class="template-name">${template.name}</div>
            <ul class="template-tasks">
                ${template.tasks.map(t => `<li>${t.text}</li>`).join('')}
            </ul>
            <div class="template-actions">
                <button class="btn btn-sm btn-primary" onclick="applyTemplate(${template.id})">Apply</button>
                <button class="btn btn-sm btn-danger" onclick="deleteTemplate(${template.id})">Delete</button>
            </div>
        </div>
    `).join('');
}

// ===== REPORTS & ANALYTICS =====
let focusChart, projectChart;

function updateReports() {
    const reportType = document.getElementById('reportType').value;
    updateFocusTimeChart(reportType);
    updateProjectChart();
    updateStatsTable();
    updateYearlyStats();
}

function updateFocusTimeChart(period) {
    const ctx = document.getElementById('focusChart').getContext('2d');
    const data = getChartData(period);
    
    if (focusChart) focusChart.destroy();
    
    focusChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.labels,
            datasets: [{
                label: 'Focus Time (minutes)',
                data: data.values,
                backgroundColor: 'rgba(102, 126, 234, 0.6)',
                borderColor: '#667eea',
                borderWidth: 1,
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: 'rgba(71, 85, 105, 0.2)' }
                }
            }
        }
    });
}

function updateProjectChart() {
    const ctx = document.getElementById('projectChart').getContext('2d');
    const projects = appState.projects;
    const labels = projects.map(p => p.name);
    const data = projects.map(p => {
        const stats = appState.stats.projectStats[p.id] || { focusTime: 0 };
        return Math.floor(stats.focusTime / 60); // Convert to minutes
    });
    
    if (projectChart) projectChart.destroy();
    
    projectChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels,
            datasets: [{
                data,
                backgroundColor: [
                    '#667eea', '#764ba2', '#f093fb',
                    '#4ECDC4', '#45B7D1', '#FFA07A'
                ]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { position: 'bottom' }
            }
        }
    });
}

function updateStatsTable() {
    const table = document.getElementById('statsTable');
    
    const dailyStats = getDailyStats();
    if (dailyStats.length === 0) {
        table.innerHTML = '<p class="empty-state">No data yet</p>';
        return;
    }
    
    table.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Date</th>
                    <th>Sessions</th>
                    <th>Focus Time</th>
                    <th>Tasks</th>
                </tr>
            </thead>
            <tbody>
                ${dailyStats.map(stat => `
                    <tr>
                        <td>${stat.date}</td>
                        <td>${stat.sessions}</td>
                        <td>${Math.floor(stat.focusTime / 60)}h ${stat.focusTime % 60}m</td>
                        <td>${stat.tasks}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

function updateYearlyStats() {
    const yearlyDiv = document.getElementById('yearlyStats');
    
    // Group by year
    const yearlyData = {};
    
    if (Object.keys(yearlyData).length === 0) {
        yearlyDiv.innerHTML = `
            <div class="yearly-stat">
                <div class="yearly-stat-label">Total Focus Time (All Time)</div>
                <div class="yearly-stat-value">${Math.floor(appState.stats.totalFocusTime / 3600)}h</div>
            </div>
            <div class="yearly-stat">
                <div class="yearly-stat-label">Sessions Completed</div>
                <div class="yearly-stat-value">${appState.stats.sessionsCompleted}</div>
            </div>
            <div class="yearly-stat">
                <div class="yearly-stat-label">Tasks Completed</div>
                <div class="yearly-stat-value">${appState.stats.tasksCompleted}</div>
            </div>
        `;
    }
}

function getChartData(period) {
    const today = new Date();
    const labels = [];
    const values = [];
    
    if (period === 'daily') {
        // Last 7 days
        for (let i = 6; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(date.getDate() - i);
            const dateStr = formatDate(date);
            labels.push(dateStr);
            values.push(Math.random() * 300); // Placeholder data
        }
    } else if (period === 'weekly') {
        // Last 4 weeks
        for (let i = 3; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(date.getDate() - i * 7);
            labels.push(`Week of ${formatDate(date)}`);
            values.push(Math.random() * 1500);
        }
    } else if (period === 'monthly') {
        // Last 12 months
        for (let i = 11; i >= 0; i--) {
            const date = new Date(today);
            date.setMonth(date.getMonth() - i);
            labels.push(date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }));
            values.push(Math.random() * 5000);
        }
    }
    
    return { labels, values };
}

function getDailyStats() {
    const today = new Date();
    const dateStr = formatDate(today);
    
    const tasksCompletedToday = appState.tasks.filter(t => 
        t.completed && isToday(new Date(t.completedAt))
    ).length;
    
    return [{
        date: dateStr,
        sessions: appState.stats.sessionsCompleted,
        focusTime: appState.stats.totalFocusTime,
        tasks: tasksCompletedToday
    }];
}

function downloadReport() {
    const report = generateCSVReport();
    downloadCSV(report, 'pomodoro-report.csv');
}

function generateCSVReport() {
    let csv = 'Pomodoro Focus Report\n';
    csv += `Generated: ${new Date().toLocaleString()}\n\n`;
    
    csv += 'SUMMARY\n';
    csv += `Total Focus Time,${appState.stats.totalFocusTime} seconds\n`;
    csv += `Sessions Completed,${appState.stats.sessionsCompleted}\n`;
    csv += `Tasks Completed,${appState.stats.tasksCompleted}\n`;
    csv += `Breaks Taken,${appState.stats.breaksTaken}\n\n`;
    
    csv += 'PROJECT BREAKDOWN\n';
    csv += 'Project,Sessions,Focus Time (hours)\n';
    appState.projects.forEach(project => {
        const stats = appState.stats.projectStats[project.id] || { sessions: 0, focusTime: 0 };
        csv += `"${project.name}",${stats.sessions},${(stats.focusTime / 3600).toFixed(2)}\n`;
    });
    
    csv += '\nTASKS\n';
    csv += 'Task,Status,Estimated Pomodoros,Date\n';
    appState.tasks.forEach(task => {
        csv += `"${task.text}","${task.completed ? 'Completed' : 'Active'}",${task.estimatedPomodoros},"${new Date(task.createdAt).toLocaleDateString()}"\n`;
    });
    
    return csv;
}

function downloadCSV(content, filename) {
    const blob = new Blob([content], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.URL.revokeObjectURL(url);
}

// ===== INTEGRATIONS =====
function connectTodoist() {
    // Todoist OAuth flow
    const clientId = 'YOUR_TODOIST_CLIENT_ID';
    const scopes = 'data:read';
    const redirectUrl = window.location.origin;
    
    const authUrl = `https://todoist.com/oauth/authorize?client_id=${clientId}&scope=${encodeURIComponent(scopes)}&state=randomState&redirect_uri=${encodeURIComponent(redirectUrl)}`;
    
    console.log('Todoist integration would open:', authUrl);
    alert('Todoist integration demo: In production, this would connect to your Todoist account and sync tasks.');
}

// ===== SETTINGS =====
function updateSettings() {
    appState.settings.workDuration = parseInt(document.getElementById('workDuration').value);
    appState.settings.breakDuration = parseInt(document.getElementById('breakDuration').value);
    appState.settings.longBreakDuration = parseInt(document.getElementById('longBreakDuration').value);
    appState.settings.sessionsBeforeLongBreak = parseInt(document.getElementById('sessionsBeforeLongBreak').value);
    appState.settings.soundEnabled = document.getElementById('soundEnabled').checked;
    appState.settings.volumeLevel = parseInt(document.getElementById('volumeControl').value);
    appState.settings.alarmSound = document.getElementById('alarmSound').value;
    appState.settings.bgSound = document.getElementById('bgSound').value;
    appState.settings.estPomodoros = parseInt(document.getElementById('estPomodoros').value);
    appState.settings.autoStartBreak = document.getElementById('autoStartBreak').checked;
    appState.settings.autoStartSession = document.getElementById('autoStartSession').checked;
    
    // Update timer durations
    appState.timer.workDuration = appState.settings.workDuration * 60;
    appState.timer.breakDuration = appState.settings.breakDuration * 60;
    appState.timer.longBreakDuration = appState.settings.longBreakDuration * 60;
    appState.timer.sessionsBeforeLongBreak = appState.settings.sessionsBeforeLongBreak;
    
    saveAllData();
}

function uploadThemeImage() {
    const input = document.getElementById('themeUpload');
    const file = input.files[0];
    
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (e) => {
        document.body.style.backgroundImage = `url('${e.target.result}')`;
        document.getElementById('themePreview').innerHTML = 
            `<img src="${e.target.result}" style="max-width: 100%; max-height: 150px; border-radius: 8px;">`;
        localStorage.setItem('customTheme', e.target.result);
    };
    reader.readAsDataURL(file);
}

function resetTheme() {
    document.body.style.backgroundImage = '';
    document.getElementById('themePreview').innerHTML = '<p>Default Theme</p>';
    localStorage.removeItem('customTheme');
}

function toggleTheme() {
    document.body.classList.toggle('light-theme');
    appState.settings.theme = document.body.classList.contains('light-theme') ? 'light' : 'dark';
    localStorage.setItem('theme', appState.settings.theme);
}

// ===== NOTIFICATIONS & SOUNDS =====
function playNotificationSound() {
    if (!appState.settings.soundEnabled) return;
    
    try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();
        
        osc.connect(gain);
        gain.connect(audioContext.destination);
        
        osc.frequency.value = 800;
        osc.type = 'sine';
        
        gain.gain.setValueAtTime(0.3 * (appState.settings.volumeLevel / 100), audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
        
        osc.start(audioContext.currentTime);
        osc.stop(audioContext.currentTime + 0.5);
    } catch (e) {
        console.log('Audio not available');
    }
}

function showNotification(title, message) {
    if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title, {
            body: message,
            icon: '🍅'
        });
    }
}

function requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }
}

// ===== KEYBOARD SHORTCUTS =====
function handleKeyboardShortcuts(e) {
    if (e.target.tagName === 'INPUT' && e.key !== ' ') return;
    
    switch (e.code) {
        case 'Space':
            e.preventDefault();
            appState.timer.isRunning ? pauseTimer() : startTimer();
            break;
        case 'KeyR':
            resetTimer();
            break;
        case 'Digit1':
            switchPage('timer');
            break;
        case 'Digit2':
            switchPage('projects');
            break;
        case 'Digit3':
            switchPage('tasks');
            break;
        case 'Digit4':
            switchPage('templates');
            break;
        case 'Digit5':
            switchPage('reports');
            break;
    }
}

// ===== UTILITIES =====
function updateDailyStats() {
    const today = formatDate(new Date());
    if (!appState.stats.dailyHistory[today]) {
        appState.stats.dailyHistory[today] = { sessions: 0, focusTime: 0, projects: {} };
    }
    appState.stats.dailyHistory[today].sessions = appState.stats.sessionsCompleted;
    appState.stats.dailyHistory[today].focusTime = appState.stats.totalFocusTime;
}

function updateStats() {
    // Update UI stats
}

function formatDate(date) {
    return date.toISOString().split('T')[0];
}

function isToday(date) {
    return formatDate(date) === formatDate(new Date());
}

function selectColor(color) {
    document.querySelectorAll('.color-option').forEach(el => {
        el.classList.remove('selected');
    });
    event.target.classList.add('selected');
}

function exportAllData() {
    const json = JSON.stringify(appState, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pomodoro-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    window.URL.revokeObjectURL(url);
}

function clearAllData() {
    if (confirm('This will delete all your data. Are you sure?')) {
        localStorage.clear();
        location.reload();
    }
}
