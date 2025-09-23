import { useState, useEffect } from 'react'
import './App.css'

declare global {
  interface Window {
    require: unknown;
  }
}

const { ipcRenderer } = window.require('electron');

interface SessionStatus {
  isActive: boolean;
  sessionId?: string;
  elapsed?: number;
  remaining?: number;
  totalDuration?: number;
  screenshotCount?: number;
}

interface SessionSummary {
  success: boolean;
  sessionId?: string;
  startTime?: number;
  screenshots?: string[];
  totalScreenshots?: number;
  message?: string;
}

interface ScreenshotPreview {
  path: string;
  base64: string;
  name: string;
}

function App() {
  const [totalHours, setTotalHours] = useState(8.5);
  const [intervalMinutes, setIntervalMinutes] = useState(15);
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>({ isActive: false });
  const [sessionSummary, setSessionSummary] = useState<SessionSummary | null>(null);
  const [screenshotPreviews, setScreenshotPreviews] = useState<ScreenshotPreview[]>([]);
  const [message, setMessage] = useState('');

  // Update session status every second
  useEffect(() => {
    const interval = setInterval(async () => {
      const status = await ipcRenderer.invoke('get-session-status');
      setSessionStatus(status);

      // Auto-show summary when session ends
      if (!status.isActive && sessionStatus.isActive) {
        const summary = await ipcRenderer.invoke('get-session-summary');
        setSessionSummary(summary);
        await loadScreenshotPreviews(summary);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [sessionStatus.isActive]);

  const startSession = async () => {
    setMessage('Starting session...');
    const result = await ipcRenderer.invoke('start-session', totalHours, intervalMinutes);
    setMessage(result.message);
    setSessionSummary(null);
    setScreenshotPreviews([]);
  };

  const stopSession = async () => {
    setMessage('Stopping session...');
    const result = await ipcRenderer.invoke('stop-session');
    setMessage(result.message);

    if (result.success) {
      const summary = await ipcRenderer.invoke('get-session-summary');
      setSessionSummary(summary);
      await loadScreenshotPreviews(summary);
    }
  };

  const loadScreenshotPreviews = async (summary: SessionSummary) => {
    if (summary.screenshots && summary.screenshots.length > 0) {
      const previews: ScreenshotPreview[] = [];
      const maxPreviews = Math.min(6, summary.screenshots.length);

      for (let i = 0; i < maxPreviews; i++) {
        const screenshotPath = summary.screenshots[i];
        const base64 = await ipcRenderer.invoke('get-screenshot-base64', screenshotPath);
        if (base64) {
          previews.push({
            path: screenshotPath,
            base64,
            name: screenshotPath.split('/').pop() || `Screenshot ${i + 1}`
          });
        }
      }

      setScreenshotPreviews(previews);
    }
  };

  const formatTime = (milliseconds: number): string => {
    const hours = Math.floor(milliseconds / (1000 * 60 * 60));
    const minutes = Math.floor((milliseconds % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((milliseconds % (1000 * 60)) / 1000);
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const formatDate = (timestamp: number): string => {
    return new Date(timestamp).toLocaleString();
  };

  const openScreenshotsFolder = async () => {
    if (sessionSummary?.sessionId) {
      const result = await ipcRenderer.invoke('open-screenshots-folder', sessionSummary.sessionId);
      if (!result.success) {
        setMessage(result.message || 'Failed to open screenshots folder');
      }
    }
  };

  return (
    <div className="app">
      <h1>⏱️ Work Session Tracker</h1>

      <div className="session-config">
        <div className="input-group">
          <label>🕐 Total session (hours):</label>
          <input
            type="number"
            value={totalHours}
            onChange={(e) => setTotalHours(parseFloat(e.target.value))}
            min="0.5"
            disabled={sessionStatus.isActive}
            placeholder="8.5"
          />
        </div>

        <div className="input-group">
          <label>📸 Screenshot interval (minutes):</label>
          <input
            type="number"
            value={intervalMinutes}
            onChange={(e) => setIntervalMinutes(parseInt(e.target.value))}
            min="1"
            disabled={sessionStatus.isActive}
            placeholder="15"
          />
        </div>
      </div>

      <div className="session-controls">
        {!sessionStatus.isActive ? (
          <button onClick={startSession} className="start-btn">
            ▶️ Start Session
          </button>
        ) : (
          <button onClick={stopSession} className="stop-btn">
            ⏹️ Stop Session
          </button>
        )}
      </div>

      {message && (
        <div className="message">
          {message}
        </div>
      )}

      {sessionStatus.isActive && (
        <div className="session-info">
          <h3>🟢 Session Active</h3>
          <div className="status-grid">
            <div className="status-item">
              <strong>🆔 Session ID:</strong> {sessionStatus.sessionId}
            </div>
            <div className="status-item">
              <strong>⏰ Elapsed:</strong> {formatTime(sessionStatus.elapsed || 0)}
            </div>
            <div className="status-item">
              <strong>⏳ Remaining:</strong> {formatTime(sessionStatus.remaining || 0)}
            </div>
            <div className="status-item">
              <strong>📷 Screenshots taken:</strong> {sessionStatus.screenshotCount || 0}
            </div>
          </div>

          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{
                width: `${((sessionStatus.elapsed || 0) / (sessionStatus.totalDuration || 1)) * 100}%`
              }}
            ></div>
          </div>
        </div>
      )}

      {sessionSummary && sessionSummary.success && (
        <div className="session-summary">
          <h3>📊 Session Summary</h3>
          <div className="summary-info">
            <p><strong>🆔 Session ID:</strong> {sessionSummary.sessionId}</p>
            <p><strong>🕐 Started:</strong> {formatDate(sessionSummary.startTime || 0)}</p>
            <p><strong>📸 Total Screenshots:</strong> {sessionSummary.totalScreenshots}</p>

            <button onClick={openScreenshotsFolder} className="open-folder-btn">
              📁 Open Screenshots Folder
            </button>
          </div>

          {screenshotPreviews.length > 0 && (
            <div className="screenshots-preview">
              <h4>🖼️ Screenshots Preview:</h4>
              <div className="screenshots-grid">
                {screenshotPreviews.map((screenshot, index) => (
                  <div key={index} className="screenshot-item">
                    <img
                      src={screenshot.base64}
                      alt={`Screenshot ${index + 1}`}
                      className="screenshot-thumbnail"
                    />
                    <span className="screenshot-name">
                      {screenshot.name}
                    </span>
                  </div>
                ))}
                {sessionSummary?.screenshots && sessionSummary.screenshots.length > 6 && (
                  <div className="more-screenshots">
                    +{sessionSummary.screenshots.length - 6} more screenshots
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default App
