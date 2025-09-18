const { app, BrowserWindow, screen, ipcMain } = require("electron");
const path = require("path");
require('dotenv').config()

let mainWindow;
let projectorWindow;
const port = process.env.VERSECAST_PORT

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 600,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      webviewTag: true,
      contextIsolation: true,  
      nodeIntegration: false,
    },
  });


  if (process.env.NODE_ENV === "development") {
    mainWindow.loadURL(`http://localhost:${port}`);
  } else {
    mainWindow.loadURL(`http://localhost:${port}`);
  }
}

app.whenReady().then(() => {
  createMainWindow();

  ipcMain.handle("get-displays", () => {
    console.log(screen.getAllDisplays())
    return screen.getAllDisplays().map((d) => ({
      id: d.id,
      bounds: d.bounds,
      name: `Display ${d.label}`,
    }));
  });

  ipcMain.on("open-projector", (event, { displayId, text, bgUrl }) => {
    const displays = screen.getAllDisplays();
    const target = displays.find((d) => d.id === displayId);

    if (target) {
      if (projectorWindow) {
        projectorWindow.close();
      }

      projectorWindow = new BrowserWindow({
        x: target.bounds.x,
        y: target.bounds.y,
        width: target.bounds.width,
        height: target.bounds.height,
        fullscreen: true,
        backgroundColor: "#000000",
        webPreferences: {
          preload: path.join(__dirname, "preload.js"),
        },
      });

      if (process.env.NODE_ENV === "development") {
        projectorWindow.loadURL(`http://localhost:${port}/projector`);
      } else {
        projectorWindow.loadURL(`http://localhost:${port}/projector`);
      }

      projectorWindow.webContents.on("did-finish-load", () => {
        projectorWindow.webContents.send("update-content", { text, bgUrl });
      });
    }
  });

  ipcMain.on("update-projector", (event, payload) => {
    if (projectorWindow) {
      projectorWindow.webContents.send("update-content", payload);
    }
    if (mainWindow) {
      mainWindow.webContents.send("update-content", payload);
    }
  });
});

// Capture Preview
ipcMain.on("capture-preview", async () => {
  if (projectorWindow) {
    const image = await projectorWindow.capturePage();
    mainWindow.webContents.send("preview-update", image.toDataURL());
  }
});


app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
