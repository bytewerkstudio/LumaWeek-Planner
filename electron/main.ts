import { app, BrowserWindow, dialog, ipcMain, shell, type OpenDialogOptions, type SaveDialogOptions } from "electron";
import fs from "node:fs/promises";
import path from "node:path";

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
let mainWindow: BrowserWindow | null = null;

const dataFileName = "planner-data.json";

function getDataPath() {
  return path.join(app.getPath("userData"), dataFileName);
}

async function ensureDataDirectory() {
  await fs.mkdir(app.getPath("userData"), { recursive: true });
}

async function readPlannerData() {
  await ensureDataDirectory();
  const filePath = getDataPath();

  try {
    const file = await fs.readFile(filePath, "utf-8");
    return JSON.parse(file);
  } catch (error) {
    const cause = error as NodeJS.ErrnoException;
    if (cause.code === "ENOENT") {
      return null;
    }
    throw error;
  }
}

async function writePlannerData(data: unknown) {
  await ensureDataDirectory();
  const filePath = getDataPath();
  const tempPath = `${filePath}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(data, null, 2), "utf-8");
  await fs.rename(tempPath, filePath);
  return { ok: true, path: filePath };
}

async function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 1180,
    minHeight: 760,
    backgroundColor: "#f7f9fc",
    title: "LumaWeek Planner",
    icon: path.join(__dirname, "../assets/icon.ico"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.removeMenu();

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    await mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    mainWindow.webContents.openDevTools({ mode: "detach" });
  } else {
    await mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
}

app.whenReady().then(createMainWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
  }
});

ipcMain.handle("planner:load", readPlannerData);

ipcMain.handle("planner:save", async (_event, data) => {
  return writePlannerData(data);
});

ipcMain.handle("planner:export", async (_event, data) => {
  const exportOptions: SaveDialogOptions = {
    title: "Backup exportieren",
    defaultPath: "LumaWeek-Backup.json",
    filters: [{ name: "LumaWeek Backup", extensions: ["json"] }]
  };
  const { canceled, filePath } = mainWindow
    ? await dialog.showSaveDialog(mainWindow, exportOptions)
    : await dialog.showSaveDialog(exportOptions);

  if (canceled || !filePath) {
    return { ok: false, canceled: true };
  }

  await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf-8");
  return { ok: true, path: filePath };
});

ipcMain.handle("planner:import", async () => {
  const importOptions: OpenDialogOptions = {
    title: "Backup importieren",
    properties: ["openFile"],
    filters: [{ name: "LumaWeek Backup", extensions: ["json"] }]
  };
  const { canceled, filePaths } = mainWindow
    ? await dialog.showOpenDialog(mainWindow, importOptions)
    : await dialog.showOpenDialog(importOptions);

  if (canceled || filePaths.length === 0) {
    return { ok: false, canceled: true };
  }

  const raw = await fs.readFile(filePaths[0], "utf-8");
  const data = JSON.parse(raw);
  await writePlannerData(data);
  return { ok: true, data, path: filePaths[0] };
});

ipcMain.handle("planner:print", async (_event, settings?: { orientation?: "portrait" | "landscape" }) => {
  const targetWindow = BrowserWindow.getFocusedWindow() ?? mainWindow;
  if (!targetWindow) {
    return { ok: false };
  }

  targetWindow.webContents.print({
    printBackground: true,
    landscape: settings?.orientation !== "portrait"
  });
  return { ok: true };
});

ipcMain.handle("planner:exportPdf", async (_event, settings?: { orientation?: "portrait" | "landscape" }) => {
  const targetWindow = BrowserWindow.getFocusedWindow() ?? mainWindow;
  if (!targetWindow) {
    return { ok: false };
  }

  const { canceled, filePath } = await dialog.showSaveDialog(targetWindow, {
    title: "Als PDF speichern",
    defaultPath: "LumaWeek-Plan.pdf",
    filters: [{ name: "PDF", extensions: ["pdf"] }]
  });

  if (canceled || !filePath) {
    return { ok: false, canceled: true };
  }

  const pdf = await targetWindow.webContents.printToPDF({
    printBackground: true,
    preferCSSPageSize: true,
    landscape: settings?.orientation !== "portrait",
    pageSize: "A4",
    margins: {
      marginType: "custom",
      top: 0.25,
      right: 0.25,
      bottom: 0.25,
      left: 0.25
    }
  });

  await fs.writeFile(filePath, pdf);
  return { ok: true, path: filePath };
});
