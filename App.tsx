import { useEffect, useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Bluetooth,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleHelp,
  Clock3,
  Flag,
  GripVertical,
  History,
  Home,
  Layers3,
  ListChecks,
  Minus,
  Moon,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Settings,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  Target,
  Timer,
  Trash2,
  Trophy,
  UserRound,
  Vibrate,
  Volume2,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

type Page = 'home' | 'tasks' | 'tools' | 'stats' | 'profile';
type TaskFilter = 'all' | 'today' | 'upcoming' | 'done';
type Overlay = 'task' | 'session' | 'focus' | 'confirm' | 'history' | 'quests' | 'badges' | 'device' | 'settings' | 'help' | null;
type Theme = 'night' | 'dawn' | 'mint' | 'slate';

type MicroStep = {
  id: string;
  title: string;
  done: boolean;
};

type Task = {
  id: string;
  title: string;
  description: string;
  date: string;
  duration: number;
  category: string;
  steps: MicroStep[];
  done: boolean;
  createdAt: number;
  completedAt?: number;
};

type SessionLog = {
  id: string;
  startedAt: number;
  endedAt: number;
  duration: number;
  taskIds: string[];
  completedSteps: number;
  status: 'completed' | 'stopped';
};

type ActiveSession = {
  id: string;
  startedAt: number;
  duration: number;
  remaining: number;
  endAt: number | null;
  paused: boolean;
  taskIds: string[];
  taskIndex: number;
  stepIndex: number;
  completedSteps: number;
  completedTaskIds: string[];
};

type Settings = {
  theme: Theme;
  defaultDuration: number;
  breakDuration: number;
  cycles: number;
  sound: boolean;
  vibration: boolean;
  notifications: boolean;
  focusMode: boolean;
  name: string;
  weeklyGoal: number;
  categories: string[];
  lastSessionDuration: number;
  lastSessionBreaks: boolean;
  lastSessionCycles: number;
};

type StoredData = {
  tasks: Task[];
  sessions: SessionLog[];
  activeSession: ActiveSession | null;
  settings: Settings;
};

type TaskDraft = Omit<Task, 'id' | 'createdAt' | 'completedAt'>;

type NavItem = {
  id: Page;
  label: string;
  icon: LucideIcon;
};

const STORAGE_KEY = 'clic-productivity-v1';
const navItems: NavItem[] = [
  { id: 'home', label: 'Accueil', icon: Home },
  { id: 'tasks', label: 'Tâches', icon: ListChecks },
  { id: 'tools', label: 'Outils', icon: Layers3 },
  { id: 'stats', label: 'Stats', icon: BarChart3 },
  { id: 'profile', label: 'Profil', icon: UserRound },
];

const defaultSettings: Settings = {
  theme: 'night',
  defaultDuration: 25,
  breakDuration: 5,
  cycles: 1,
  sound: true,
  vibration: true,
  notifications: false,
  focusMode: false,
  name: '',
  weeklyGoal: 120,
  categories: ['Études', 'Travail', 'Personnel', 'Maison'],
  lastSessionDuration: 25,
  lastSessionBreaks: true,
  lastSessionCycles: 1,
};

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function localDate(timestamp = Date.now()): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dateLabel(value: string): string {
  if (value === localDate()) return "Aujourd'hui";
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (value === localDate(tomorrow.getTime())) return 'Demain';
  return new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest}` : `${hours} h`;
}

function formatTimer(seconds: number): string {
  const safeSeconds = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const rest = safeSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function loadData(): StoredData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { tasks: [], sessions: [], activeSession: null, settings: defaultSettings };
    const parsed = JSON.parse(raw) as Partial<StoredData>;
    return {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks.filter((task) => task && task.title?.trim().toLowerCase() !== 'sgzh') : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      activeSession: parsed.activeSession ?? null,
      settings: { ...defaultSettings, ...(parsed.settings ?? {}) },
    };
  } catch {
    return { tasks: [], sessions: [], activeSession: null, settings: defaultSettings };
  }
}

function IconButton({ label, onClick, children, className = '' }: { label: string; onClick: () => void; children: ReactNode; className?: string }) {
  return <button aria-label={label} className={`icon-button ${className}`} onClick={onClick} type="button">{children}</button>;
}

function ProgressBar({ value, tone = 'lilac' }: { value: number; tone?: 'lilac' | 'coral' | 'mint' }) {
  return <div className={`progress-track ${tone}`}><span style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></div>;
}

function EmptyState({ icon: Icon, title, description, action, onAction }: { icon: LucideIcon; title: string; description: string; action?: string; onAction?: () => void }) {
  return <div className="empty-state"><div className="empty-icon"><Icon size={24} /></div><h3>{title}</h3><p>{description}</p>{action && onAction && <button className="button button-dark" type="button" onClick={onAction}><Plus size={17} />{action}</button>}</div>;
}

function App() {
  const [data, setData] = useState<StoredData>(() => loadData());
  const [page, setPage] = useState<Page>('home');
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskFilter, setTaskFilter] = useState<TaskFilter>('today');
  const [taskSearch, setTaskSearch] = useState('');
  const [sessionDraft, setSessionDraft] = useState<{ taskIds: string[]; duration: number; customDuration: string; breaks: boolean; cycles: number }>({ taskIds: [], duration: data.settings.lastSessionDuration, customDuration: '', breaks: data.settings.lastSessionBreaks, cycles: data.settings.lastSessionCycles });
  const [focusSeconds, setFocusSeconds] = useState(120);
  const [toast, setToast] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'week' | 'month'>('all');
  const [returnToSession, setReturnToSession] = useState(false);

  const { tasks, sessions, activeSession, settings } = data;
  const todayTasks = useMemo(() => tasks.filter((task) => task.date === localDate()), [tasks]);
  const completedToday = todayTasks.filter((task) => task.done).length;
  const dailyProgress = todayTasks.length ? Math.round((completedToday / todayTasks.length) * 100) : 0;
  const totalFocusMinutes = useMemo(() => sessions.reduce((sum, session) => sum + Math.round(session.duration / 60), 0), [sessions]);
  const completedTasks = useMemo(() => tasks.filter((task) => task.done).length, [tasks]);
  const completedSteps = useMemo(() => tasks.reduce((sum, task) => sum + task.steps.filter((step) => step.done).length, 0), [tasks]);
  const activeDays = useMemo(() => new Set(sessions.map((session) => localDate(session.startedAt))).size, [sessions]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!activeSession || activeSession.paused || !activeSession.endAt) return;
    const tick = () => {
      const remaining = Math.max(0, (activeSession.endAt as number - Date.now()) / 1000);
      setData((current) => current.activeSession ? { ...current, activeSession: { ...current.activeSession, remaining } } : current);
      if (remaining <= 0) finishSession('completed');
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [activeSession?.id, activeSession?.paused, activeSession?.endAt]);

  useEffect(() => {
    if (!activeSession) return;
    const onVisibility = () => {
      if (!document.hidden && activeSession.endAt && !activeSession.paused) {
        const remaining = Math.max(0, (activeSession.endAt - Date.now()) / 1000);
        setData((current) => current.activeSession ? { ...current, activeSession: { ...current.activeSession, remaining } } : current);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [activeSession]);

  const updateSettings = (patch: Partial<Settings>) => setData((current) => ({ ...current, settings: { ...current.settings, ...patch } }));
  const showToast = (message: string) => setToast(message);

  function openNewTask() {
    setEditingTask(null);
    setOverlay('task');
  }

  function addCategory(category: string) {
    const cleanCategory = category.trim();
    if (!cleanCategory || data.settings.categories.includes(cleanCategory)) return cleanCategory;
    updateSettings({ categories: [...data.settings.categories, cleanCategory] });
    return cleanCategory;
  }

  function saveTask(draft: TaskDraft) {
    if (!draft.title.trim()) return;
    if (editingTask) {
      setData((current) => ({ ...current, tasks: current.tasks.map((task) => task.id === editingTask.id ? { ...task, ...draft } : task) }));
      showToast('Tâche mise à jour');
    } else {
      const newTask: Task = { ...draft, id: uid('task'), createdAt: Date.now() };
      setData((current) => ({ ...current, tasks: [newTask, ...current.tasks] }));
      if (returnToSession) {
        setSessionDraft((current) => ({ ...current, taskIds: [...current.taskIds, newTask.id] }));
        setReturnToSession(false);
      }
      showToast('Tâche ajoutée');
    }
    setOverlay(returnToSession ? 'session' : null);
  }

  function deleteTask(taskId: string) {
    if (!window.confirm('Supprimer cette tâche ?')) return;
    setData((current) => ({ ...current, tasks: current.tasks.filter((task) => task.id !== taskId) }));
    showToast('Tâche supprimée');
  }

  function toggleTask(taskId: string) {
    setData((current) => ({ ...current, tasks: current.tasks.map((task) => task.id === taskId ? { ...task, done: !task.done, completedAt: !task.done ? Date.now() : undefined } : task) }));
  }

  function completeTask(taskId: string) {
    setData((current) => ({ ...current, tasks: current.tasks.map((task) => task.id === taskId ? { ...task, done: true, completedAt: task.completedAt ?? Date.now() } : task) }));
  }

  function toggleStep(taskId: string, stepId: string) {
    setData((current) => ({ ...current, tasks: current.tasks.map((task) => {
      if (task.id !== taskId) return task;
      const steps = task.steps.map((step) => step.id === stepId ? { ...step, done: !step.done } : step);
      const done = steps.length > 0 && steps.every((step) => step.done);
      return { ...task, steps, done: done || (steps.length === 0 ? task.done : false), completedAt: done ? Date.now() : task.completedAt };
    }) }));
  }

  function startSession(durationOverride?: number) {
    const duration = durationOverride ?? (Number(sessionDraft.customDuration) || sessionDraft.duration);
    if (!duration || duration < 1) {
      showToast('Choisissez une durée valide');
      return;
    }
    if (data.activeSession) {
      showToast('Une session est déjà en cours.');
      setOverlay(null);
      updateSettings({ focusMode: true });
      return;
    }
    const next: ActiveSession = {
      id: uid('session'),
      startedAt: Date.now(),
      duration: duration * 60,
      remaining: duration * 60,
      endAt: Date.now() + duration * 60 * 1000,
      paused: false,
      taskIds: sessionDraft.taskIds,
      taskIndex: 0,
      stepIndex: 0,
      completedSteps: 0,
      completedTaskIds: [],
    };
    setData((current) => ({ ...current, activeSession: next, settings: { ...current.settings, lastSessionDuration: duration, lastSessionBreaks: sessionDraft.breaks, lastSessionCycles: sessionDraft.cycles, focusMode: true } }));
    setOverlay(null);
    setPage('home');
    showToast('Session lancée. Un petit pas à la fois.');
  }

  function finishSession(status: 'completed' | 'stopped') {
    const current = data.activeSession;
    if (!current) return;
    const elapsed = Math.max(0, current.duration - current.remaining);
    const log: SessionLog = { id: current.id, startedAt: current.startedAt, endedAt: Date.now(), duration: elapsed, taskIds: current.taskIds, completedSteps: current.completedSteps, status };
    setData((currentData) => ({ ...currentData, activeSession: null, sessions: currentData.sessions.some((session) => session.id === log.id) ? currentData.sessions : [log, ...currentData.sessions], settings: { ...currentData.settings, focusMode: false } }));
    setOverlay(null);
    showToast(status === 'completed' ? 'Bien joué. Session terminée.' : 'Temps travaillé gardé.');
  }

  function pauseSession() {
    if (!activeSession) return;
    const remaining = activeSession.endAt ? Math.max(0, (activeSession.endAt - Date.now()) / 1000) : activeSession.remaining;
    setData((current) => ({ ...current, activeSession: current.activeSession ? { ...current.activeSession, paused: true, remaining, endAt: null } : null }));
  }

  function resumeSession() {
    if (!activeSession) return;
    setData((current) => ({ ...current, activeSession: current.activeSession ? { ...current.activeSession, paused: false, endAt: Date.now() + current.activeSession.remaining * 1000 } : null }));
  }

  function advanceSessionStep() {
    if (!activeSession) return;
    const currentTask = tasks.find((task) => task.id === activeSession.taskIds[activeSession.taskIndex]);
    if (!currentTask) return;
    if (currentTask.steps.length && activeSession.stepIndex < currentTask.steps.length) {
      const step = currentTask.steps[activeSession.stepIndex];
      if (!step.done) toggleStep(currentTask.id, step.id);
      const nextStep = activeSession.stepIndex + 1;
      setData((current) => current.activeSession ? { ...current, activeSession: { ...current.activeSession, stepIndex: nextStep, completedSteps: current.activeSession.completedSteps + (step.done ? 0 : 1) } } : current);
      if (nextStep >= currentTask.steps.length) showToast('Micro-étapes terminées.');
      return;
    }
    finishCurrentTask();
  }

  function skipSessionStep() {
    if (!activeSession) return;
    const currentTask = tasks.find((task) => task.id === activeSession.taskIds[activeSession.taskIndex]);
    if (!currentTask) {
      finishSession('completed');
      return;
    }
    if (!currentTask.steps.length || activeSession.stepIndex >= currentTask.steps.length - 1) {
      finishCurrentTask();
      return;
    }
    setData((current) => current.activeSession ? { ...current, activeSession: { ...current.activeSession, stepIndex: current.activeSession.stepIndex + 1 } } : current);
    showToast('Étape passée pour le moment.');
  }

  function finishCurrentTask() {
    if (!activeSession) return;
    const currentTask = tasks.find((task) => task.id === activeSession.taskIds[activeSession.taskIndex]);
    if (!currentTask) {
      finishSession('completed');
      return;
    }
    completeTask(currentTask.id);
    const nextIndex = activeSession.taskIndex + 1;
    if (nextIndex >= activeSession.taskIds.length) {
      setData((current) => current.activeSession ? { ...current, activeSession: { ...current.activeSession, taskIndex: current.activeSession.taskIds.length, stepIndex: 0, completedTaskIds: [...current.activeSession.completedTaskIds, currentTask.id] } } : current);
      showToast('Tâche terminée. Tu peux continuer en concentration libre.');
      return;
    }
    setData((current) => current.activeSession ? { ...current, activeSession: { ...current.activeSession, taskIndex: nextIndex, stepIndex: 0, completedTaskIds: [...current.activeSession.completedTaskIds, ...(currentTask ? [currentTask.id] : [])] } } : current);
    showToast('Place à la prochaine tâche.');
  }

  function enterFocusMode() {
    updateSettings({ focusMode: true });
    if (document.documentElement.requestFullscreen) void document.documentElement.requestFullscreen().catch(() => undefined);
  }

  function splitCurrentStep() {
    if (!currentSessionTask || !currentStep) return;
    const first = window.prompt('Première action simple', currentStep.title);
    if (!first?.trim()) return;
    const second = window.prompt('Action suivante', 'Continuer doucement');
    if (!second?.trim()) return;
    setData((current) => ({ ...current, tasks: current.tasks.map((task) => task.id === currentSessionTask.id ? { ...task, steps: task.steps.flatMap((step) => step.id === currentStep.id ? [{ id: uid('step'), title: first.trim(), done: false }, { id: uid('step'), title: second.trim(), done: false }] : [step]) } : task) }));
    setOverlay(null);
    showToast('Étape découpée en deux actions.');
  }

  function chooseFreeAction(action: string) {
    setOverlay(null);
    showToast(`Commence par : ${action}`);
  }

  function resetData() {
    if (!window.confirm('Réinitialiser toutes les données locales ?')) return;
    setData({ tasks: [], sessions: [], activeSession: null, settings: defaultSettings });
    setOverlay(null);
    showToast('Données réinitialisées');
  }

  const filteredTasks = useMemo(() => {
    const search = taskSearch.trim().toLowerCase();
    return tasks.filter((task) => {
      const matchesSearch = !search || `${task.title} ${task.description} ${task.category}`.toLowerCase().includes(search);
      if (!matchesSearch) return false;
      if (taskFilter === 'done') return task.done;
      if (taskFilter === 'today') return task.date === localDate() && !task.done;
      if (taskFilter === 'upcoming') return task.date > localDate() && !task.done;
      return true;
    });
  }, [tasks, taskFilter, taskSearch]);

  const currentSessionTask = activeSession ? tasks.find((task) => task.id === activeSession.taskIds[activeSession.taskIndex]) : undefined;
  const currentStep = currentSessionTask?.steps[activeSession?.stepIndex ?? 0];

  return (
    <div className={`app-shell theme-${settings.theme} ${settings.focusMode ? 'focus-layout' : ''}`}>
      <main className="app-main">
        {settings.focusMode && activeSession ? <FocusScreen task={currentSessionTask} step={currentStep} session={activeSession} onResume={resumeSession} onPause={pauseSession} onAdvance={advanceSessionStep} onFinishTask={finishCurrentTask} onBlock={() => setOverlay('focus')} onExit={() => setOverlay('confirm')} /> : <>
          {page === 'home' && <HomePage name={settings.name} tasks={todayTasks} completedToday={completedToday} progress={dailyProgress} activeSession={activeSession} currentTask={currentSessionTask} onStart={() => { if (activeSession) { enterFocusMode(); return; } setSessionDraft((current) => ({ ...current, duration: settings.lastSessionDuration, breaks: settings.lastSessionBreaks, cycles: settings.lastSessionCycles })); setOverlay('session'); }} onResume={enterFocusMode} onBluetooth={() => setOverlay('device')} onCreate={openNewTask} onToggleTask={toggleTask} onOpenTasks={() => { setTaskFilter('today'); setPage('tasks'); }} onOpenQuests={() => setOverlay('quests')} />}
          {page === 'tasks' && <TasksPage tasks={filteredTasks} allTasks={tasks} filter={taskFilter} search={taskSearch} onFilter={setTaskFilter} onSearch={setTaskSearch} onCreate={openNewTask} onEdit={(task) => { setEditingTask(task); setOverlay('task'); }} onDelete={deleteTask} onToggle={toggleTask} onToggleStep={toggleStep} onStart={(taskId) => { if (activeSession) { enterFocusMode(); return; } setSessionDraft((current) => ({ ...current, taskIds: [taskId] })); setOverlay('session'); }} />} 
          {page === 'tools' && <ToolsPage onOpen={(next) => setOverlay(next)} onStats={() => setPage('stats')} />}
          {page === 'stats' && <StatsPage sessions={sessions} tasks={tasks} totalFocusMinutes={totalFocusMinutes} completedTasks={completedTasks} completedSteps={completedSteps} activeDays={activeDays} weeklyGoal={settings.weeklyGoal} onGoalChange={(goal) => updateSettings({ weeklyGoal: goal })} onHistory={() => setOverlay('history')} />}
          {page === 'profile' && <ProfilePage name={settings.name} tasks={tasks} sessions={sessions} onNameChange={(name) => updateSettings({ name })} onSettings={() => setOverlay('settings')} onDevice={() => setOverlay('device')} onHelp={() => setOverlay('help')} />}
        </>}
      </main>
      {!(settings.focusMode && activeSession) && <NavBar active={page} onChange={setPage} />}
      {overlay === 'task' && <TaskEditor task={editingTask} categories={settings.categories} onAddCategory={addCategory} onClose={() => { setReturnToSession(false); setOverlay(null); }} onSave={saveTask} />}
      {overlay === 'session' && <SessionSetup tasks={tasks.filter((task) => !task.done)} draft={sessionDraft} setDraft={setSessionDraft} onCreateTask={() => { setReturnToSession(true); setEditingTask(null); setOverlay('task'); }} onClose={() => setOverlay(null)} onStart={startSession} />}
      {overlay === 'focus' && <BlockModal hasTask={Boolean(currentSessionTask)} onClose={() => setOverlay(null)} seconds={focusSeconds} setSeconds={setFocusSeconds} onSplit={splitCurrentStep} onChooseAction={chooseFreeAction} onSkip={() => { setOverlay(null); skipSessionStep(); }} />}
      {overlay === 'confirm' && <ConfirmSessionModal onClose={() => setOverlay(null)} onConfirm={() => finishSession('stopped')} />}
      {overlay === 'history' && <HistoryModal sessions={sessions} tasks={tasks} filter={historyFilter} setFilter={setHistoryFilter} onClose={() => setOverlay(null)} />}
      {overlay === 'quests' && <QuestsModal sessions={sessions} tasks={tasks} completedSteps={completedSteps} totalFocusMinutes={totalFocusMinutes} onClose={() => setOverlay(null)} />}
      {overlay === 'badges' && <BadgesModal sessions={sessions} tasks={tasks} completedSteps={completedSteps} totalFocusMinutes={totalFocusMinutes} activeDays={activeDays} onClose={() => setOverlay(null)} />}
      {overlay === 'device' && <DeviceModal onClose={() => setOverlay(null)} />}
      {overlay === 'settings' && <SettingsModal settings={settings} onChange={updateSettings} onReset={resetData} onClose={() => setOverlay(null)} />}
      {overlay === 'help' && <HelpModal onClose={() => setOverlay(null)} />}
      {toast && <div className="toast"><CheckCircle2 size={18} />{toast}</div>}
    </div>
  );
}

function AppHeader({ eyebrow, title, subtitle, action }: { eyebrow?: string; title: string; subtitle?: string; action?: ReactNode }) {
  return <header className="app-header"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action}</header>;
}

function HomePage({ name, tasks, completedToday, progress, activeSession, currentTask, onStart, onResume, onBluetooth, onCreate, onToggleTask, onOpenTasks, onOpenQuests }: { name: string; tasks: Task[]; completedToday: number; progress: number; activeSession: ActiveSession | null; currentTask?: Task; onStart: () => void; onResume: () => void; onBluetooth: () => void; onCreate: () => void; onToggleTask: (id: string) => void; onOpenTasks: () => void; onOpenQuests: () => void }) {
  return <div className="page page-home"><AppHeader eyebrow="Bonjour" title={name ? `Clic, ${name}.` : 'Clic'} subtitle="Démarre, avance, termine." action={<IconButton label="Boîtier Bluetooth" onClick={onBluetooth}><Bluetooth size={20} /></IconButton>} />
    <section className="start-card"><div><span className="eyebrow">Prêt quand vous l'êtes</span><h2>Un petit pas<br />suffit.</h2></div><button className="start-button" type="button" onClick={onStart}><Play size={22} fill="currentColor" />START</button></section>
    <section className="soft-card focus-card"><div className="card-icon coral"><Target size={23} /></div><div className="card-copy"><div className="card-heading"><h3>Focus du jour</h3><button type="button" onClick={onOpenTasks}>Tout voir <ChevronRight size={15} /></button></div><p>{tasks.length ? `${completedToday} tâche${completedToday > 1 ? 's' : ''} sur ${tasks.length} terminée${tasks.length > 1 ? 's' : ''}` : 'Votre journée commence par une seule intention.'}</p><div className="progress-line"><ProgressBar value={progress} tone="coral" /><strong>{progress}%</strong></div></div></section>
    <section className={`resume-card ${activeSession ? 'active' : ''}`}><div className="resume-mark">{activeSession?.paused ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}</div><div className="resume-copy"><span className="eyebrow">{activeSession ? (activeSession.paused ? 'Session en pause' : 'Session en cours') : 'Reprendre ma session'}</span><h3>{activeSession ? currentTask?.title ?? (activeSession.taskIds.length ? 'Concentration libre' : 'Focus libre') : 'Rien en cours'}</h3><p>{activeSession ? `${formatTimer(activeSession.remaining)} restantes` : 'Lancez un focus de quelques minutes.'}</p></div>{activeSession ? <button className="button button-dark small" type="button" onClick={onResume}>{activeSession.paused ? 'Reprendre' : 'Voir ma session'}</button> : <button className="text-action" type="button" onClick={onStart}>Lancer un focus <ChevronRight size={16} /></button>}</section>
    <div className="section-title"><h2>Mes tâches</h2><button type="button" onClick={onOpenTasks}>Tout voir <ChevronRight size={16} /></button></div>
    {tasks.length ? <div className="compact-task-list">{tasks.slice(0, 3).map((task) => <CompactTask key={task.id} task={task} onToggle={onToggleTask} />)}</div> : <div className="empty-inline"><div><span className="eyebrow">Aujourd'hui</span><h3>Aucune tâche prévue</h3><p>Libérez votre esprit en déposant une première tâche ici.</p></div><button className="round-add" type="button" onClick={onCreate}><Plus size={20} /></button></div>}
    <div className="section-title tools-heading"><h2>Mes outils</h2><button type="button" onClick={onOpenQuests}>Quêtes <ChevronRight size={16} /></button></div>
    <div className="tool-strip"><div className="mini-tool lilac"><Layers3 size={23} /><span>Micro-<br />étapes</span></div><div className="mini-tool blue"><Timer size={23} /><span>Minuteur</span></div><div className="mini-tool gold"><Zap size={23} /><span>Je bloque</span></div></div>
  </div>;
}

function CompactTask({ task, onToggle }: { task: Task; onToggle: (id: string) => void }) {
  const stepDone = task.steps.filter((step) => step.done).length;
  return <div className="compact-task"><button className="check-button" type="button" onClick={() => onToggle(task.id)}>{task.done ? <Check size={15} /> : <Circle size={21} />}</button><div className="compact-copy"><h3>{task.title}</h3><p>{task.duration ? `${task.duration} min` : 'Sans durée'}{task.category ? ` · ${task.category}` : ''}{task.steps.length ? ` · ${stepDone}/${task.steps.length}` : ''}</p></div><Play size={16} fill="currentColor" /> </div>;
}

function TasksPage({ tasks, allTasks, filter, search, onFilter, onSearch, onCreate, onEdit, onDelete, onToggle, onToggleStep, onStart }: { tasks: Task[]; allTasks: Task[]; filter: TaskFilter; search: string; onFilter: (filter: TaskFilter) => void; onSearch: (value: string) => void; onCreate: () => void; onEdit: (task: Task) => void; onDelete: (id: string) => void; onToggle: (id: string) => void; onToggleStep: (taskId: string, stepId: string) => void; onStart: (id: string) => void }) {
  const filters: Array<{ id: TaskFilter; label: string; count: number }> = [
    { id: 'today', label: "Aujourd'hui", count: allTasks.filter((task) => task.date === localDate() && !task.done).length },
    { id: 'upcoming', label: 'À venir', count: allTasks.filter((task) => task.date > localDate() && !task.done).length },
    { id: 'all', label: 'Toutes', count: allTasks.length },
    { id: 'done', label: 'Terminées', count: allTasks.filter((task) => task.done).length },
  ];
  return <div className="page"><AppHeader title="Tâches" subtitle="Organiser, planifier, avancer." action={<IconButton label="Filtres" onClick={() => onFilter('all')}><SlidersHorizontal size={20} /></IconButton>} />
    <label className="search-field"><Search size={20} /><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Rechercher une tâche" /></label>
    <div className="filter-row">{filters.map((item) => <button key={item.id} className={filter === item.id ? 'selected' : ''} type="button" onClick={() => onFilter(item.id)}>{item.label}<span>{item.count}</span></button>)}</div>
    <div className="task-list">{tasks.length ? tasks.map((task) => <TaskCard key={task.id} task={task} onEdit={onEdit} onDelete={onDelete} onToggle={onToggle} onToggleStep={onToggleStep} onStart={onStart} />) : <EmptyState icon={ListChecks} title={filter === 'done' ? 'Pas encore de tâche terminée' : 'Votre liste est vide'} description="Créez une tâche qui vous semble assez petite pour commencer maintenant." action="Ajouter une tâche" onAction={onCreate} />}</div>
    <button className="button button-coral floating-add" type="button" onClick={onCreate}><Plus size={19} />Ajouter une tâche</button>
  </div>;
}

function TaskCard({ task, onEdit, onDelete, onToggle, onToggleStep, onStart }: { task: Task; onEdit: (task: Task) => void; onDelete: (id: string) => void; onToggle: (id: string) => void; onToggleStep: (taskId: string, stepId: string) => void; onStart: (id: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const stepDone = task.steps.filter((step) => step.done).length;
  const progress = task.steps.length ? Math.round((stepDone / task.steps.length) * 100) : task.done ? 100 : 0;
  return <article className={`task-card ${task.done ? 'completed' : ''}`}><div className="task-card-top"><button className="check-button large" type="button" onClick={() => onToggle(task.id)}>{task.done ? <Check size={17} /> : <Circle size={24} />}</button><div className="task-card-title"><h3>{task.title}</h3><p>{task.description || 'Pas de description'}</p></div><IconButton label="Modifier la tâche" onClick={() => onEdit(task)}><MoreHorizontal size={20} /></IconButton></div><div className="task-meta"><span><Clock3 size={15} />{task.duration ? `${task.duration} min` : 'Libre'}</span><span><CalendarDays size={15} />{dateLabel(task.date)}</span>{task.category && <span>{task.category}</span>}<button type="button" onClick={() => onStart(task.id)}><Play size={14} fill="currentColor" />Focus</button></div>{task.steps.length > 0 && <><button className="steps-toggle" type="button" onClick={() => setExpanded(!expanded)}><span><Layers3 size={16} />{stepDone}/{task.steps.length} micro-étapes</span><ChevronDown size={16} className={expanded ? 'rotate' : ''} /></button><ProgressBar value={progress} />{expanded && <div className="steps-list">{task.steps.map((step) => <div className="step-row" key={step.id}><button className={`step-check ${step.done ? 'done' : ''}`} type="button" onClick={() => onToggleStep(task.id, step.id)}>{step.done && <Check size={13} />}</button><span className={step.done ? 'done-text' : ''}>{step.title}</span></div>)}</div>}</>}<div className="task-actions"><button type="button" onClick={() => onEdit(task)}><Pencil size={14} />Modifier</button><button type="button" onClick={() => onDelete(task.id)}><Trash2 size={14} />Supprimer</button></div></article>;
}

function ToolsPage({ onOpen, onStats }: { onOpen: (overlay: Exclude<Overlay, 'task' | 'session' | 'focus' | 'confirm' | 'settings' | 'help' | null>) => void; onStats: () => void }) {
  return <div className="page"><AppHeader title="Outils" subtitle="Tout pour rester concentré." action={<IconButton label="Rechercher un outil" onClick={() => onOpen('history')}><Search size={20} /></IconButton>} />
    <section><span className="eyebrow section-eyebrow">Productivité</span><div className="productivity-grid"><ToolTile icon={Layers3} label="Micro-étapes" tone="lilac" onClick={() => onOpen('quests')} /><ToolTile icon={Timer} label="Minuteur" tone="blue" onClick={() => onOpen('history')} /><ToolTile icon={Zap} label="Mode focus" tone="gold" onClick={() => onOpen('device')} /></div></section>
    <section><span className="eyebrow section-eyebrow">Suivi</span><div className="two-grid"><FeatureTile icon={History} title="Historique" description="Mes sessions et mes tâches" onClick={() => onOpen('history')} /><FeatureTile icon={BarChart3} title="Statistiques" description="Suivre ma progression" onClick={onStats} /></div></section>
    <section><span className="eyebrow section-eyebrow">Progression</span><div className="two-grid"><FeatureTile icon={Target} title="Quêtes" description="Avancer à son rythme" onClick={() => onOpen('quests')} /><FeatureTile icon={Trophy} title="Badges" description="Mes réussites" onClick={() => onOpen('badges')} /></div></section>
    <section><span className="eyebrow section-eyebrow">Matériel</span><button className="device-banner" type="button" onClick={() => onOpen('device')}><Bluetooth size={25} /><div><strong>Boîtier Clic</strong><span>Créer le lien avec mon bouton</span></div><ChevronRight size={20} /></button></section>
  </div>;
}

function ToolTile({ icon: Icon, label, tone, onClick }: { icon: LucideIcon; label: string; tone: string; onClick: () => void }) { return <button className={`tool-tile ${tone}`} type="button" onClick={onClick}><Icon size={31} /><strong>{label}</strong></button>; }
function FeatureTile({ icon: Icon, title, description, onClick }: { icon: LucideIcon; title: string; description: string; onClick: () => void }) { return <button className="feature-tile" type="button" onClick={onClick}><Icon size={28} /><div><strong>{title}</strong><span>{description}</span></div><ChevronRight size={18} /></button>; }

function StatsPage({ sessions, tasks, totalFocusMinutes, completedTasks, completedSteps, activeDays, weeklyGoal, onGoalChange, onHistory }: { sessions: SessionLog[]; tasks: Task[]; totalFocusMinutes: number; completedTasks: number; completedSteps: number; activeDays: number; weeklyGoal: number; onGoalChange: (goal: number) => void; onHistory: () => void }) {
  const weekSessions = sessions.filter((session) => Date.now() - session.startedAt < 7 * 24 * 60 * 60 * 1000);
  const weekMinutes = weekSessions.reduce((sum, session) => sum + Math.round(session.duration / 60), 0);
  const weekProgress = Math.min(100, Math.round((weekMinutes / Math.max(1, weeklyGoal)) * 100));
  const average = sessions.length ? Math.round(totalFocusMinutes / sessions.length) : 0;
  const dayValues = Array.from({ length: 7 }, (_, index) => {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - (6 - index));
    const key = localDate(day.getTime());
    return { label: day.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', ''), minutes: sessions.filter((session) => localDate(session.startedAt) === key).reduce((sum, session) => sum + Math.round(session.duration / 60), 0) };
  });
  const maxDay = Math.max(30, ...dayValues.map((day) => day.minutes));
  return <div className="page"><AppHeader title="Statistiques" subtitle="Observer sa progression, sans pression." action={<IconButton label="Historique" onClick={onHistory}><CalendarDays size={20} /></IconButton>} />
    <div className="period-tabs"><button className="selected" type="button">7 jours</button><button type="button">30 jours</button><button type="button">Tout</button></div>
    <div className="stats-top"><div className="stat-card cream"><Clock3 size={22} /><span>Temps de focus</span><strong>{formatMinutes(totalFocusMinutes)}</strong><small>{sessions.length ? `${average} min en moyenne` : 'Votre première session apparaîtra ici'}</small></div><div className="stat-card lilac"><CheckCircle2 size={22} /><span>Tâches terminées</span><strong>{completedTasks}</strong><small>Sur {tasks.length} tâche{tasks.length > 1 ? 's' : ''}</small></div></div>
    <section className="chart-card"><div className="chart-heading"><div><span className="eyebrow">Cette semaine</span><h2>Temps de focus par jour</h2></div><strong>{formatMinutes(weekMinutes)}</strong></div><div className="bar-chart">{dayValues.map((day) => <div className="bar-column" key={day.label}><div className="bar-value" style={{ height: `${Math.max(4, (day.minutes / maxDay) * 100)}%` }} title={`${day.minutes} minutes`} /><span>{day.label}</span></div>)}</div>{!sessions.length && <div className="chart-empty">Vos vraies sessions feront grandir ce graphique.</div>}</section>
    <section><div className="section-title"><h2>Mes indicateurs</h2></div><div className="indicator-list"><Indicator icon={Target} label="Taux de réalisation" value={tasks.length ? `${Math.round((completedTasks / tasks.length) * 100)} %` : '0 %'} /><Indicator icon={Zap} label="Micro-étapes terminées" value={`${completedSteps}`} /><Indicator icon={CalendarDays} label="Jours actifs" value={`${activeDays}`} /></div></section>
    <section className="goal-card"><div className="goal-head"><div><span className="eyebrow">Objectif hebdomadaire</span><h2>{formatMinutes(weeklyGoal)} de concentration</h2></div><input aria-label="Objectif hebdomadaire en minutes" type="number" min="15" step="15" value={weeklyGoal} onChange={(event) => onGoalChange(Math.max(15, Number(event.target.value) || 15))} /></div><ProgressBar value={weekProgress} tone="lilac" /><p>{formatMinutes(weekMinutes)} réalisés cette semaine · {weekProgress}%</p></section>
  </div>;
}

function Indicator({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) { return <div className="indicator"><Icon size={23} /><strong>{label}</strong><span>{value}</span><ChevronRight size={18} /></div>; }

function ProfilePage({ name, tasks, sessions, onNameChange, onSettings, onDevice, onHelp }: { name: string; tasks: Task[]; sessions: SessionLog[]; onNameChange: (name: string) => void; onSettings: () => void; onDevice: () => void; onHelp: () => void }) {
  const [draftName, setDraftName] = useState(name);
  return <div className="page"><AppHeader title="Profil" subtitle="Votre espace pour avancer à votre rythme." action={<IconButton label="Paramètres" onClick={onSettings}><Settings size={20} /></IconButton>} /><section className="profile-hero"><div className="avatar">{(name || 'C').slice(0, 1).toUpperCase()}</div><div><span className="eyebrow">Votre espace</span><h2>{name || 'Votre prénom'}</h2><p>Pas de compte, pas de pression.</p></div></section><div className="name-editor"><label>Prénom ou pseudonyme<input value={draftName} onChange={(event) => setDraftName(event.target.value)} placeholder="Comment vous appeler ?" /></label><button className="button button-dark" type="button" onClick={() => onNameChange(draftName.trim())}><Check size={16} />Enregistrer</button></div><div className="profile-stats"><div><strong>{tasks.filter((task) => task.done).length}</strong><span>Tâches terminées</span></div><div><strong>{sessions.length}</strong><span>Sessions</span></div><div><strong>{new Set(sessions.map((session) => localDate(session.startedAt))).size}</strong><span>Jours actifs</span></div></div><div className="profile-menu"><button type="button" onClick={onSettings}><Settings size={20} /><span>Personnaliser Clic</span><ChevronRight size={18} /></button><button type="button" onClick={onDevice}><Bluetooth size={20} /><span>Boîtier physique</span><ChevronRight size={18} /></button><button type="button" onClick={onHelp}><CircleHelp size={20} /><span>À propos et aide</span><ChevronRight size={18} /></button></div><div className="offline-note"><WifiOff size={18} /><span>Vos données restent sur cet appareil.</span></div></div>;
}

function NavBar({ active, onChange }: { active: Page; onChange: (page: Page) => void }) { return <nav className="bottom-nav">{navItems.map(({ id, label, icon: Icon }) => <button key={id} className={active === id ? 'active' : ''} type="button" onClick={() => onChange(id)}><Icon size={22} /><span>{label}</span></button>)}</nav>; }

function ModalShell({ title, subtitle, onClose, children, wide = false }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode; wide?: boolean }) { return <div className="modal-backdrop"><div className={`modal-sheet ${wide ? 'wide' : ''}`}><div className="modal-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><IconButton label="Fermer" onClick={onClose}><X size={20} /></IconButton></div>{children}</div></div>; }

function TaskEditor({ task, categories, onAddCategory, onClose, onSave }: { task: Task | null; categories: string[]; onAddCategory: (category: string) => string; onClose: () => void; onSave: (draft: TaskDraft) => void }) {
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [date, setDate] = useState(task?.date ?? localDate());
  const [duration, setDuration] = useState(task?.duration ? String(task.duration) : '');
  const [category, setCategory] = useState(task?.category ?? '');
  const [steps, setSteps] = useState<MicroStep[]>(task?.steps ?? []);
  const [stepInput, setStepInput] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(Boolean(task?.description || task?.duration || task?.category || task?.steps.length));
  const addStep = () => { if (!stepInput.trim()) return; setSteps((current) => [...current, { id: uid('step'), title: stepInput.trim(), done: false }]); setStepInput(''); };
  const addCategory = () => { const value = window.prompt('Nom de la catégorie'); if (!value?.trim()) return; setCategory(onAddCategory(value)); };
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); onSave({ title, description, date, duration: Number(duration) || 0, category, steps, done: task?.done ?? false }); };
  return <ModalShell title={task ? 'Modifier la tâche' : 'Nouvelle tâche'} subtitle="La rendre plus petite, c’est déjà commencer." onClose={onClose} wide><form className="form-stack" onSubmit={submit}><label>Nom de la tâche<input autoFocus required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ex. Relire le chapitre 2" /></label><label>Date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label><button className="advanced-toggle" type="button" onClick={() => setShowAdvanced(!showAdvanced)}><span>{showAdvanced ? 'Masquer les options' : 'Ajouter des détails'}</span><ChevronDown size={16} className={showAdvanced ? 'rotate' : ''} /></button>{showAdvanced && <div className="advanced-fields"><label>Description <span className="muted">facultative</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Ce qui doit être fait, en quelques mots" rows={3} /></label><div className="form-grid"><label>Durée <span className="muted">en minutes</span><input type="number" min="0" value={duration} onChange={(event) => setDuration(event.target.value)} placeholder="25" /></label><label>Catégorie<select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">Sans catégorie</option>{categories.map((item) => <option key={item}>{item}</option>)}</select><button className="inline-link" type="button" onClick={addCategory}><Plus size={14} />Créer une catégorie</button></label></div><div className="form-section"><div className="form-section-head"><div><strong>Micro-étapes</strong><span>Ajoutez-les une par une, simplement.</span></div><Layers3 size={20} /></div><div className="step-input"><input value={stepInput} onChange={(event) => setStepInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addStep(); } }} placeholder="Ex. Sortir mon cahier" /><button type="button" onClick={addStep}><Plus size={17} /></button></div>{steps.length > 0 && <div className="draft-steps">{steps.map((step, index) => <div key={step.id}><GripVertical size={16} /><span>{index + 1}</span><input value={step.title} onChange={(event) => setSteps((current) => current.map((item) => item.id === step.id ? { ...item, title: event.target.value } : item))} /><button aria-label="Supprimer la micro-étape" type="button" onClick={() => setSteps((current) => current.filter((item) => item.id !== step.id))}><X size={15} /></button></div>)}</div>}</div></div>}<div className="modal-actions"><button className="button button-ghost" type="button" onClick={onClose}>Annuler</button><button className="button button-coral" type="submit"><Check size={17} />{task ? 'Enregistrer' : 'Ajouter'}</button></div></form></ModalShell>;
}

function formatDurationLabel(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  if (hours) return `${hours} h ${String(minutes).padStart(2, '0')}`;
  if (rest) return `${minutes} min ${String(rest).padStart(2, '0')} s`;
  return `${minutes} min`;
}

function SessionSetup({ tasks, draft, setDraft, onCreateTask, onClose, onStart }: { tasks: Task[]; draft: { taskIds: string[]; duration: number; customDuration: string; breaks: boolean; cycles: number }; setDraft: (draft: { taskIds: string[]; duration: number; customDuration: string; breaks: boolean; cycles: number }) => void; onCreateTask: () => void; onClose: () => void; onStart: (durationOverride?: number) => void }) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showDuration, setShowDuration] = useState(false);
  const toggle = (id: string) => setDraft({ ...draft, taskIds: draft.taskIds.includes(id) ? draft.taskIds.filter((taskId) => taskId !== id) : [...draft.taskIds, id] });
  const setDuration = (seconds: number) => setDraft({ ...draft, duration: seconds / 60, customDuration: '' });
  return <><ModalShell title="Préparer un focus" subtitle="Choisis juste ce qui compte maintenant." onClose={onClose} wide><div className="session-form"><div className="session-intro"><div className="session-orb"><Timer size={28} /></div><div><strong>{draft.taskIds.length ? `${draft.taskIds.length} tâche${draft.taskIds.length > 1 ? 's' : ''} sélectionnée${draft.taskIds.length > 1 ? 's' : ''}` : 'Focus rapide'}</strong><span>Le temps choisi couvre toute la session.</span></div></div><button className="duration-row" type="button" onClick={() => setShowDuration(true)}><span><Timer size={18} />Durée</span><strong>{formatDurationLabel(draft.duration * 60)}<ChevronRight size={17} /></strong></button><div className="field-group"><div className="field-label"><strong>Tâches à accompagner</strong><span>facultatif</span></div><div className="session-task-list">{tasks.length ? <>{tasks.map((task) => <button className={draft.taskIds.includes(task.id) ? 'selected' : ''} key={task.id} type="button" onClick={() => toggle(task.id)}><span className="session-task-check">{draft.taskIds.includes(task.id) && <Check size={13} />}</span><span><strong>{task.title}</strong><small>{task.duration ? `${task.duration} min` : 'Sans durée'} · {task.steps.length} micro-étape{task.steps.length > 1 ? 's' : ''}</small></span></button>)}<button className="add-task-inline" type="button" onClick={onCreateTask}><Plus size={17} />Ajouter une tâche</button></> : <div className="session-empty"><ListChecks size={22} /><strong>Aucune tâche ouverte</strong><span>Tu peux lancer un focus libre ou créer une tâche.</span><button className="button button-coral" type="button" onClick={onCreateTask}><Plus size={16} />Créer une tâche</button><button className="text-action" type="button" onClick={() => setDraft({ ...draft, taskIds: [] })}>Ou lancer un focus libre</button></div>}</div></div><button className="advanced-toggle" type="button" onClick={() => setShowAdvanced(!showAdvanced)}><span>Options avancées</span><ChevronDown size={16} className={showAdvanced ? 'rotate' : ''} /></button>{showAdvanced && <div className="advanced-session-options"><div className="setting-row"><div><strong>Pauses entre les cycles</strong><span>Pause de 5 minutes</span></div><button className={`toggle ${draft.breaks ? 'on' : ''}`} type="button" aria-label="Activer les pauses" onClick={() => setDraft({ ...draft, breaks: !draft.breaks })}><span /></button></div><div className="setting-row"><div><strong>Nombre de cycles</strong><span>Pour garder un rythme doux</span></div><div className="stepper"><button type="button" onClick={() => setDraft({ ...draft, cycles: Math.max(1, draft.cycles - 1) })}><Minus size={15} /></button><strong>{draft.cycles}</strong><button type="button" onClick={() => setDraft({ ...draft, cycles: Math.min(8, draft.cycles + 1) })}><Plus size={15} /></button></div></div></div>}<button className="button button-coral full" type="button" onClick={() => onStart()}><Play size={18} fill="currentColor" />Démarrer le focus</button></div></ModalShell>{showDuration && <DurationPicker seconds={draft.duration * 60} onClose={() => setShowDuration(false)} onStart={(seconds) => { setDuration(seconds); setShowDuration(false); onStart(seconds / 60); }} />}</>;
}

function DurationPicker({ seconds, onClose, onStart }: { seconds: number; onClose: () => void; onStart: (seconds: number) => void }) {
  const [digits, setDigits] = useState(String(Math.round(seconds)).padStart(6, '0').slice(-6));
  const raw = digits.padStart(6, '0').slice(-6);
  const hours = Number(raw.slice(0, 2));
  const minutes = Number(raw.slice(2, 4));
  const secs = Number(raw.slice(4, 6));
  const totalSeconds = Math.min(99 * 3600 + 59 * 60 + 59, hours * 3600 + minutes * 60 + secs);
  const press = (value: string) => setDigits((current) => `${current}${value}`.slice(-6));
  const erase = () => setDigits((current) => current.slice(0, -1).padStart(6, '0'));
  return <ModalShell title="Durée" subtitle="Règle ton temps comme une horloge." onClose={onClose}><div className="duration-display"><div><strong>{String(Math.floor(totalSeconds / 3600)).padStart(2, '0')}</strong><span>Heures</span></div><b>:</b><div><strong>{String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0')}</strong><span>Minutes</span></div><b>:</b><div><strong>{String(totalSeconds % 60).padStart(2, '0')}</strong><span>Secondes</span></div></div><div className="quick-durations">{[['1m', 60], ['5m', 300], ['10m', 600], ['15m', 900]].map(([label, value]) => <button key={label} type="button" onClick={() => { setDigits(String(Number(value)).padStart(6, '0')); }}>{label}</button>)}</div><button className="button button-coral full" type="button" disabled={totalSeconds === 0} onClick={() => onStart(totalSeconds)}>Commencer</button><div className="numeric-pad">{['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'].map((key) => <button key={key} type="button" onClick={() => press(key)}>{key}</button>)}<button type="button" onClick={erase}><Trash2 size={18} /></button></div></ModalShell>;
}

function FocusScreen({ task, step, session, onResume, onPause, onAdvance, onFinishTask, onBlock, onExit }: { task?: Task; step?: MicroStep; session: ActiveSession; onResume: () => void; onPause: () => void; onAdvance: () => void; onFinishTask: () => void; onBlock: () => void; onExit: () => void }) {
  const totalSteps = task?.steps.length ?? 0;
  const stepIsComplete = Boolean(task && totalSteps > 0 && session.stepIndex >= totalSteps);
  const progress = session.duration ? Math.min(1, Math.max(0, (session.duration - session.remaining) / session.duration)) : 0;
  const encouragement = progress >= 1 ? 'Bien joué.' : progress >= .5 ? 'Déjà la moitié.' : 'Commence doucement.';
  const circumference = 2 * Math.PI * 112;
  return <div className="focus-screen"><button className="focus-close" type="button" aria-label="Quitter la session" onClick={onExit}><X size={21} /></button><div className="focus-content"><div className="focus-ring"><svg viewBox="0 0 240 240" aria-hidden="true"><circle className="ring-background" cx="120" cy="120" r="112" /><circle className="ring-progress" cx="120" cy="120" r="112" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress)} /></svg><div className="focus-ring-center"><strong>{formatTimer(session.remaining)}</strong><span>restantes</span></div></div><div className="focus-title"><h2>{task?.title ?? 'Focus libre'}</h2>{task && <p>Étape {Math.min(session.stepIndex + 1, totalSteps)} sur {totalSteps} · {step?.title ?? (stepIsComplete ? 'Étapes terminées' : 'À commencer')}</p>}<span>{encouragement}</span></div>{task && totalSteps > 0 && <button className={`focus-step-card ${stepIsComplete ? 'complete' : ''}`} type="button" onClick={stepIsComplete ? onFinishTask : onAdvance}><span className={`focus-step-check ${stepIsComplete ? 'checked' : ''}`}>{stepIsComplete && <Check size={20} />}</span><span>{stepIsComplete ? 'Terminer la tâche' : step?.title ?? 'Étape suivante'}</span><ChevronRight size={18} /></button>}<div className="focus-actions"><button className="focus-main-button" type="button" onClick={session.paused ? onResume : onPause}>{session.paused ? <Play size={22} fill="currentColor" /> : <Pause size={22} fill="currentColor" />}{session.paused ? 'Reprendre' : 'Pause'}</button><button className="focus-secondary-button" type="button" onClick={onBlock}><CircleHelp size={19} />Je bloque</button></div></div></div>;
}

function BlockModal({ hasTask, onClose, seconds, setSeconds, onSplit, onChooseAction, onSkip }: { hasTask: boolean; onClose: () => void; seconds: number; setSeconds: (value: number) => void; onSplit: () => void; onChooseAction: (action: string) => void; onSkip: () => void }) {
  const [running, setRunning] = useState(false);
  useEffect(() => { if (!running || seconds <= 0) return; const timer = window.setInterval(() => setSeconds(Math.max(0, seconds - 1)), 1000); return () => window.clearInterval(timer); }, [running, seconds, setSeconds]);
  const options = hasTask ? [{ icon: Layers3, title: 'Découper cette étape', description: 'La transformer en deux actions plus simples.', action: onSplit }, { icon: Timer, title: '2 minutes seulement', description: running ? `Encore ${formatTimer(seconds)}` : 'Commencer juste pendant deux minutes.', action: () => setRunning(!running) }, { icon: SkipForward, title: 'Passer cette étape', description: 'La laisser de côté sans la valider.', action: onSkip }] : ['Ouvrir le document', 'Écrire une première phrase', 'Rassembler le matériel', 'Faire juste le premier geste'].map((title) => ({ icon: Sparkles, title, description: 'Une action simple pour amorcer le mouvement.', action: () => onChooseAction(title) }));
  return <ModalShell title="Je bloque" subtitle="Pas besoin de forcer. Choisis un chemin plus doux." onClose={onClose}><div className="block-options">{options.map((option) => <button type="button" key={option.title} onClick={option.action}><div className="option-icon lilac"><option.icon size={21} /></div><div><strong>{option.title}</strong><span>{option.description}</span></div><ChevronRight size={18} /></button>)}</div></ModalShell>;
}

function ConfirmSessionModal({ onClose, onConfirm }: { onClose: () => void; onConfirm: () => void }) { return <ModalShell title="Terminer la session ?" subtitle="Le temps travaillé est gardé." onClose={onClose}><div className="modal-actions confirm-actions"><button className="button button-ghost" type="button" onClick={onClose}>Continuer</button><button className="button button-coral" type="button" onClick={onConfirm}>Terminer</button></div></ModalShell>; }

function HistoryModal({ sessions, tasks, filter, setFilter, onClose }: { sessions: SessionLog[]; tasks: Task[]; filter: 'all' | 'week' | 'month'; setFilter: (filter: 'all' | 'week' | 'month') => void; onClose: () => void }) {
  const filtered = sessions.filter((session) => filter === 'all' || Date.now() - session.startedAt < (filter === 'week' ? 7 : 30) * 24 * 60 * 60 * 1000);
  return <ModalShell title="Historique" subtitle="Vos vrais moments de concentration." onClose={onClose}><div className="filter-row compact"><button className={filter === 'week' ? 'selected' : ''} type="button" onClick={() => setFilter('week')}>7 jours</button><button className={filter === 'month' ? 'selected' : ''} type="button" onClick={() => setFilter('month')}>30 jours</button><button className={filter === 'all' ? 'selected' : ''} type="button" onClick={() => setFilter('all')}>Tout</button></div>{filtered.length ? <div className="history-list">{filtered.map((session) => <div className="history-item" key={session.id}><div className="history-date"><strong>{new Date(session.startedAt).toLocaleDateString('fr-FR', { day: 'numeric' })}</strong><span>{new Date(session.startedAt).toLocaleDateString('fr-FR', { month: 'short' })}</span></div><div><strong>{session.taskIds.length ? session.taskIds.map((id) => tasks.find((task) => task.id === id)?.title ?? 'Tâche supprimée').join(', ') : 'Focus libre'}</strong><span>{formatMinutes(Math.round(session.duration / 60))} · {session.completedSteps} micro-étape{session.completedSteps > 1 ? 's' : ''}</span></div><span className={`status-pill ${session.status}`}>{session.status === 'completed' ? 'Terminé' : 'Arrêté'}</span></div>)}</div> : <EmptyState icon={History} title="Pas encore d'historique" description="Votre première session terminée apparaîtra ici." />}</ModalShell>;
}

function QuestsModal({ sessions, tasks, completedSteps, totalFocusMinutes, onClose }: { sessions: SessionLog[]; tasks: Task[]; completedSteps: number; totalFocusMinutes: number; onClose: () => void }) {
  const today = localDate();
  const todayTasks = tasks.filter((task) => task.createdAt && localDate(task.createdAt) === today).length;
  const todaySessions = sessions.filter((session) => localDate(session.startedAt) === today).length;
  const quests = [{ icon: Plus, title: 'Créer sa première tâche', description: 'Déposer une intention pour aujourd’hui.', value: Math.min(todayTasks, 1), target: 1 }, { icon: CheckCircle2, title: 'Terminer une tâche', description: 'Faire avancer une chose jusqu’au bout.', value: Math.min(tasks.filter((task) => task.done && localDate(task.completedAt ?? 0) === today).length, 1), target: 1 }, { icon: Timer, title: 'Réaliser une session', description: 'S’offrir un moment de concentration.', value: Math.min(todaySessions, 1), target: 1 }, { icon: Layers3, title: 'Valider trois micro-étapes', description: 'Avancer en petits mouvements.', value: Math.min(completedSteps, 3), target: 3 }, { icon: Clock3, title: 'Atteindre 25 minutes', description: 'Un focus calme, à votre mesure.', value: Math.min(totalFocusMinutes, 25), target: 25 }];
  return <ModalShell title="Quêtes" subtitle="Des repères, jamais des reproches." onClose={onClose}><div className="quest-list">{quests.map((quest) => <div className={`quest-item ${quest.value >= quest.target ? 'complete' : ''}`} key={quest.title}><div className="quest-icon"><quest.icon size={19} /></div><div className="quest-main"><div><strong>{quest.title}</strong><span>{quest.description}</span></div><b>{quest.value}/{quest.target}</b><ProgressBar value={(quest.value / quest.target) * 100} tone="lilac" /></div></div>)}</div></ModalShell>;
}

function BadgesModal({ sessions, tasks, completedSteps, totalFocusMinutes, activeDays, onClose }: { sessions: SessionLog[]; tasks: Task[]; completedSteps: number; totalFocusMinutes: number; activeDays: number; onClose: () => void }) {
  const badges = [{ icon: Play, title: 'Premier Clic', rule: 'Première session réalisée', unlocked: sessions.length > 0 }, { icon: Layers3, title: 'Premier pas', rule: 'Première micro-étape terminée', unlocked: completedSteps > 0 }, { icon: Flag, title: 'Mission accomplie', rule: 'Première tâche terminée', unlocked: tasks.some((task) => task.done) }, { icon: Zap, title: 'En mouvement', rule: 'Cinq tâches terminées', unlocked: tasks.filter((task) => task.done).length >= 5 }, { icon: Clock3, title: 'Une heure de focus', rule: '60 minutes cumulées', unlocked: totalFocusMinutes >= 60 }, { icon: Sparkles, title: 'Concentration', rule: '10 heures cumulées', unlocked: totalFocusMinutes >= 600 }, { icon: CalendarDays, title: 'Régularité', rule: 'Trois jours actifs', unlocked: activeDays >= 3 }, { icon: Trophy, title: 'Persévérance', rule: 'Sept jours actifs', unlocked: activeDays >= 7 }];
  return <ModalShell title="Badges" subtitle="Chaque petite avancée compte." onClose={onClose}><div className="badge-grid">{badges.map((badge) => <div className={`badge-card ${badge.unlocked ? 'unlocked' : ''}`} key={badge.title}><div className="badge-icon"><badge.icon size={25} /></div><strong>{badge.title}</strong><span>{badge.rule}</span>{badge.unlocked && <CheckCircle2 size={15} />}</div>)}</div></ModalShell>;
}

function DeviceModal({ onClose }: { onClose: () => void }) { return <ModalShell title="Boîtier Clic" subtitle="Une commande simple, sans sortir de votre rythme." onClose={onClose}><div className="device-preview"><div className="device-shape"><div className="device-dot" /><div className="device-button" /></div><div className="device-status"><span className="status-dot" />Non connecté</div><p>La connexion Bluetooth sera activée lorsque le véritable boîtier sera intégré. Clic ne simule jamais une connexion.</p></div><div className="device-actions"><button className="button button-dark" type="button" onClick={() => undefined}><Bluetooth size={17} />Connecter</button><button className="button button-ghost" type="button" onClick={() => undefined}>Tester</button></div><div className="command-list"><div><span>1 clic</span><strong>Étape suivante</strong></div><div><span>2 clics</span><strong>Terminer la tâche</strong></div><div><span>Appui long</span><strong>Pause ou reprise</strong></div></div><div className="connection-help"><CircleHelp size={18} /><span>Gardez le boîtier à proximité et ouvrez les permissions Bluetooth de votre téléphone.</span></div></ModalShell>; }

function SettingsModal({ settings, onChange, onReset, onClose }: { settings: Settings; onChange: (patch: Partial<Settings>) => void; onReset: () => void; onClose: () => void }) { return <ModalShell title="Paramètres" subtitle="Une expérience qui vous ressemble." onClose={onClose}><div className="settings-stack"><div className="settings-block"><div className="settings-block-title"><Moon size={19} /><strong>Apparence</strong></div><div className="theme-grid">{(['night', 'dawn', 'mint', 'slate'] as Theme[]).map((theme) => <button key={theme} className={`theme-choice ${theme} ${settings.theme === theme ? 'selected' : ''}`} type="button" onClick={() => onChange({ theme })}><span />{theme === 'night' ? 'Nuit' : theme === 'dawn' ? 'Aube' : theme === 'mint' ? 'Menthe' : 'Ardoise'}</button>)}</div></div><div className="settings-block"><div className="settings-block-title"><Timer size={19} /><strong>Focus par défaut</strong></div><div className="form-grid"><label>Durée<input type="number" min="1" value={settings.defaultDuration} onChange={(event) => onChange({ defaultDuration: Math.max(1, Number(event.target.value) || 1) })} /></label><label>Pause<input type="number" min="0" value={settings.breakDuration} onChange={(event) => onChange({ breakDuration: Math.max(0, Number(event.target.value) || 0) })} /></label></div></div><SettingToggle icon={Volume2} title="Sons" description="Un signal discret quand une session se termine." value={settings.sound} onChange={() => onChange({ sound: !settings.sound })} /><SettingToggle icon={Vibrate} title="Vibrations" description="Utiliser le retour haptique quand il est disponible." value={settings.vibration} onChange={() => onChange({ vibration: !settings.vibration })} /><SettingToggle icon={Bell} title="Notifications" description="Recevoir un rappel local pour vos sessions." value={settings.notifications} onChange={() => onChange({ notifications: !settings.notifications })} /><div className="settings-link"><div><strong>Mode concentration</strong><span>Masquer la navigation pendant une session.</span></div><button className={`toggle ${settings.focusMode ? 'on' : ''}`} type="button" onClick={() => onChange({ focusMode: !settings.focusMode })}><span /></button></div><button className="danger-button" type="button" onClick={onReset}><Trash2 size={16} />Réinitialiser les données locales</button></div></ModalShell>; }
function SettingToggle({ icon: Icon, title, description, value, onChange }: { icon: LucideIcon; title: string; description: string; value: boolean; onChange: () => void }) { return <div className="settings-link"><div className="setting-with-icon"><Icon size={19} /><div><strong>{title}</strong><span>{description}</span></div></div><button className={`toggle ${value ? 'on' : ''}`} type="button" onClick={onChange}><span /></button></div>; }
function HelpModal({ onClose }: { onClose: () => void }) { return <ModalShell title="À propos de Clic" subtitle="Commencer vaut mieux que tout organiser." onClose={onClose}><div className="help-content"><div className="help-mark"><Sparkles size={25} /></div><h3>Clic aide à passer à l’action.</h3><p>Transformez une tâche impressionnante en un prochain geste simple, puis laissez le minuteur vous accompagner. Clic fonctionne sans inscription et garde vos données sur cet appareil.</p><div className="help-principles"><div><Target size={18} /><span>Commencer petit</span></div><div><Layers3 size={18} /><span>Découper sans culpabiliser</span></div><div><Clock3 size={18} /><span>Progresser à votre rythme</span></div></div></div></ModalShell>; }

export default App;
