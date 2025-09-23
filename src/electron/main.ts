import { app, BrowserWindow, ipcMain, shell } from 'electron'
import path from 'path'
import { isDev } from './util.js'
import fs from "fs";
import screenshot from "screenshot-desktop";

interface SessionData {
    sessionId: string;
    startTime: number;
    totalDuration: number; // in milliseconds
    interval: number; // in milliseconds
    screenshots: string[];
    isActive: boolean;
}

let currentSession: SessionData | null = null;
let screenshotTimer: NodeJS.Timeout | null = null;
app.on('ready', () => {
    const mainWindow = new BrowserWindow({
        width: 480,
        height: 720,
        minWidth: 400,
        minHeight: 600,
        maxWidth: 600,
        resizable: true,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
        },
        titleBarStyle: 'default',
        show: false, // Don't show until ready
        center: true,
        title: 'Work Session Tracker'
    });

    // Show window when ready to prevent visual flash
    mainWindow.once('ready-to-show', () => {
        mainWindow.show();

        if (isDev()) {
            mainWindow.webContents.openDevTools();
        }
    });

    if (isDev()) {
        console.log("🚀 Running in development mode! 🛠️")
        mainWindow.loadURL('http://localhost:5123')
    } else {
        console.log("🚀 Running in production mode! 📦✨")
        mainWindow.loadFile(path.join(app.getAppPath() + '/dist-react/index.html'))
    }

})

// Clean up on app quit
app.on('before-quit', async () => {
    if (currentSession?.isActive) {
        await endSession();
    }
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// Start a new session
ipcMain.handle("start-session", async (_, totalHours: number, intervalMinutes: number) => {
    if (currentSession?.isActive) {
        return { success: false, message: "Session already active" };
    }

    const sessionId = `session-${Date.now()}`;
    const screenshotDir = path.join(app.getPath("documents"), "screenshots", sessionId);

    if (!fs.existsSync(screenshotDir)) {
        fs.mkdirSync(screenshotDir, { recursive: true });
    }

    currentSession = {
        sessionId,
        startTime: Date.now(),
        totalDuration: totalHours * 60 * 60 * 1000, // convert hours to milliseconds
        interval: intervalMinutes * 60 * 1000, // convert minutes to milliseconds
        screenshots: [],
        isActive: true
    };

    // Take initial screenshot
    await takeSessionScreenshot();

    // Start interval timer
    screenshotTimer = setInterval(async () => {
        if (currentSession?.isActive) {
            await takeSessionScreenshot();

            // Check if session should end
            const elapsed = Date.now() - currentSession.startTime;
            if (elapsed >= currentSession.totalDuration) {
                await endSession();
            }
        }
    }, currentSession.interval);

    return { success: true, sessionId, message: "Session started successfully" };
});

// Stop current session
ipcMain.handle("stop-session", async () => {
    if (!currentSession?.isActive) {
        return { success: false, message: "No active session" };
    }

    await endSession();
    return { success: true, message: "Session stopped successfully" };
});

// Get session status
ipcMain.handle("get-session-status", () => {
    if (!currentSession?.isActive) {
        return { isActive: false };
    }

    const elapsed = Date.now() - currentSession.startTime;
    const remaining = Math.max(0, currentSession.totalDuration - elapsed);

    return {
        isActive: true,
        sessionId: currentSession.sessionId,
        elapsed,
        remaining,
        totalDuration: currentSession.totalDuration,
        screenshotCount: currentSession.screenshots.length
    };
});

// Get session summary
ipcMain.handle("get-session-summary", () => {
    if (!currentSession) {
        return { success: false, message: "No session data available" };
    }

    return {
        success: true,
        sessionId: currentSession.sessionId,
        startTime: currentSession.startTime,
        screenshots: currentSession.screenshots,
        totalScreenshots: currentSession.screenshots.length
    };
});

// Helper function to take screenshot during session
async function takeSessionScreenshot(): Promise<void> {
    if (!currentSession?.isActive) return;

    const screenshotDir = path.join(app.getPath("documents"), "screenshots", currentSession.sessionId);
    const timestamp = Date.now();
    const filename = `screenshot-${timestamp}.jpg`;
    const filepath = path.join(screenshotDir, filename);

    try {
        await screenshot({ filename: filepath });
        currentSession.screenshots.push(filepath);
        console.log(`Screenshot saved: ${filename}`);
    } catch (err) {
        console.error("Screenshot failed:", err);
    }
}

// Helper function to end session
async function endSession(): Promise<void> {
    if (!currentSession) return;

    currentSession.isActive = false;

    if (screenshotTimer) {
        clearInterval(screenshotTimer);
        screenshotTimer = null;
    }

    // Take final screenshot
    await takeSessionScreenshot();

    console.log(`Session ${currentSession.sessionId} ended with ${currentSession.screenshots.length} screenshots`);
}

// Open screenshots folder
ipcMain.handle("open-screenshots-folder", async (_, sessionId: string) => {
    const screenshotDir = path.join(app.getPath("documents"), "screenshots", sessionId);

    if (fs.existsSync(screenshotDir)) {
        shell.openPath(screenshotDir);
        return { success: true };
    } else {
        return { success: false, message: "Screenshots folder not found" };
    }
});

// Get screenshot as base64 for display in renderer
ipcMain.handle("get-screenshot-base64", async (_, screenshotPath: string) => {
    try {
        if (fs.existsSync(screenshotPath)) {
            const imageBuffer = fs.readFileSync(screenshotPath);
            const base64Image = imageBuffer.toString('base64');
            return `data:image/jpeg;base64,${base64Image}`;
        } else {
            return null;
        }
    } catch (err) {
        console.error("Failed to read screenshot:", err);
        return null;
    }
});

// Manual screenshot (keeping original functionality)
ipcMain.handle("take-screenshot", async () => {
    const screenshotDir = path.join(app.getPath("documents"), "screenshots");
    if (!fs.existsSync(screenshotDir)) fs.mkdirSync(screenshotDir, { recursive: true });

    const filename = `manual-screenshot-${Date.now()}.jpg`;
    const filepath = path.join(screenshotDir, filename);

    try {
        await screenshot({ filename: filepath });
        return filepath;
    } catch (err) {
        console.error("Screenshot failed:", err);
        return null;
    }
});