

# AGENTS.md — YT DROP

Guide for AI coding assistants (Claude Code, Cursor, etc.) working on this project.

## What This Project Is

YT DROP is a minimal Windows desktop app to download YouTube media (that the user is authorized to download) and convert it to MP3, WAV, or MP4, then drag the finished file into other apps (primarily FL Studio) via native Windows drag-and-drop.

## Tech Stack

- Electron (via electron-vite)
- React + TypeScript
- Vite
- yt-dlp for media retrieval
- FFmpeg for conversion
- electron-store for persistent history/settings

## Architecture Rules

- `src/main/`    Node.js side. Owns downloads, conversion, file management, history, IPC handlers.
- `src/preload/` The ONLY bridge. Expose a typed, minimal API via contextBridge. No raw ipcRenderer in the renderer.
- `src/renderer/` React UI. No direct Node, fs, or child_process access. Everything goes through `window.api`.

## Security (do not weaken)

- contextIsolation: true
- nodeIntegration: false
- sandbox may be false only because preload needs limited Node APIs.
- Validate every URL and user input in the main process before acting.
- Never expose arbitrary shell/exec access to the renderer.

## Commands

- `npm install`      Install dependencies
- `npm run dev`      Run in development
- `npm run build`    Build main/preload/renderer
- `npm run build:win` Build Windows installer (electron-builder)
- `npm run typecheck` Type-check both configs

## Conventions

- Code, identifiers, comments: English.
- All IPC channel names use a `domain:action` pattern, e.g. `download:start`, `history:list`.
- Shared TypeScript types live in `src/renderer/src/types` and are imported where needed.
- Centralized error handling: main process catches errors and returns `{ ok: false, error }` shaped results over IPC.

## External Binaries

- yt-dlp.exe and ffmpeg.exe live in `resources/bin/` and are NOT committed (see .gitignore).
- In packaging they must be included via electron-builder `extraResources` and located at runtime through `process.resourcesPath`.

## Current Status
Current Status

• Phase 2 complete: project foundation, secure window, working preload bridge.
• Phase 3 complete: main UI (URL input with validation, format selector, download button states, empty history panel).
• Phase 4 complete: real metadata via yt-dlp --dump-json (src/main/metadata.ts, IPC meta:fetch).
• Phase 5 complete: real download + conversion engine.
  • src/shared/types.ts is the single source of truth for types shared by main, preload and renderer (alias @shared).
  • src/main/downloader.ts spawns yt-dlp with --progress-template and --print after_move:filepath, parses stdout line by line, emits download:event to the renderer, and kills the process tree with taskkill /t on cancel.
  • src/main/fileManager.ts sanitizes file names and appends " (2)", " (3)" so files are never overwritten.
  • src/main/settings.ts persists the output folder with electron-store.
  • src/main/paths.ts resolves yt-dlp.exe / ffmpeg.exe in dev and packaged mode.
  • Error codes are produced in main and translated to Arabic in src/renderer/src/utils/errors.ts.
• Next: Phase 6 (download history + persistence), then Phase 7 (native Windows drag-and-drop).

IPC Channels

Channel	Direction	Purpose
app:ping	invoke	Health check
clipboard:readText	invoke	Read clipboard for the Paste button
meta:fetch	invoke	Fetch video metadata without downloading
download:start	invoke	Start a download, returns taskId
download:cancel	invoke	Cancel a running task
download:event	main → renderer	Live status, progress, done, error, cancelled
settings:getOutputDir	invoke	Current output folder
settings:chooseOutputDir	invoke	Folder picker, persists choice
file:showInFolder	invoke	Reveal a file in Explorer
file:openOutputDir	invoke	Open the output folder

## Phases

1. Architecture & planning — done
2. Foundation & GitHub — done
3. Main UI + format selector
4. Metadata + thumbnail retrieval
5. Download + conversion engine
6. History + persistence
7. Native Windows drag-and-drop
8. Error handling + testing
9. Windows packaging
10. Documentation + handoff