// main.js
const { app, BrowserWindow, screen, ipcMain } = require("electron");
const path = require("path");
require("dotenv").config();

let mainWindow = null;
let projectorWindow = null;

const PORT = process.env.VERSECAST_PORT || 5173; // fallback for safety
const isDev = process.env.NODE_ENV === "development";
const PRELOAD_PATH = path.join(__dirname, "preload.js");

/* -----------------------------
 * Helper: Create Main Window
 * ----------------------------- */
function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 600,
    backgroundColor: "#000000",
    webPreferences: {
      preload: PRELOAD_PATH,
      webviewTag: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const mainUrl = isDev
    ? `http://localhost:${PORT}`
    : `http://localhost:${PORT}`; // Replace with build path if packaged

  mainWindow.loadURL(mainUrl);

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

/* -----------------------------
 * Helper: Create Projector Window
 * ----------------------------- */
function createProjectorWindow(display, { text, bgUrl }) {
  if (projectorWindow) {
    projectorWindow.close();
  }

  console.log("[Electron] Opening projector on:", display.label || display.id);
  console.log("[Electron] Preload path:", PRELOAD_PATH);

  projectorWindow = new BrowserWindow({
    x: display.bounds.x,
    y: display.bounds.y,
    width: display.bounds.width,
    height: display.bounds.height,
    fullscreen: true,
    backgroundColor: "#000000",
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const projectorUrl = isDev
    ? `http://localhost:${PORT}/projector`
    : `http://localhost:${PORT}/projector`;

  projectorWindow.loadURL(projectorUrl);

  projectorWindow.once("ready-to-show", () => {
    projectorWindow.show();
  });

  projectorWindow.webContents.on("did-finish-load", () => {
    console.log("[Electron] Projector loaded. Sending initial content...");
    projectorWindow.webContents.send("update-content", { text, bgUrl });
  });

  projectorWindow.on("closed", () => {
    projectorWindow = null;
  });
}

/* -----------------------------
 * App Lifecycle
 * ----------------------------- */
app.whenReady().then(() => {
  createMainWindow();

  /* --- Get Displays --- */
  ipcMain.handle("get-displays", () => {
    const displays = screen.getAllDisplays();
    console.log("[Electron] Displays detected:", displays.length);
    return displays.map((d, idx) => ({
      id: d.id,
      bounds: d.bounds,
      name: d.label || `Display ${idx + 1}`,
    }));
  });

  /* --- Open Projector --- */
  ipcMain.on("open-projector", (event, { displayId, text, bgUrl }) => {
    const displays = screen.getAllDisplays();
    const targetDisplay = displays.find((d) => d.id === displayId);

    if (!targetDisplay) {
      console.error("[Electron] Display not found:", displayId);
      return;
    }

    createProjectorWindow(targetDisplay, { text, bgUrl });
  });

  /* --- Update Projector Content --- */
  ipcMain.on("update-projector", (event, payload) => {
    console.log("[Electron] Updating projector with payload:", payload);

    if (projectorWindow) {
      projectorWindow.webContents.send("update-content", payload);
    }
    if (mainWindow) {
      mainWindow.webContents.send("update-content", payload);
    }
  });

  /* --- Capture Preview --- */
  ipcMain.on("capture-preview", async () => {
    if (projectorWindow && mainWindow) {
      const image = await projectorWindow.capturePage();
      mainWindow.webContents.send("preview-update", image.toDataURL());
    }
  });
});

/* -----------------------------
 * App Quit Handling
 * ----------------------------- */
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (!mainWindow) createMainWindow();
});
