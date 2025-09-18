// preload.js
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  getDisplays: () => ipcRenderer.invoke("get-displays"),
  openProjector: (payload) => ipcRenderer.send("open-projector", payload),
  updateProjector: (payload) => ipcRenderer.send("update-projector", payload),
  onUpdateContent: (callback) =>
    ipcRenderer.on("update-content", (_, payload) => callback(payload)),
});
