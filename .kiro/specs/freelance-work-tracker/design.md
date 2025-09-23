# Design Document

## Overview

The Freelance Work Tracker is a cross-platform desktop application built with Electron and TypeScript that provides comprehensive time tracking with automatic screenshot capture, idle detection, and project management capabilities. The application follows a staged development approach with three distinct phases, each building upon the previous functionality while maintaining full operational capability.

The architecture leverages Electron's main/renderer process model, with the main process handling system-level operations (screenshots, idle detection, file I/O) and the renderer process managing the user interface. Data persistence uses SQLite for structured data and a file system hierarchy for screenshot storage.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph "Electron Application"
        subgraph "Main Process"
            MP[Main Process Controller]
            TM[Timer Manager]
            SM[Screenshot Manager]
            IDM[Idle Detection Manager]
            DM[Data Manager]
            FS[File System Handler]
        end

        subgraph "Renderer Process"
            UI[React/HTML UI]
            TC[Timer Controller]
            PM[Project Manager]
            SM_UI[Settings Manager]
        end

        subgraph "Storage Layer"
            DB[(SQLite Database)]
            SS[Screenshot Storage]
            CF[Config Files]
        end
    end

    MP <--> UI
    TM --> DB
    SM --> SS
    IDM --> TM
    DM <--> DB
    FS --> SS
    TC <--> TM
    PM <--> DM
```

### Process Communication

- **IPC (Inter-Process Communication)**: Main and renderer processes communicate via Electron's IPC mechanism
- **Event-Driven Architecture**: Timer events, screenshot captures, and idle detection use event emitters
- **State Management**: Centralized state management in renderer process with persistence to main process

### Technology Stack

- **Framework**: Electron 38+ with TypeScript 5.8+
- **UI Framework**: React 19+ with TypeScript and Vite for development
- **Database**: SQLite3 with better-sqlite3 driver
- **Screenshot Capture**: screenshot-desktop npm package
- **Idle Detection**: @jitsi/robotjs npm package for cross-platform activity monitoring
- **Build System**: Vite for React UI, TypeScript compiler for Electron main process
- **Testing**: Jest for unit tests, Playwright for E2E testing
- **Packaging**: electron-builder for cross-platform distribution

## Components and Interfaces

### Stage 1 Components

#### Timer Manager

```typescript
interface ITimerManager {
  startTimer(projectId?: string, taskId?: string): Promise<string>; // returns sessionId
  pauseTimer(sessionId: string): Promise<void>;
  stopTimer(sessionId: string): Promise<SessionData>;
  getCurrentSession(): SessionData | null;
  getElapsedTime(sessionId: string): number;
}

interface SessionData {
  id: string;
  projectId?: string;
  taskId?: string;
  startTime: Date;
  endTime?: Date;
  pausedDuration: number;
  screenshotPaths: string[];
  status: "active" | "paused" | "completed";
}
```

#### Screenshot Manager

```typescript
interface IScreenshotManager {
  startCapture(sessionId: string, intervalMinutes: number): void;
  stopCapture(sessionId: string): void;
  captureNow(sessionId: string): Promise<string>; // returns file path
  getScreenshotPath(sessionId: string, timestamp: Date): string;
}

interface ScreenshotConfig {
  intervalMinutes: number;
  quality: number;
  format: "png" | "jpg";
  includeTimestamp: boolean;
}
```

#### Data Manager

```typescript
interface IDataManager {
  saveSession(session: SessionData): Promise<void>;
  getSession(sessionId: string): Promise<SessionData | null>;
  getAllSessions(): Promise<SessionData[]>;
  updateSession(
    sessionId: string,
    updates: Partial<SessionData>
  ): Promise<void>;
  deleteSession(sessionId: string): Promise<void>;
}
```

### Stage 2 Components

#### Idle Detection Manager

```typescript
interface IIdleDetectionManager {
  startMonitoring(thresholdMinutes: number): void;
  stopMonitoring(): void;
  getCurrentIdleTime(): number;
  onIdleDetected(callback: (idleTime: number) => void): void;
  onActivityResumed(callback: () => void): void;
}

interface IdleConfig {
  thresholdMinutes: number;
  checkIntervalSeconds: number;
  pauseOnIdle: boolean;
  promptOnResume: boolean;
}

// Note: Using @jitsi/robotjs for cross-platform compatibility
// Alternative approach using system idle time polling instead of global hooks
interface SystemIdleDetector {
  getIdleTime(): number; // Returns system idle time in milliseconds
  isUserActive(): boolean;
}
```

#### Enhanced Data Models

```typescript
interface Project {
  id: string;
  name: string;
  description?: string;
  clientName?: string;
  hourlyRate?: number;
  createdAt: Date;
  isActive: boolean;
}

interface Task {
  id: string;
  projectId: string;
  name: string;
  description?: string;
  estimatedHours?: number;
  createdAt: Date;
  isActive: boolean;
}

interface EnhancedSessionData extends SessionData {
  projectId: string;
  taskId?: string;
  idlePeriods: IdlePeriod[];
  totalActiveTime: number;
  totalIdleTime: number;
}

interface IdlePeriod {
  startTime: Date;
  endTime: Date;
  duration: number;
  wasDiscarded: boolean;
}
```

### Stage 3 Components

#### Project Manager

```typescript
interface IProjectManager {
  createProject(project: Omit<Project, "id" | "createdAt">): Promise<Project>;
  updateProject(id: string, updates: Partial<Project>): Promise<Project>;
  deleteProject(id: string): Promise<void>;
  getProject(id: string): Promise<Project | null>;
  getAllProjects(): Promise<Project[]>;
  getProjectSessions(projectId: string): Promise<EnhancedSessionData[]>;
}

interface ITaskManager {
  createTask(task: Omit<Task, "id" | "createdAt">): Promise<Task>;
  updateTask(id: string, updates: Partial<Task>): Promise<Task>;
  deleteTask(id: string): Promise<void>;
  getTask(id: string): Promise<Task | null>;
  getProjectTasks(projectId: string): Promise<Task[]>;
  getTaskSessions(taskId: string): Promise<EnhancedSessionData[]>;
}
```

#### UI Components

```typescript
interface DashboardProps {
  projects: Project[];
  activeSessions: EnhancedSessionData[];
  onProjectSelect: (project: Project) => void;
  onTaskSelect: (task: Task) => void;
}

interface TimerDisplayProps {
  session: EnhancedSessionData | null;
  onStart: () => void;
  onPause: () => void;
  onStop: () => void;
}

interface ScreenshotPreviewProps {
  screenshots: string[];
  sessionId: string;
  onScreenshotClick: (path: string) => void;
}
```

## Data Models

### Database Schema

```sql
-- Projects table
CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  client_name TEXT,
  hourly_rate REAL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  is_active BOOLEAN DEFAULT 1
);

-- Tasks table
CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  estimated_hours REAL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  is_active BOOLEAN DEFAULT 1,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

-- Sessions table
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  project_id TEXT,
  task_id TEXT,
  start_time DATETIME NOT NULL,
  end_time DATETIME,
  paused_duration INTEGER DEFAULT 0,
  total_active_time INTEGER DEFAULT 0,
  total_idle_time INTEGER DEFAULT 0,
  status TEXT CHECK(status IN ('active', 'paused', 'completed')) DEFAULT 'active',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL
);

-- Screenshots table
CREATE TABLE screenshots (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  file_path TEXT NOT NULL,
  captured_at DATETIME NOT NULL,
  file_size INTEGER,
  FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
);

-- Idle periods table
CREATE TABLE idle_periods (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  start_time DATETIME NOT NULL,
  end_time DATETIME NOT NULL,
  duration INTEGER NOT NULL,
  was_discarded BOOLEAN DEFAULT 0,
  FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
);

-- Settings table
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### File System Structure

```
app-data/
├── database/
│   └── freelance-tracker.db
├── screenshots/
│   ├── 2024/
│   │   ├── 01/
│   │   │   ├── 15/
│   │   │   │   ├── project-abc/
│   │   │   │   │   ├── session-123_14-30-00.png
│   │   │   │   │   └── session-123_14-35-00.png
│   │   │   │   └── project-def/
│   │   │   └── 16/
│   │   └── 02/
│   └── thumbnails/
├── exports/
└── logs/
    ├── app.log
    └── error.log
```

## Error Handling

### Error Categories and Strategies

#### System-Level Errors

- **Screenshot Capture Failures**: Retry mechanism with exponential backoff, fallback to manual capture
- **Database Connection Issues**: Connection pooling, automatic reconnection, data integrity checks
- **File System Errors**: Permission validation, disk space monitoring, automatic cleanup

#### User-Level Errors

- **Invalid Input Validation**: Real-time form validation with clear error messages
- **Concurrent Session Conflicts**: Session locking mechanism, user notification system
- **Data Loss Prevention**: Auto-save functionality, periodic backups, recovery mechanisms

#### Error Recovery Patterns

```typescript
interface ErrorHandler {
  handleScreenshotError(error: Error, sessionId: string): Promise<void>;
  handleDatabaseError(error: Error, operation: string): Promise<void>;
  handleIdleDetectionError(error: Error): Promise<void>;
  recoverFromCriticalError(error: CriticalError): Promise<boolean>;
}

interface CriticalError extends Error {
  severity: "low" | "medium" | "high" | "critical";
  recoverable: boolean;
  userAction?: string;
}
```

### Logging Strategy

- **Application Logs**: Structured logging with Winston, log rotation, configurable levels
- **Error Tracking**: Centralized error collection, stack trace preservation
- **Performance Monitoring**: Timer accuracy tracking, screenshot capture performance, database query optimization

## Testing Strategy

### Unit Testing

- **Timer Logic**: Precision testing, pause/resume functionality, time calculation accuracy
- **Data Layer**: CRUD operations, data integrity, migration testing
- **Screenshot Manager**: Capture functionality, file naming, storage organization
- **Idle Detection**: Activity monitoring, threshold detection, event handling

### Integration Testing

- **IPC Communication**: Main/renderer process communication, event handling
- **Database Integration**: SQLite operations, transaction handling, concurrent access
- **File System Operations**: Screenshot storage, directory creation, cleanup operations

### End-to-End Testing

- **Complete Workflows**: Start timer → capture screenshots → stop timer → verify data
- **Multi-Session Scenarios**: Concurrent sessions, project switching, data consistency
- **Error Scenarios**: Network failures, disk full conditions, permission issues

### Performance Testing

- **Memory Usage**: Long-running sessions, screenshot accumulation, garbage collection
- **CPU Usage**: Idle detection overhead, screenshot capture impact
- **Storage Growth**: Database size over time, screenshot storage optimization

### Testing Tools and Framework

```typescript
// Jest configuration for unit tests
interface TestConfig {
  testEnvironment: "node" | "jsdom";
  setupFiles: string[];
  testMatch: string[];
  collectCoverageFrom: string[];
  coverageThreshold: {
    global: {
      branches: number;
      functions: number;
      lines: number;
      statements: number;
    };
  };
}

// Spectron for E2E testing
interface E2ETestSuite {
  setupElectronApp(): Promise<Application>;
  testTimerFunctionality(): Promise<void>;
  testScreenshotCapture(): Promise<void>;
  testIdleDetection(): Promise<void>;
  testProjectManagement(): Promise<void>;
  teardownElectronApp(): Promise<void>;
}
```

### Stage-Specific Testing Approach

#### Stage 1 Testing Focus

- Timer accuracy and reliability
- Screenshot capture consistency
- Data persistence verification
- Basic error handling

#### Stage 2 Testing Focus

- Idle detection accuracy
- Enhanced data model integrity
- Multi-project data separation
- Performance with increased complexity

#### Stage 3 Testing Focus

- UI responsiveness and usability
- Complete workflow testing
- Settings persistence and application
- Cross-platform compatibility verification
