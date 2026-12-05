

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
Phase 2 complete: project foundation, secure window, working preload bridge.
Phase 3 complete: main UI (URL input with validation, format selector, download button states, empty history panel).
Phase 4 complete: real metadata fetching via yt-dlp --dump-json in src/main/metadata.ts, exposed over IPC channel meta:fetch, rendered by VideoCard.tsx. Download itself is still a temporary simulation in App.tsx.
Next: Phase 5 (real download + FFmpeg conversion engine with live progress).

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