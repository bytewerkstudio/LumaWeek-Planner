import {
  BriefcaseBusiness,
  CalendarDays,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Download,
  FileDown,
  GraduationCap,
  LayoutDashboard,
  ListFilter,
  NotebookTabs,
  Palette,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload
} from "lucide-react";
import type { CSSProperties, Dispatch, FormEvent, ReactNode, SetStateAction } from "react";
import { useEffect, useMemo, useState } from "react";
import logoUrl from "../assets/logo.svg";

type ViewId = "week" | "year" | "tasks" | "notes" | "design" | "backup";
type PlannerScope = "weekly" | "year";
type Recurrence = "none" | "weekly" | "biweekly";
type EventType = "lesson" | "work" | "exam" | "deadline" | "project" | "personal";
type TaskStatus = "open" | "progress" | "done";
type TaskPriority = "low" | "medium" | "high";
type ThemeBackground = "mist" | "paper" | "glass";
type ThemeDensity = "comfortable" | "compact";
type PrintOrientation = "portrait" | "landscape";

type Category = {
  id: string;
  name: string;
  color: string;
};

type Subject = {
  id: string;
  name: string;
  color: string;
  room: string;
  owner: string;
};

type PlannerEvent = {
  id: string;
  scope: PlannerScope;
  title: string;
  type: EventType;
  day: number;
  date: string;
  start: string;
  end: string;
  categoryId: string;
  subjectId: string;
  location: string;
  notes: string;
  recurrence: Recurrence;
};

type PlannerTask = {
  id: string;
  title: string;
  dueDate: string;
  status: TaskStatus;
  priority: TaskPriority;
  categoryId: string;
  subjectId: string;
  notes: string;
};

type PlannerNote = {
  id: string;
  title: string;
  body: string;
  tag: string;
  updatedAt: string;
};

type ThemeSettings = {
  accent: string;
  palette: string;
  background: ThemeBackground;
  density: ThemeDensity;
};

type PrintSettings = {
  orientation: PrintOrientation;
  includeNotes: boolean;
  includeTasks: boolean;
};

type AppSettings = {
  activeYear: number;
  brand: string;
  lastSavedAt: string;
};

type PlannerData = {
  events: PlannerEvent[];
  tasks: PlannerTask[];
  categories: Category[];
  subjects: Subject[];
  notes: PlannerNote[];
  theme: ThemeSettings;
  printSettings: PrintSettings;
  appSettings: AppSettings;
};

type NativeResult = {
  ok: boolean;
  canceled?: boolean;
  path?: string;
  data?: unknown;
};

type PlannerApi = {
  load: () => Promise<unknown | null>;
  save: (data: PlannerData) => Promise<NativeResult>;
  importBackup: () => Promise<NativeResult>;
  exportBackup: (data: PlannerData) => Promise<NativeResult>;
  print: (settings?: PrintSettings) => Promise<NativeResult>;
  exportPdf: (settings?: PrintSettings) => Promise<NativeResult>;
};

const storageKey = "lumaweek-planner-browser-data";

const nativeApi: PlannerApi =
  window.lumaWeek ??
  {
    load: async () => {
      const raw = localStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : null;
    },
    save: async (data) => {
      localStorage.setItem(storageKey, JSON.stringify(data));
      return { ok: true };
    },
    importBackup: async () => ({ ok: false, canceled: true }),
    exportBackup: async (data) => {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "LumaWeek-Backup.json";
      link.click();
      URL.revokeObjectURL(url);
      return { ok: true };
    },
    print: async () => {
      window.print();
      return { ok: true };
    },
    exportPdf: async () => {
      window.print();
      return { ok: true };
    }
  };

const weekdays = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
const compactWeekdays = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const hours = ["07:00", "08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"];

const eventTypeLabels: Record<EventType, string> = {
  lesson: "Unterricht",
  work: "Arbeit",
  exam: "Pruefung",
  deadline: "Deadline",
  project: "Projekt",
  personal: "Privat"
};

const recurrenceLabels: Record<Recurrence, string> = {
  none: "Einmalig",
  weekly: "Woechentlich",
  biweekly: "14-taegig"
};

const taskStatusLabels: Record<TaskStatus, string> = {
  open: "Offen",
  progress: "In Arbeit",
  done: "Fertig"
};

const taskPriorityLabels: Record<TaskPriority, string> = {
  low: "Niedrig",
  medium: "Normal",
  high: "Hoch"
};

const palettes = [
  { id: "aqua", name: "Aqua", accent: "#2563eb", colors: ["#2563eb", "#14b8a6", "#f97316"] },
  { id: "fresh", name: "Fresh", accent: "#059669", colors: ["#059669", "#38bdf8", "#f59e0b"] },
  { id: "coral", name: "Coral", accent: "#f97316", colors: ["#f97316", "#22c55e", "#0ea5e9"] },
  { id: "berry", name: "Berry", accent: "#db2777", colors: ["#db2777", "#06b6d4", "#84cc16"] }
];

function uid(prefix: string) {
  if ("randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function todayIso() {
  return isoDate(new Date());
}

function formatDate(value: string) {
  if (!value) {
    return "Ohne Datum";
  }
  return new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date(`${value}T12:00:00`));
}

function formatMonthName(monthIndex: number) {
  return new Intl.DateTimeFormat("de-DE", { month: "long" }).format(new Date(2026, monthIndex, 1));
}

function getCategory(data: PlannerData, id: string) {
  return data.categories.find((category) => category.id === id) ?? data.categories[0];
}

function getSubject(data: PlannerData, id: string) {
  return data.subjects.find((subject) => subject.id === id) ?? data.subjects[0];
}

function hexToRgb(hex: string) {
  const normalized = hex.replace("#", "");
  const value = Number.parseInt(normalized.length === 3 ? normalized.split("").map((char) => char + char).join("") : normalized, 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255
  };
}

function alpha(hex: string, amount: number) {
  const rgb = hexToRgb(hex);
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${amount})`;
}

function createDefaultData(): PlannerData {
  const now = new Date();
  const year = now.getFullYear();

  const categories: Category[] = [
    { id: "cat-school", name: "Schule & Uni", color: "#2563eb" },
    { id: "cat-work", name: "Arbeit", color: "#059669" },
    { id: "cat-focus", name: "Fokuszeit", color: "#f97316" },
    { id: "cat-private", name: "Privat", color: "#db2777" }
  ];

  const subjects: Subject[] = [
    { id: "sub-math", name: "Mathematik", color: "#2563eb", room: "B 204", owner: "Kurs" },
    { id: "sub-project", name: "Projektarbeit", color: "#059669", room: "Studio", owner: "Team" },
    { id: "sub-learning", name: "Lernblock", color: "#f97316", room: "Zuhause", owner: "Selbst" },
    { id: "sub-office", name: "Arbeit", color: "#0ea5e9", room: "Office", owner: "Bytewerk" }
  ];

  return {
    categories,
    subjects,
    events: [
      {
        id: uid("event"),
        scope: "weekly",
        title: "Mathematik Vorlesung",
        type: "lesson",
        day: 0,
        date: "",
        start: "08:30",
        end: "10:00",
        categoryId: "cat-school",
        subjectId: "sub-math",
        location: "B 204",
        notes: "Kapitel 4 vorbereiten",
        recurrence: "weekly"
      },
      {
        id: uid("event"),
        scope: "weekly",
        title: "Projektarbeit Sprint",
        type: "project",
        day: 2,
        date: "",
        start: "13:00",
        end: "15:30",
        categoryId: "cat-work",
        subjectId: "sub-project",
        location: "Studio",
        notes: "Design und Aufgaben abgleichen",
        recurrence: "weekly"
      },
      {
        id: uid("event"),
        scope: "weekly",
        title: "Lernblock",
        type: "lesson",
        day: 4,
        date: "",
        start: "17:00",
        end: "18:30",
        categoryId: "cat-focus",
        subjectId: "sub-learning",
        location: "Zuhause",
        notes: "Zusammenfassung schreiben",
        recurrence: "weekly"
      },
      {
        id: uid("event"),
        scope: "year",
        title: "Semesterprojekt Abgabe",
        type: "deadline",
        day: 0,
        date: isoDate(addDays(now, 21)),
        start: "12:00",
        end: "12:30",
        categoryId: "cat-school",
        subjectId: "sub-project",
        location: "Online",
        notes: "PDF und Praesentation final exportieren",
        recurrence: "none"
      },
      {
        id: uid("event"),
        scope: "year",
        title: "Pruefungsvorbereitung",
        type: "exam",
        day: 0,
        date: `${year}-07-12`,
        start: "09:00",
        end: "11:00",
        categoryId: "cat-school",
        subjectId: "sub-math",
        location: "Campus",
        notes: "Formelsammlung pruefen",
        recurrence: "none"
      }
    ],
    tasks: [
      {
        id: uid("task"),
        title: "Wochenplan drucken",
        dueDate: isoDate(addDays(now, 1)),
        status: "open",
        priority: "medium",
        categoryId: "cat-focus",
        subjectId: "sub-learning",
        notes: "A4 Querformat pruefen"
      },
      {
        id: uid("task"),
        title: "Projektfolien ueberarbeiten",
        dueDate: isoDate(addDays(now, 5)),
        status: "progress",
        priority: "high",
        categoryId: "cat-work",
        subjectId: "sub-project",
        notes: "Finale Version bis Freitag"
      },
      {
        id: uid("task"),
        title: "Literaturliste sortieren",
        dueDate: isoDate(addDays(now, 8)),
        status: "open",
        priority: "low",
        categoryId: "cat-school",
        subjectId: "sub-math",
        notes: ""
      }
    ],
    notes: [
      {
        id: uid("note"),
        title: "Semesterziele",
        body: "Montag planen, Mittwoch Projektstatus pruefen, Freitag Wochenabschluss.",
        tag: "Fokus",
        updatedAt: now.toISOString()
      },
      {
        id: uid("note"),
        title: "Bytewerk Studio",
        body: "Store-Screenshots mit heller Startansicht, Wochenplan und Design Studio erstellen.",
        tag: "Launch",
        updatedAt: now.toISOString()
      }
    ],
    theme: {
      accent: "#1d4ed8",
      palette: "aqua",
      background: "mist",
      density: "comfortable"
    },
    printSettings: {
      orientation: "landscape",
      includeNotes: true,
      includeTasks: true
    },
    appSettings: {
      activeYear: year,
      brand: "Bytewerk Studio",
      lastSavedAt: now.toISOString()
    }
  };
}

function normalizeData(raw: unknown): PlannerData {
  const defaults = createDefaultData();
  if (!raw || typeof raw !== "object") {
    return defaults;
  }

  const value = raw as Partial<PlannerData>;
  return {
    events: Array.isArray(value.events) ? value.events : defaults.events,
    tasks: Array.isArray(value.tasks) ? value.tasks : defaults.tasks,
    categories: Array.isArray(value.categories) && value.categories.length > 0 ? value.categories : defaults.categories,
    subjects: Array.isArray(value.subjects) && value.subjects.length > 0 ? value.subjects : defaults.subjects,
    notes: Array.isArray(value.notes) ? value.notes : defaults.notes,
    theme: { ...defaults.theme, ...(value.theme ?? {}) },
    printSettings: { ...defaults.printSettings, ...(value.printSettings ?? {}) },
    appSettings: { ...defaults.appSettings, ...(value.appSettings ?? {}) }
  };
}

function createBlankEvent(scope: PlannerScope, data: PlannerData): PlannerEvent {
  const category = data.categories[0];
  const subject = data.subjects[0];

  return {
    id: "",
    scope,
    title: "",
    type: scope === "year" ? "deadline" : "lesson",
    day: 0,
    date: scope === "year" ? todayIso() : "",
    start: "09:00",
    end: "10:00",
    categoryId: category.id,
    subjectId: subject.id,
    location: "",
    notes: "",
    recurrence: scope === "weekly" ? "weekly" : "none"
  };
}

function createBlankTask(data: PlannerData): PlannerTask {
  return {
    id: "",
    title: "",
    dueDate: todayIso(),
    status: "open",
    priority: "medium",
    categoryId: data.categories[0].id,
    subjectId: data.subjects[0].id,
    notes: ""
  };
}

function createBlankNote(): PlannerNote {
  return {
    id: "",
    title: "",
    body: "",
    tag: "Notiz",
    updatedAt: new Date().toISOString()
  };
}

export function App() {
  const [data, setData] = useState<PlannerData>(() => createDefaultData());
  const [activeView, setActiveView] = useState<ViewId>("week");
  const [loaded, setLoaded] = useState(false);
  const [saveState, setSaveState] = useState("Bereit");

  useEffect(() => {
    let mounted = true;
    nativeApi
      .load()
      .then((stored) => {
        if (mounted) {
          setData(normalizeData(stored));
          setLoaded(true);
          setSaveState("Daten geladen");
        }
      })
      .catch(() => {
        if (mounted) {
          setData(createDefaultData());
          setLoaded(true);
          setSaveState("Neue Planung gestartet");
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!loaded) {
      return;
    }

    const timer = window.setTimeout(() => {
      const nextData = {
        ...data,
        appSettings: {
          ...data.appSettings,
          lastSavedAt: new Date().toISOString()
        }
      };

      nativeApi
        .save(nextData)
        .then(() => setSaveState("Automatisch gespeichert"))
        .catch(() => setSaveState("Speichern fehlgeschlagen"));
    }, 450);

    return () => window.clearTimeout(timer);
  }, [data, loaded]);

  const themeVars = {
    "--accent": data.theme.accent,
    "--accent-strong": data.theme.accent,
    "--accent-soft": alpha(data.theme.accent, 0.14),
    "--accent-faint": alpha(data.theme.accent, 0.07)
  } as CSSProperties;

  const stats = useMemo(() => {
    const weekly = data.events.filter((event) => event.scope === "weekly").length;
    const yearItems = data.events.filter((event) => event.scope === "year").length;
    const openTasks = data.tasks.filter((task) => task.status !== "done").length;
    const doneTasks = data.tasks.filter((task) => task.status === "done").length;
    return { weekly, yearItems, openTasks, doneTasks };
  }, [data]);

  async function handlePrint() {
    setSaveState("Druck wird vorbereitet");
    const result = await nativeApi.print(data.printSettings);
    setSaveState(result.ok ? "Druckdialog geoeffnet" : "Druck abgebrochen");
  }

  async function handlePdf() {
    setSaveState("PDF wird erstellt");
    const result = await nativeApi.exportPdf(data.printSettings);
    setSaveState(result.ok ? "PDF gespeichert" : "PDF abgebrochen");
  }

  async function handleExportBackup() {
    setSaveState("Backup wird exportiert");
    const result = await nativeApi.exportBackup(data);
    setSaveState(result.ok ? "Backup exportiert" : "Backup abgebrochen");
  }

  async function handleImportBackup() {
    setSaveState("Backup wird importiert");
    const result = await nativeApi.importBackup();
    if (result.ok && result.data) {
      setData(normalizeData(result.data));
      setSaveState("Backup importiert");
      return;
    }
    setSaveState("Import abgebrochen");
  }

  function resetDemoData() {
    if (window.confirm("Aktuelle lokale Daten durch frische Startdaten ersetzen?")) {
      setData(createDefaultData());
      setSaveState("Startdaten wiederhergestellt");
    }
  }

  const activeTitle = {
    week: "Wochenplan",
    year: "Jahresplan",
    tasks: "Aufgaben",
    notes: "Notizen",
    design: "Design Studio",
    backup: "Backup"
  }[activeView];

  if (!loaded) {
    return (
      <div className="loading-screen">
        <img src={logoUrl} alt="LumaWeek Planner" />
        <div className="loading-card">
          <Sparkles size={22} />
          <span>LumaWeek Planner wird gestartet</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`app-shell density-${data.theme.density} bg-${data.theme.background} print-${data.printSettings.orientation}`}
      style={themeVars}
    >
      <style>{`@page { size: A4 ${data.printSettings.orientation}; margin: 8mm; }`}</style>
      <aside className="sidebar no-print">
        <div className="brand-block">
          <div className="brand-mark">
            <Sparkles size={24} />
          </div>
          <div>
            <p className="eyebrow">Bytewerk Studio</p>
            <h1>LumaWeek</h1>
          </div>
        </div>

        <nav className="main-nav" aria-label="Hauptbereiche">
          <NavButton id="week" active={activeView === "week"} icon={<CalendarDays size={18} />} label="Wochenplan" onClick={setActiveView} />
          <NavButton id="year" active={activeView === "year"} icon={<CalendarRange size={18} />} label="Jahresplan" onClick={setActiveView} />
          <NavButton id="tasks" active={activeView === "tasks"} icon={<ClipboardList size={18} />} label="Aufgaben" onClick={setActiveView} />
          <NavButton id="notes" active={activeView === "notes"} icon={<NotebookTabs size={18} />} label="Notizen" onClick={setActiveView} />
          <NavButton id="design" active={activeView === "design"} icon={<Palette size={18} />} label="Design" onClick={setActiveView} />
          <NavButton id="backup" active={activeView === "backup"} icon={<Download size={18} />} label="Backup" onClick={setActiveView} />
        </nav>

        <div className="side-panel">
          <strong>Version 1.0.0</strong>
          <p>Lokale Planung ohne Cloud-Zwang</p>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar no-print">
          <div>
            <p className="eyebrow">LumaWeek Planner</p>
            <h2>{activeTitle}</h2>
          </div>
          <div className="topbar-actions">
            <span className="save-state">
              <CheckCircle2 size={16} />
              {saveState}
            </span>
            <button className="icon-button" title="Drucken" onClick={handlePrint}>
              <Printer size={18} />
            </button>
            <button className="icon-button" title="Als PDF exportieren" onClick={handlePdf}>
              <FileDown size={18} />
            </button>
          </div>
        </header>

        <section className="hero-strip no-print">
          <div>
            <p className="eyebrow">Heute im Blick</p>
            <h3>Planen, anpassen, ausdrucken.</h3>
          </div>
          <div className="stat-grid">
            <Stat label="Wochentermine" value={stats.weekly} icon={<CalendarDays size={18} />} />
            <Stat label="Jahrespunkte" value={stats.yearItems} icon={<CalendarRange size={18} />} />
            <Stat label="Offene Aufgaben" value={stats.openTasks} icon={<ClipboardList size={18} />} />
            <Stat label="Erledigt" value={stats.doneTasks} icon={<Check size={18} />} />
          </div>
        </section>

        <section className="content-surface print-area">
          {activeView === "week" && <WeekPlanner data={data} setData={setData} />}
          {activeView === "year" && <YearPlanner data={data} setData={setData} />}
          {activeView === "tasks" && <TasksView data={data} setData={setData} />}
          {activeView === "notes" && <NotesView data={data} setData={setData} />}
          {activeView === "design" && <DesignStudio data={data} setData={setData} />}
          {activeView === "backup" && (
            <BackupView
              data={data}
              onExport={handleExportBackup}
              onImport={handleImportBackup}
              onReset={resetDemoData}
            />
          )}
        </section>
      </main>
    </div>
  );
}

function NavButton({
  id,
  active,
  icon,
  label,
  onClick
}: {
  id: ViewId;
  active: boolean;
  icon: ReactNode;
  label: string;
  onClick: (id: ViewId) => void;
}) {
  return (
    <button className={`nav-button ${active ? "active" : ""}`} onClick={() => onClick(id)}>
      {icon}
      <span>{label}</span>
      <ChevronRight size={16} />
    </button>
  );
}

function Stat({ label, value, icon }: { label: string; value: number; icon: ReactNode }) {
  return (
    <div className="stat-card">
      <span>{icon}</span>
      <strong>{value}</strong>
      <small>{label}</small>
    </div>
  );
}

function WeekPlanner({ data, setData }: { data: PlannerData; setData: Dispatch<SetStateAction<PlannerData>> }) {
  const [draft, setDraft] = useState<PlannerEvent>(() => createBlankEvent("weekly", data));
  const [query, setQuery] = useState("");
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const weeklyEvents = useMemo(() => {
    return data.events
      .filter((event) => event.scope === "weekly")
      .filter((event) => {
        const haystack = `${event.title} ${event.location} ${event.notes}`.toLowerCase();
        return haystack.includes(query.toLowerCase());
      })
      .sort((a, b) => a.start.localeCompare(b.start));
  }, [data.events, query]);

  function submitEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.title.trim()) {
      return;
    }

    setData((current) => {
      const nextEvent = {
        ...draft,
        id: draft.id || uid("event"),
        scope: "weekly" as const,
        date: ""
      };

      const exists = current.events.some((item) => item.id === nextEvent.id);
      return {
        ...current,
        events: exists
          ? current.events.map((item) => (item.id === nextEvent.id ? nextEvent : item))
          : [...current.events, nextEvent]
      };
    });

    setDraft(createBlankEvent("weekly", data));
  }

  function editEvent(event: PlannerEvent) {
    setDraft(event);
  }

  function deleteEvent(id: string) {
    setData((current) => ({
      ...current,
      events: current.events.filter((event) => event.id !== id)
    }));
    if (draft.id === id) {
      setDraft(createBlankEvent("weekly", data));
    }
  }

  function moveEventToDay(day: number) {
    if (!draggedId) {
      return;
    }

    setData((current) => ({
      ...current,
      events: current.events.map((event) => (event.id === draggedId ? { ...event, day } : event))
    }));
    setDraggedId(null);
  }

  return (
    <div className="split-layout">
      <div className="planner-board">
        <div className="section-title">
          <div>
            <p className="eyebrow">Woche</p>
            <h3>Stundenplan</h3>
          </div>
          <label className="search-box no-print">
            <Search size={17} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Suchen" />
          </label>
        </div>

        <div className="week-grid">
          <div className="time-rail">
            <span />
            {hours.map((hour) => (
              <small key={hour}>{hour}</small>
            ))}
          </div>

          {weekdays.map((day, dayIndex) => {
            const dayEvents = weeklyEvents.filter((event) => event.day === dayIndex);
            return (
              <div
                className="day-column"
                key={day}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => moveEventToDay(dayIndex)}
              >
                <div className="day-header">
                  <strong>{compactWeekdays[dayIndex]}</strong>
                  <span>{day}</span>
                </div>

                <div className="day-events">
                  {dayEvents.length === 0 && <div className="empty-slot">Frei</div>}
                  {dayEvents.map((event) => {
                    const category = getCategory(data, event.categoryId);
                    const subject = getSubject(data, event.subjectId);
                    return (
                      <article
                        className="event-card"
                        key={event.id}
                        draggable
                        style={{ "--item-color": category.color } as CSSProperties}
                        onDragStart={() => setDraggedId(event.id)}
                        onClick={() => editEvent(event)}
                      >
                        <div className="event-time">
                          {event.start} - {event.end}
                        </div>
                        <h4>{event.title}</h4>
                        <p>{subject.name}</p>
                        <div className="event-meta">
                          <span>{eventTypeLabels[event.type]}</span>
                          <span>{recurrenceLabels[event.recurrence]}</span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <form className="editor-panel no-print" onSubmit={submitEvent}>
        <div className="section-title compact">
          <div>
            <p className="eyebrow">{draft.id ? "Bearbeiten" : "Neu"}</p>
            <h3>Termin</h3>
          </div>
          {draft.id && (
            <button type="button" className="icon-button danger" title="Termin loeschen" onClick={() => deleteEvent(draft.id)}>
              <Trash2 size={17} />
            </button>
          )}
        </div>

        <Field label="Titel">
          <input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="z. B. Englisch" />
        </Field>

        <div className="form-grid">
          <Field label="Tag">
            <select value={draft.day} onChange={(event) => setDraft({ ...draft, day: Number(event.target.value) })}>
              {weekdays.map((day, index) => (
                <option value={index} key={day}>
                  {day}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Typ">
            <select value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value as EventType })}>
              {Object.entries(eventTypeLabels).map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="form-grid">
          <Field label="Start">
            <input type="time" value={draft.start} onChange={(event) => setDraft({ ...draft, start: event.target.value })} />
          </Field>
          <Field label="Ende">
            <input type="time" value={draft.end} onChange={(event) => setDraft({ ...draft, end: event.target.value })} />
          </Field>
        </div>

        <Field label="Kategorie">
          <select value={draft.categoryId} onChange={(event) => setDraft({ ...draft, categoryId: event.target.value })}>
            {data.categories.map((category) => (
              <option value={category.id} key={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Fach / Projekt">
          <select value={draft.subjectId} onChange={(event) => setDraft({ ...draft, subjectId: event.target.value })}>
            {data.subjects.map((subject) => (
              <option value={subject.id} key={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Wiederholung">
          <select value={draft.recurrence} onChange={(event) => setDraft({ ...draft, recurrence: event.target.value as Recurrence })}>
            {Object.entries(recurrenceLabels).map(([value, label]) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Ort">
          <input value={draft.location} onChange={(event) => setDraft({ ...draft, location: event.target.value })} placeholder="Raum, Campus, Office" />
        </Field>

        <Field label="Notiz">
          <textarea value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} rows={4} />
        </Field>

        <div className="button-row">
          <button className="primary-button" type="submit">
            <Save size={17} />
            Speichern
          </button>
          <button type="button" className="secondary-button" onClick={() => setDraft(createBlankEvent("weekly", data))}>
            <Plus size={17} />
            Neu
          </button>
        </div>
      </form>
    </div>
  );
}

function YearPlanner({ data, setData }: { data: PlannerData; setData: Dispatch<SetStateAction<PlannerData>> }) {
  const [draft, setDraft] = useState<PlannerEvent>(() => createBlankEvent("year", data));
  const [year, setYear] = useState(data.appSettings.activeYear);

  const yearEvents = useMemo(() => {
    return data.events
      .filter((event) => event.scope === "year" && event.date.startsWith(String(year)))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [data.events, year]);

  function submitEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.title.trim() || !draft.date) {
      return;
    }

    const nextEvent = {
      ...draft,
      id: draft.id || uid("event"),
      scope: "year" as const,
      recurrence: "none" as const
    };

    setData((current) => {
      const exists = current.events.some((item) => item.id === nextEvent.id);
      return {
        ...current,
        appSettings: { ...current.appSettings, activeYear: year },
        events: exists
          ? current.events.map((item) => (item.id === nextEvent.id ? nextEvent : item))
          : [...current.events, nextEvent]
      };
    });
    setDraft(createBlankEvent("year", data));
  }

  function deleteEvent(id: string) {
    setData((current) => ({
      ...current,
      events: current.events.filter((event) => event.id !== id)
    }));
    if (draft.id === id) {
      setDraft(createBlankEvent("year", data));
    }
  }

  return (
    <div className="split-layout year-layout">
      <div>
        <div className="section-title">
          <div>
            <p className="eyebrow">Jahr</p>
            <h3>{year}</h3>
          </div>
          <div className="segmented-control no-print">
            <button onClick={() => setYear(year - 1)} type="button">
              {year - 1}
            </button>
            <button className="active" type="button">
              {year}
            </button>
            <button onClick={() => setYear(year + 1)} type="button">
              {year + 1}
            </button>
          </div>
        </div>

        <div className="year-grid">
          {Array.from({ length: 12 }, (_, month) => {
            const items = yearEvents.filter((event) => new Date(`${event.date}T12:00:00`).getMonth() === month);
            return (
              <section className="month-card" key={month}>
                <div className="month-title">
                  <strong>{formatMonthName(month)}</strong>
                  <span>{items.length}</span>
                </div>
                <div className="month-items">
                  {items.length === 0 && <small>Keine Eintraege</small>}
                  {items.map((event) => {
                    const category = getCategory(data, event.categoryId);
                    return (
                      <button
                        className="year-item"
                        key={event.id}
                        style={{ "--item-color": category.color } as CSSProperties}
                        onClick={() => setDraft(event)}
                      >
                        <span>{new Date(`${event.date}T12:00:00`).getDate()}</span>
                        <strong>{event.title}</strong>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      <form className="editor-panel no-print" onSubmit={submitEvent}>
        <div className="section-title compact">
          <div>
            <p className="eyebrow">{draft.id ? "Bearbeiten" : "Neu"}</p>
            <h3>Jahreseintrag</h3>
          </div>
          {draft.id && (
            <button type="button" className="icon-button danger" title="Eintrag loeschen" onClick={() => deleteEvent(draft.id)}>
              <Trash2 size={17} />
            </button>
          )}
        </div>

        <Field label="Titel">
          <input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="Pruefung, Abgabe, Ferien" />
        </Field>
        <Field label="Datum">
          <input type="date" value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} />
        </Field>
        <Field label="Typ">
          <select value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value as EventType })}>
            {Object.entries(eventTypeLabels).map(([value, label]) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Kategorie">
          <select value={draft.categoryId} onChange={(event) => setDraft({ ...draft, categoryId: event.target.value })}>
            {data.categories.map((category) => (
              <option value={category.id} key={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Fach / Projekt">
          <select value={draft.subjectId} onChange={(event) => setDraft({ ...draft, subjectId: event.target.value })}>
            {data.subjects.map((subject) => (
              <option value={subject.id} key={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Ort">
          <input value={draft.location} onChange={(event) => setDraft({ ...draft, location: event.target.value })} />
        </Field>
        <Field label="Notiz">
          <textarea value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} rows={4} />
        </Field>

        <div className="button-row">
          <button className="primary-button" type="submit">
            <Save size={17} />
            Speichern
          </button>
          <button className="secondary-button" type="button" onClick={() => setDraft(createBlankEvent("year", data))}>
            <Plus size={17} />
            Neu
          </button>
        </div>
      </form>
    </div>
  );
}

function TasksView({ data, setData }: { data: PlannerData; setData: Dispatch<SetStateAction<PlannerData>> }) {
  const [draft, setDraft] = useState<PlannerTask>(() => createBlankTask(data));
  const [filter, setFilter] = useState<TaskStatus | "all">("all");

  const tasks = useMemo(() => {
    return data.tasks
      .filter((task) => filter === "all" || task.status === filter)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [data.tasks, filter]);

  function submitTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.title.trim()) {
      return;
    }

    const nextTask = { ...draft, id: draft.id || uid("task") };
    setData((current) => {
      const exists = current.tasks.some((task) => task.id === nextTask.id);
      return {
        ...current,
        tasks: exists ? current.tasks.map((task) => (task.id === nextTask.id ? nextTask : task)) : [...current.tasks, nextTask]
      };
    });
    setDraft(createBlankTask(data));
  }

  function deleteTask(id: string) {
    setData((current) => ({
      ...current,
      tasks: current.tasks.filter((task) => task.id !== id)
    }));
    if (draft.id === id) {
      setDraft(createBlankTask(data));
    }
  }

  function updateStatus(id: string, status: TaskStatus) {
    setData((current) => ({
      ...current,
      tasks: current.tasks.map((task) => (task.id === id ? { ...task, status } : task))
    }));
  }

  return (
    <div className="split-layout">
      <div>
        <div className="section-title">
          <div>
            <p className="eyebrow">Aufgaben</p>
            <h3>Prioritaeten</h3>
          </div>
          <div className="segmented-control no-print">
            {(["all", "open", "progress", "done"] as const).map((item) => (
              <button key={item} type="button" className={filter === item ? "active" : ""} onClick={() => setFilter(item)}>
                {item === "all" ? "Alle" : taskStatusLabels[item]}
              </button>
            ))}
          </div>
        </div>

        <div className="task-list">
          {tasks.map((task) => {
            const category = getCategory(data, task.categoryId);
            const subject = getSubject(data, task.subjectId);
            return (
              <article className={`task-card priority-${task.priority}`} key={task.id}>
                <button className="task-check no-print" title="Status wechseln" onClick={() => updateStatus(task.id, task.status === "done" ? "open" : "done")}>
                  {task.status === "done" && <Check size={16} />}
                </button>
                <div className="task-body">
                  <div className="task-topline">
                    <span style={{ background: category.color }}>{category.name}</span>
                    <small>{formatDate(task.dueDate)}</small>
                  </div>
                  <h4>{task.title}</h4>
                  <p>{subject.name}</p>
                  {task.notes && <small>{task.notes}</small>}
                </div>
                <div className="task-actions no-print">
                  <button className="icon-button" title="Bearbeiten" onClick={() => setDraft(task)}>
                    <Pencil size={16} />
                  </button>
                  <button className="icon-button danger" title="Loeschen" onClick={() => deleteTask(task.id)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <form className="editor-panel no-print" onSubmit={submitTask}>
        <div className="section-title compact">
          <div>
            <p className="eyebrow">{draft.id ? "Bearbeiten" : "Neu"}</p>
            <h3>Aufgabe</h3>
          </div>
        </div>

        <Field label="Titel">
          <input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="Aufgabe" />
        </Field>
        <Field label="Faelligkeit">
          <input type="date" value={draft.dueDate} onChange={(event) => setDraft({ ...draft, dueDate: event.target.value })} />
        </Field>
        <div className="form-grid">
          <Field label="Status">
            <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as TaskStatus })}>
              {Object.entries(taskStatusLabels).map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Prioritaet">
            <select value={draft.priority} onChange={(event) => setDraft({ ...draft, priority: event.target.value as TaskPriority })}>
              {Object.entries(taskPriorityLabels).map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Kategorie">
          <select value={draft.categoryId} onChange={(event) => setDraft({ ...draft, categoryId: event.target.value })}>
            {data.categories.map((category) => (
              <option value={category.id} key={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Fach / Projekt">
          <select value={draft.subjectId} onChange={(event) => setDraft({ ...draft, subjectId: event.target.value })}>
            {data.subjects.map((subject) => (
              <option value={subject.id} key={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Notiz">
          <textarea rows={5} value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
        </Field>
        <div className="button-row">
          <button className="primary-button" type="submit">
            <Save size={17} />
            Speichern
          </button>
          <button className="secondary-button" type="button" onClick={() => setDraft(createBlankTask(data))}>
            <Plus size={17} />
            Neu
          </button>
        </div>
      </form>
    </div>
  );
}

function NotesView({ data, setData }: { data: PlannerData; setData: Dispatch<SetStateAction<PlannerData>> }) {
  const [draft, setDraft] = useState<PlannerNote>(() => createBlankNote());
  const [query, setQuery] = useState("");

  const notes = useMemo(() => {
    return data.notes
      .filter((note) => `${note.title} ${note.body} ${note.tag}`.toLowerCase().includes(query.toLowerCase()))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [data.notes, query]);

  function submitNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.title.trim() && !draft.body.trim()) {
      return;
    }
    const nextNote = { ...draft, id: draft.id || uid("note"), updatedAt: new Date().toISOString() };
    setData((current) => {
      const exists = current.notes.some((note) => note.id === nextNote.id);
      return {
        ...current,
        notes: exists ? current.notes.map((note) => (note.id === nextNote.id ? nextNote : note)) : [...current.notes, nextNote]
      };
    });
    setDraft(createBlankNote());
  }

  function deleteNote(id: string) {
    setData((current) => ({
      ...current,
      notes: current.notes.filter((note) => note.id !== id)
    }));
    if (draft.id === id) {
      setDraft(createBlankNote());
    }
  }

  return (
    <div className="split-layout">
      <div>
        <div className="section-title">
          <div>
            <p className="eyebrow">Notizen</p>
            <h3>Sammlung</h3>
          </div>
          <label className="search-box no-print">
            <Search size={17} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Suchen" />
          </label>
        </div>

        <div className="notes-grid">
          {notes.map((note) => (
            <article className="note-card" key={note.id}>
              <div className="note-header">
                <span>{note.tag}</span>
                <small>{formatDate(note.updatedAt.slice(0, 10))}</small>
              </div>
              <h4>{note.title}</h4>
              <p>{note.body}</p>
              <div className="button-row no-print">
                <button className="secondary-button small" onClick={() => setDraft(note)}>
                  <Pencil size={15} />
                  Bearbeiten
                </button>
                <button className="secondary-button small danger-text" onClick={() => deleteNote(note.id)}>
                  <Trash2 size={15} />
                  Loeschen
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      <form className="editor-panel no-print" onSubmit={submitNote}>
        <div className="section-title compact">
          <div>
            <p className="eyebrow">{draft.id ? "Bearbeiten" : "Neu"}</p>
            <h3>Notiz</h3>
          </div>
        </div>

        <Field label="Titel">
          <input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
        </Field>
        <Field label="Tag">
          <input value={draft.tag} onChange={(event) => setDraft({ ...draft, tag: event.target.value })} />
        </Field>
        <Field label="Text">
          <textarea rows={9} value={draft.body} onChange={(event) => setDraft({ ...draft, body: event.target.value })} />
        </Field>
        <div className="button-row">
          <button className="primary-button" type="submit">
            <Save size={17} />
            Speichern
          </button>
          <button className="secondary-button" type="button" onClick={() => setDraft(createBlankNote())}>
            <Plus size={17} />
            Neu
          </button>
        </div>
      </form>
    </div>
  );
}

function DesignStudio({ data, setData }: { data: PlannerData; setData: Dispatch<SetStateAction<PlannerData>> }) {
  function updateTheme(next: Partial<ThemeSettings>) {
    setData((current) => ({
      ...current,
      theme: { ...current.theme, ...next }
    }));
  }

  function updatePrintSettings(next: Partial<PrintSettings>) {
    setData((current) => ({
      ...current,
      printSettings: { ...current.printSettings, ...next }
    }));
  }

  function addCategory() {
    const name = window.prompt("Name der Kategorie");
    if (!name?.trim()) {
      return;
    }
    setData((current) => ({
      ...current,
      categories: [...current.categories, { id: uid("cat"), name: name.trim(), color: current.theme.accent }]
    }));
  }

  function addSubject() {
    const name = window.prompt("Name fuer Fach, Kurs oder Projekt");
    if (!name?.trim()) {
      return;
    }
    setData((current) => ({
      ...current,
      subjects: [...current.subjects, { id: uid("sub"), name: name.trim(), color: current.theme.accent, room: "", owner: "" }]
    }));
  }

  return (
    <div className="design-layout">
      <div className="section-title">
        <div>
          <p className="eyebrow">Design Studio</p>
          <h3>Look & Druck</h3>
        </div>
      </div>

      <div className="design-grid">
        <section className="settings-card">
          <h4>Paletten</h4>
          <div className="palette-row">
            {palettes.map((palette) => (
              <button
                className={`palette-button ${data.theme.palette === palette.id ? "active" : ""}`}
                key={palette.id}
                onClick={() => updateTheme({ palette: palette.id, accent: palette.accent })}
              >
                <span>
                  {palette.colors.map((color) => (
                    <i key={color} style={{ background: color }} />
                  ))}
                </span>
                {palette.name}
              </button>
            ))}
          </div>

          <Field label="Akzentfarbe">
            <input type="color" value={data.theme.accent} onChange={(event) => updateTheme({ accent: event.target.value })} />
          </Field>
        </section>

        <section className="settings-card">
          <h4>Oberflaeche</h4>
          <div className="option-grid">
            {(["mist", "paper", "glass"] as ThemeBackground[]).map((background) => (
              <button
                key={background}
                className={data.theme.background === background ? "active" : ""}
                onClick={() => updateTheme({ background })}
              >
                {background === "mist" ? "Soft" : background === "paper" ? "Papier" : "Glas"}
              </button>
            ))}
          </div>
          <div className="option-grid">
            {(["comfortable", "compact"] as ThemeDensity[]).map((density) => (
              <button key={density} className={data.theme.density === density ? "active" : ""} onClick={() => updateTheme({ density })}>
                {density === "comfortable" ? "Komfort" : "Kompakt"}
              </button>
            ))}
          </div>
        </section>

        <section className="settings-card">
          <h4>Druck</h4>
          <div className="option-grid">
            {(["landscape", "portrait"] as PrintOrientation[]).map((orientation) => (
              <button
                key={orientation}
                className={data.printSettings.orientation === orientation ? "active" : ""}
                onClick={() => updatePrintSettings({ orientation })}
              >
                {orientation === "landscape" ? "Querformat" : "Hochformat"}
              </button>
            ))}
          </div>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={data.printSettings.includeTasks}
              onChange={(event) => updatePrintSettings({ includeTasks: event.target.checked })}
            />
            Aufgaben drucken
          </label>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={data.printSettings.includeNotes}
              onChange={(event) => updatePrintSettings({ includeNotes: event.target.checked })}
            />
            Notizen drucken
          </label>
        </section>

        <section className="settings-card wide">
          <div className="settings-head">
            <h4>Kategorien</h4>
            <button className="secondary-button small" onClick={addCategory}>
              <Plus size={15} />
              Neu
            </button>
          </div>
          <div className="chip-list">
            {data.categories.map((category) => (
              <span key={category.id} style={{ "--item-color": category.color } as CSSProperties}>
                {category.name}
              </span>
            ))}
          </div>
        </section>

        <section className="settings-card wide">
          <div className="settings-head">
            <h4>Faecher & Projekte</h4>
            <button className="secondary-button small" onClick={addSubject}>
              <Plus size={15} />
              Neu
            </button>
          </div>
          <div className="subject-table">
            {data.subjects.map((subject) => (
              <div key={subject.id}>
                <span style={{ background: subject.color }} />
                <strong>{subject.name}</strong>
                <small>{subject.room || "Ohne Raum"}</small>
                <small>{subject.owner || "Ohne Zuordnung"}</small>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function BackupView({
  data,
  onExport,
  onImport,
  onReset
}: {
  data: PlannerData;
  onExport: () => void;
  onImport: () => void;
  onReset: () => void;
}) {
  const yearItems = data.events.filter((event) => event.scope === "year").length;
  return (
    <div className="backup-layout">
      <div className="section-title">
        <div>
          <p className="eyebrow">Backup</p>
          <h3>Lokale Daten</h3>
        </div>
      </div>

      <div className="backup-grid">
        <section className="backup-card">
          <Download size={26} />
          <h4>Backup exportieren</h4>
          <p>{data.events.length} Termine, {data.tasks.length} Aufgaben, {data.notes.length} Notizen</p>
          <button className="primary-button" onClick={onExport}>
            <Download size={17} />
            Exportieren
          </button>
        </section>

        <section className="backup-card">
          <Upload size={26} />
          <h4>Backup importieren</h4>
          <p>JSON-Datei aus LumaWeek Planner wiederherstellen.</p>
          <button className="secondary-button" onClick={onImport}>
            <Upload size={17} />
            Importieren
          </button>
        </section>

        <section className="backup-card">
          <RotateCcw size={26} />
          <h4>Startdaten</h4>
          <p>{yearItems} Jahrespunkte in der aktuellen Planung.</p>
          <button className="secondary-button danger-text" onClick={onReset}>
            <RotateCcw size={17} />
            Wiederherstellen
          </button>
        </section>
      </div>

      <div className="launch-card">
        <div>
          <p className="eyebrow">Version</p>
          <h4>LumaWeek Planner 1.0.0</h4>
        </div>
        <p>Bytewerk Studio Desktop-Version mit lokaler Datenspeicherung.</p>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
