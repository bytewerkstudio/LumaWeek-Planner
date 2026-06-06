import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("lumaWeek", {
  load: () => ipcRenderer.invoke("planner:load"),
  save: (data: unknown) => ipcRenderer.invoke("planner:save", data),
  importBackup: () => ipcRenderer.invoke("planner:import"),
  exportBackup: (data: unknown) => ipcRenderer.invoke("planner:export", data),
  print: (settings: unknown) => ipcRenderer.invoke("planner:print", settings),
  exportPdf: (settings: unknown) => ipcRenderer.invoke("planner:exportPdf", settings)
});
