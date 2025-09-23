# Requirements Document

## Introduction

This document outlines the requirements for a cross-platform desktop application built with Electron and TypeScript that tracks freelance work similar to Upwork's time tracking functionality. The application will be developed in three distinct stages, with each stage being fully functional before proceeding to the next. The core functionality includes time tracking, automatic screenshot capture, idle detection, and project/task management with a user-friendly interface.

## Requirements

### Requirement 1 - Stage 1: Basic Timer and Screenshot Functionality

**User Story:** As a freelancer, I want to track my work time with automatic screenshot capture so that I can provide proof of work to clients and maintain accurate time records.

#### Acceptance Criteria

1. WHEN I start the timer THEN the system SHALL begin tracking elapsed time and display it in real-time
2. WHEN I pause the timer THEN the system SHALL stop time tracking while preserving the current session data
3. WHEN I stop the timer THEN the system SHALL end the current session and save all session data
4. WHEN the timer is running THEN the system SHALL capture full-screen screenshots at configurable intervals (default 5 minutes)
5. WHEN screenshots are captured THEN the system SHALL save them locally in organized folders by date and project
6. WHEN a work session ends THEN the system SHALL store session data including start time, end time, and screenshot file paths in persistent storage (JSON or SQLite)
7. IF the application is restarted THEN the system SHALL preserve all previously saved session data and screenshots

### Requirement 2 - Stage 2: Idle Detection and Enhanced Storage

**User Story:** As a freelancer, I want the system to automatically detect when I'm not actively working so that my time tracking remains accurate and I don't bill clients for idle time.

#### Acceptance Criteria

1. WHEN the system detects no mouse or keyboard activity for a configurable duration THEN it SHALL automatically pause the timer
2. WHEN user activity resumes after an idle period THEN the system SHALL provide an option to resume timing or discard idle time
3. WHEN storing session data THEN the system SHALL support multiple projects and tasks with proper data relationships
4. WHEN screenshots are saved THEN the system SHALL link them to specific sessions, projects, and tasks
5. IF idle time exceeds the threshold THEN the system SHALL record the idle period separately from active work time
6. WHEN managing storage THEN the system SHALL maintain data integrity across projects, tasks, and sessions

### Requirement 3 - Stage 3: Project and Task Management UI

**User Story:** As a freelancer, I want a dashboard to manage multiple projects and tasks so that I can organize my work and easily switch between different client projects.

#### Acceptance Criteria

1. WHEN I access the dashboard THEN the system SHALL display all my projects and associated tasks
2. WHEN I create a new project THEN the system SHALL allow me to specify project details and save them persistently
3. WHEN I create tasks within a project THEN the system SHALL associate them with the correct project and allow independent time tracking
4. WHEN viewing active timers THEN the system SHALL display which project/task is currently being tracked
5. WHEN I select a session THEN the system SHALL show screenshot previews and total time worked for that session
6. WHEN I access settings THEN the system SHALL allow me to configure screenshot intervals and idle detection thresholds
7. WHEN viewing project summaries THEN the system SHALL display total time worked, number of sessions, and screenshot counts per project

### Requirement 4 - Cross-Platform and Technical Implementation

**User Story:** As a freelancer using different operating systems, I want the application to work consistently across Windows, macOS, and Linux so that I can use the same tool regardless of my setup.

#### Acceptance Criteria

1. WHEN the application is built THEN it SHALL use the existing Electron + React + TypeScript + Vite setup for cross-platform compatibility
2. WHEN capturing screenshots THEN the system SHALL use the screenshot-desktop Node.js module for reliable screen capture
3. WHEN detecting user activity THEN the system SHALL use the @jitsi/robotjs module for cross-platform mouse and keyboard monitoring (replacing iohook for better compatibility)
4. WHEN storing data THEN the system SHALL use better-sqlite3 for reliable database operations
5. WHEN the code is reviewed THEN it SHALL include comprehensive comments explaining all functionality
6. WHEN each stage is completed THEN it SHALL be fully functional and runnable before proceeding to the next stage
7. IF the application encounters errors THEN it SHALL handle them gracefully and provide meaningful error messages to the user
8. WHEN building for distribution THEN it SHALL use the existing electron-builder configuration for cross-platform packaging

### Requirement 5 - Data Management and Storage

**User Story:** As a freelancer, I want my work data to be stored securely and reliably so that I never lose important time tracking information or client work evidence.

#### Acceptance Criteria

1. WHEN storing session data THEN the system SHALL use either JSON files or SQLite database for reliable persistence
2. WHEN organizing screenshots THEN the system SHALL create a logical folder structure by date and project for easy navigation
3. WHEN the application starts THEN it SHALL verify data integrity and recover from any corruption if possible
4. WHEN managing large amounts of data THEN the system SHALL maintain reasonable performance for data retrieval and storage operations
5. IF storage space becomes limited THEN the system SHALL provide options for data archival or cleanup
6. WHEN backing up data THEN the system SHALL support export functionality for session data and screenshots
