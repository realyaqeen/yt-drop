# AGENTS.md — YT DROP

Guide for AI coding assistants (Claude Code, Cursor, Codex, etc.) working on this project.
Read this whole file before changing anything.

## 1. Owner & Communication Rules

- The owner is NOT an experienced programmer.
- All explanations, questions, progress updates and instructions to the owner MUST be in simple Egyptian Arabic.
- All code, identifiers, file names, comments and commit messages stay in English.
- Give the owner exact PowerShell commands to run. Assume Windows 10/11, PowerShell and VS Code.
- When changing a file, prefer giving the COMPLETE file content instead of partial edits. Partial edits caused most past bugs (see Section 13).
- After every change, the owner must run `npm run typecheck` and `npm run dev` before committing.
- Distribution is Portable .exe only. Do NOT add an NSIS installer or any other installer target.

## 2. What This Project Is

YT DROP is a minimal Windows desktop utility:

1. Paste a YouTube URL (Paste button or Ctrl+V anywhere in the window).
2. Metadata (thumbnail, title, duration, uploader) is fetched automatically.
3. Choose MP3, WAV or MP4.
4. Click DOWNLOAD and watch live progress, speed and ETA.
5. Drag the finished file directly into FL Studio (native Windows drag-and-drop), from the completed card or from any history item thumbnail.

Legal: the app is intended only for content the user owns or is authorized to download. Do not add features that bypass DRM, private content, paid access, login walls or other access controls.

## 3. Tech Stack

| Part | Choice | Version (package.json) |
|------|--------|------------------------|
| Desktop shell | Electron | ^31.1.0 |
| Build tool | electron-vite | ^2.3.0 |
| UI | React | ^18.3.1 |
| Language | TypeScript (strict) | ^5.5.2 |
| Bundler | Vite | ^5.3.2 |
| Persistence | electron-store | ^8.2.0 (CommonJS-compatible, do NOT upgrade to 9+ which is ESM-only) |
| Packaging | electron-builder | ^24.13.3 |
| Media retrieval | yt-dlp.exe | external binary |
| Conversion | ffmpeg.exe | external binary |

## 4. Project Structure

```
yt-drop/
├── electron-builder.yml        Packaging config (portable x64 only)
├── electron.vite.config.ts     main / preload / renderer build config + @shared alias
├── package.json
├── tsconfig.json               References node + web configs
├── tsconfig.node.json          main + preload + shared
├── tsconfig.web.json           renderer + shared
├── AGENTS.md
├── README.md
├── build/
│   └── icon.ico                Optional app icon (256x256)
├── resources/
│   └── bin/                    yt-dlp.exe + ffmpeg.exe (NOT committed)
└── src/
    ├── shared/
    │   └── types.ts            SINGLE source of truth for shared types
    ├── main/                   Electron main process (Node side)
    │   ├── index.ts            Window creation + ALL ipcMain handlers
    │   ├── paths.ts            Resolves binaries (dev vs packaged) + default output dir
    │   ├── settings.ts         electron-store: outputDir
    │   ├── fileManager.ts      sanitizeFileName, buildUniqueBaseName
    │   ├── metadata.ts         yt-dlp --dump-json (no download)
    │   ├── downloader.ts       Download/convert engine, progress, cancel, history write
    │   ├── history.ts          electron-store: history items
    │   ├── thumbnailCache.ts   Caches thumbnails to userData/thumbnails/<videoId>.jpg
    │   ├── analyzer.ts         BPM/key analysis (Essentia.js via worker thread)
    │   └── analysisWorker.ts   Worker thread for Essentia.js (off main thread)
    ├── preload/
    │   ├── index.ts            contextBridge: exposes window.api (the ONLY bridge)
    │   └── index.d.ts          Declares window.api type for the renderer
    └── renderer/
        ├── index.html          Must live here (not inside renderer/src) + CSP meta tag
        └── src/
            ├── main.tsx
            ├── App.tsx         State + wiring of all components
            ├── styles/global.css
            ├── types/index.ts  Re-exports from @shared/types ONLY (no local definitions)
            ├── utils/youtube.ts    extractVideoId, isYouTubeUrl, normalizeYouTubeUrl
            ├── i18n/index.tsx      i18n layer (Arabic/English strings)
            └── components/
                ├── Header.tsx
                ├── UrlInput.tsx
                ├── VideoCard.tsx
                ├── FormatSelector.tsx
                ├── DownloadButton.tsx
                ├── CompletedCard.tsx   Draggable via DraggableFile
                ├── OutputDirBar.tsx
                ├── HistoryPanel.tsx    Thumbnail of each item is draggable
                ├── DraggableFile.tsx   Native drag wrapper
                └── AnalysisBadges.tsx  BPM/Key display + re-check buttons
```

Where code belongs (strict)

- Anything using `ipcMain`, `BrowserWindow`, `dialog`, `shell`, `nativeImage`, `fs`, `child_process` → `src/main/`.
- Anything using `ipcRenderer` or `contextBridge` → `src/preload/` ONLY.
- The renderer never touches Node APIs. Everything goes through `window.api`.
- Types used by more than one layer → `src/shared/types.ts`, imported via `@shared/types`.

## 5. Security (do not weaken)

- `contextIsolation: true`
- `nodeIntegration: false`
- `sandbox: false` only because the preload needs it; keep the preload API minimal.
- Validate every IPC argument in main (typeof checks, URL regex, `existsSync` for file paths).
- Never expose generic exec/shell/fs access to the renderer.
- External links open in the system browser via `setWindowOpenHandler` → `shell.openExternal`.
- CSP in `src/renderer/index.html` allows `img-src https:` for YouTube thumbnails.

## 6. Commands

| Command | Purpose |
|---------|---------|
| `npm install` | Install dependencies |
| `npm run dev` | Run in development (hot reload) |
| `npm run typecheck` | Type-check node + web configs. Must pass before every commit |
| `npm run build` | Build main/preload/renderer into out/ |
| `npm run build:win` | typecheck + build + electron-builder → release/YT-DROP-<version>-portable.exe |
| `npm run test:analysis` | Generate synthetic fixtures and run accuracy tests |

## 7. External Binaries

- `resources/bin/yt-dlp.exe` from https://github.com/yt-dlp/yt-dlp/releases/latest
- `resources/bin/ffmpeg.exe` from https://www.gyan.dev/ffmpeg/builds/ (release essentials, bin/ffmpeg.exe)
- Both are ignored by git (`resources/bin/*.exe`). They must exist locally before `npm run dev` downloads and before `npm run build:win`.
- `src/main/paths.ts`:
  - dev: `app.getAppPath()/resources/bin/<name>`
  - packaged: `process.resourcesPath/bin/<name>`
- `electron-builder.yml` copies them with `extraResources` (from: `resources/bin`, to: `bin`).
- No YouTube API key is used. Nothing secret exists in this repo.

## 8. IPC Channels

| Channel | Type | Purpose |
|---------|------|---------|
| `app:ping` | invoke | Health check, returns 'ok' |
| `clipboard:readText` | invoke | Clipboard text for the Paste button |
| `meta:fetch` | invoke | Video metadata, returns `{ ok, data?, error? }` |
| `download:start` | invoke | Starts a task, returns `StartDownloadResult` (`{ ok: true, taskId }` or `{ ok: false, code }`) |
| `download:cancel` | invoke | Cancels a task by id |
| `download:event` | main → renderer | `DownloadEvent`: status / progress / done / error / cancelled |
| `settings:getOutputDir` | invoke | Current output folder |
| `settings:chooseOutputDir` | invoke | Folder picker, persists the choice |
| `file:showInFolder` | invoke | Reveal a file in Explorer |
| `file:openOutputDir` | invoke | Open the output folder |
| `history:list` | invoke | List persisted history |
| `history:remove` | invoke | `(id, deleteFile)` remove entry, optionally delete the file |
| `history:clear` | invoke | Clear history (files stay on disk) |
| `drag:start` | send (one-way) | `{ filePath, iconPath? }` starts native OS drag |
| `analysis:tempo` | invoke | Analyze BPM of a local file → `{ ok: true, data: TempoResult } \| { ok: false, code: AnalysisErrorCode }` |
| `analysis:key` | invoke | Analyze key of a local file → `{ ok: true, data: KeyResult } \| { ok: false, code: AnalysisErrorCode }` |

Naming convention: `domain:action`. Add new channels in three places: `src/main/index.ts` (handler), `src/preload/index.ts` (api method), and this table.

## 9. Download Engine (src/main/downloader.ts)

- Spawns yt-dlp with `windowsHide: true`, `--newline`, `--no-playlist`, `--no-mtime`, `--ffmpeg-location <ffmpeg.exe>`.
- Progress: `--progress-template "YTD_PROGRESS|downloaded|total|estimate|speed|eta"`, parsed line by line from stdout.
- Final path: `--print "after_move:YTD_FINALPATH|%(filepath)s"`.
- Status switches to converting when lines start with `[ExtractAudio]`, `[Merger]`, `[VideoConvertor]`, `[Fixup...`.
- Format arguments:
  - MP3: `bestaudio`, `-x --audio-format mp3 --audio-quality 0 --embed-thumbnail --embed-metadata --convert-thumbnails jpg` (cover art embedded in the file)
  - WAV: `bestaudio`, `-x --audio-format wav --embed-metadata` (WAV cannot hold cover art)
  - MP4: `bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b --merge-output-format mp4 --embed-thumbnail --embed-metadata`
- Duplicate protection: key `url|format` in `activeKeys`; a second identical start returns `DUPLICATE`.
- File naming: `sanitizeFileName(title)` + `buildUniqueBaseName` appends ` (2)`, ` (3)`. Existing files are never overwritten.
- Cancel: `taskkill /pid <pid> /f /t` kills yt-dlp and its FFmpeg children. `cancelAll()` runs on `before-quit`.
- The close callback is async. On success it: verifies the file exists and size > 0, caches the thumbnail, calls `addHistory()`, then sends exactly ONE done event.
- Errors are classified into `ErrorCode` values (`INVALID_URL`, `YTDLP_MISSING`, `FFMPEG_MISSING`, `DUPLICATE`, `NETWORK`, `UNAVAILABLE`, `DISK_SPACE`, `PERMISSION`, `CONVERSION`, `OUTPUT_MISSING`, `UNKNOWN`). Arabic text lives only in `src/renderer/src/i18n/index.tsx`.

## 10. History, Thumbnails, Settings

- `history.ts`: electron-store file `history.json` in userData. Max 100 items, newest first, deduplicated by `filePath`.
- `HistoryItem` (in `src/shared/types.ts`): `id`, `videoId`, `title`, `uploader`, `thumbnail`, `thumbnailLocal`, `format`, `fileName`, `filePath`, `size`, `createdAt`, `bpm?`, `bpmAlternatives?`, `key?`, `camelot?`. It has NO status field; only completed downloads are stored.
- Removing a history entry never deletes the file unless `deleteFile === true` (UI asks for confirmation).
- `thumbnailCache.ts`: downloads with Electron `net.request`, buffers chunks, writes with `fs.writeFile`. Electron's `IncomingMessage` has no `pipe()` or `resume()`; do not use them.
- `settings.ts`: electron-store file `settings.json`, key `outputDir`. Default is `Downloads/YT DROP`, created automatically.

## 11. Native Drag-and-Drop (critical feature)

- `DraggableFile.tsx` wraps any element with `draggable` and in `onDragStart` calls `e.preventDefault()` then `window.api.startDrag(filePath, iconPath)`.
- Main (`drag:start`) checks `existsSync(filePath)`, builds the icon from the cached local thumbnail resized to width 64, falls back to a 1x1 PNG data URL (Electron requires a non-empty icon), then calls `event.sender.startDrag({ file, icon })`.
- The dragged item is the real local file path, which is what FL Studio accepts.
- Draggable places: `CompletedCard` and the thumbnail of every `HistoryPanel` item.
- Images inside draggable areas use `draggable={false}` and `pointer-events: none` so they do not start an HTML drag.

## 12. Analysis Engine (Essentia.js via Worker Thread)

- **Library**: `essentia.js` (npm, official WASM build from MTG/UPF). Algorithms used:
  - `RhythmExtractor2013` (multifeature beat tracker) for tempo.
  - `PercivalBpmEstimator` for cross-check.
  - `KeyExtractor` (HPCP with tuning correction + profiles: edma, bgate, temperley, krumhansl, shaath) for key.
- **Worker thread**: `src/main/analysisWorker.ts` runs via Node `worker_threads` (off main thread so UI never freezes). Built as a second entry in `electron.vite.config.ts` → emitted to `out/main/analysisWorker.js`. Lazy-started on first request, reused for subsequent calls.
- **Decoding** (main side, `src/main/analyzer.ts`): uses bundled `ffmpeg.exe` to decode to mono float32 LE at 44100 Hz (`-ac 1 -ar 44100 -f f32le pipe:1`). `RhythmExtractor2013` requires 44100 Hz. Cap decoded audio at 360 s. Transfer `Float32Array` to worker (transferable buffer). Error if ffmpeg fails or audio < 5 s.
- **Tempo algorithm** (in worker):
  - Run `RhythmExtractor2013` with method `multifeature`, minTempo 50, maxTempo 210 on up to first 180 s (skip first 5 s if file is long enough).
  - Run `PercivalBpmEstimator` on same signal as cross-check.
  - Refine precision: median of `bpmIntervals` → 60/median; if within 1.5 BPM of extractor's bpm, use it.
  - Octave resolution for beats/hip-hop/trap/drill: if estimators disagree by ~x2 or ~x0.5 (within 4%), pick candidate in 70–180 range closest to Percival; otherwise trust RhythmExtractor2013.
  - Round to nearest integer, but if refined value is within 0.15 of x.5 keep one decimal.
  - Return `{ bpm, alternatives: [half, double] filtered to 50–220, confidence }` where confidence from RhythmExtractor2013 (normalize 0–5.32 scale: <1.5 low, <3.5 medium, else high).
- **Key algorithm** (in worker):
  - Use full decoded audio (up to 360 s).
  - Run `KeyExtractor` with `hpcpSize 36`, `averageDetuningCorrection true`, `frameSize 4096`, `hopSize 4096`, and estimate tuning first with `TuningFrequencyExtractor` if available (pass as `tuningFrequency`); otherwise rely on detuning correction.
  - Run with several profiles: `edma`, `bgate`, `temperley`, `krumhansl`, `shaath`. Weighted vote: each profile votes for key+scale weighted by its strength; `edma` and `bgate` get weight 1.2 (best for electronic/beat music), others 1.0. Winner = highest total.
  - Return `{ key: 'A', scale: 'minor', label: 'A minor', camelot: '8A', relative: 'C major', confidence: low|medium|high, strength }`. Use sharps by default but map to common enharmonic names (Bb, Eb, Ab, Db instead of A#, D#, G#, C# for major keys; keep F#/C#/G# minor). Camelot mapping must be correct (e.g. A minor=8A, C major=8B, F# minor=11A, E minor=9A, G major=9B).
  - Confidence: from vote agreement (all agree = high, majority = medium, else low).
- **Caching**: Decoded PCM cached for most recent file (one entry) so pressing Check Tempo then Check Key does not decode twice.
- **Persistence**: On success, update matching history item (by `filePath`) with `bpm`, `bpmAlternatives`, `key` label, `camelot` via `updateHistoryAnalysis(filePath, patch)` in `history.ts`.

## 13. Packaging (electron-builder.yml)

- `appId: com.realyaqeen.ytdrop`, `productName: YT DROP`.
- Target: portable, x64 only. Output: `release/YT-DROP-${version}-portable.exe`.
- `files` excludes `src`, `resources`, configs and docs from the app bundle.
- `extraResources` ships yt-dlp.exe and ffmpeg.exe to `resources/bin`.
- `asarUnpack: node_modules/essentia.js/**` if WASM fails to load inside asar.
- `npmRebuild: false`.
- The exe is unsigned, so Windows SmartScreen shows "Windows protected your PC" (More info → Run anyway).
- Portable startup takes about 3 to 8 seconds because it self-extracts. History and settings persist in userData.
- If the build fails with "Cannot create symbolic link", enable Windows Developer Mode or run PowerShell as Administrator.
- Only the *-portable.exe is distributed (via GitHub Releases). Never commit `release/`.

## 14. License

- `essentia.js` is **AGPL-3.0**. The distributed app must keep its source publicly available (the GitHub repo must stay public while distributing the exe).
- `package.json` `"license": "AGPL-3.0-or-later"`.
- Mention in README.

## 15. Lessons Learned (avoid repeating these bugs)

1. Duplicate `import ... from 'electron'` lines in `src/main/index.ts` broke typecheck twice. When an import changes, replace the line; never add a second one.
2. Preload code (ipcRenderer calls) was once pasted into `src/main/index.ts`. Respect the layer rules in Section 4.
3. `await` inside a non-async `proc.on('close')` callback broke the build. Keep that callback async.
4. A second local `HistoryItem` interface in `src/renderer/src/types/index.ts` conflicted with the shared one. That file must only re-export from `@shared/types`.
5. The done event was sent twice. Exactly one `send({ type: 'done' })` per task.
6. `index.html` must be in `src/renderer/`, not `src/renderer/src/`, or the dev server returns 404 (black window).
7. Partial edits to `App.tsx` left unbalanced brackets. Prefer full-file replacements.
8. `essentia.js` WASM loading can fail inside asar; use `asarUnpack` in `electron-builder.yml`.

## 16. Known Limitations / Tech Debt

- No automated tests yet beyond synthetic analysis fixtures. Testing is manual (see Section 18).
- `meta:fetch` returns raw English yt-dlp error text, not an `ErrorCode` + Arabic message. Should be unified with i18n layer.
- `meta:fetch` only checks `typeof url`; it should also apply the YouTube URL regex like downloader.ts.
- `src/main/metadata.ts` declares its own `VideoMeta`; it should import from `@shared/types`.
- The YouTube URL regex exists in both `utils/youtube.ts` (renderer) and `downloader.ts` (main). Could move to `src/shared/`.
- Only one download runs at a time from the UI, although the engine supports multiple tasks.
- Default Windows title bar (custom title bar was deferred).
- yt-dlp inside a shipped portable exe cannot self-update; a new build is required.

## 17. Updating yt-dlp (when YouTube breaks downloads)

```powershell
Invoke-WebRequest -Uri "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe" -OutFile ".\resources\bin\yt-dlp.exe"
.\resources\bin\yt-dlp.exe --version
npm version patch --no-git-tag-version
npm run typecheck
npm run dev
npm run build:win
git add .
git commit -m "Release vX.Y.Z with updated yt-dlp"
git push
```

Then create a GitHub Release vX.Y.Z and upload `release/YT-DROP-X.Y.Z-portable.exe`. Old copies do not update themselves.

## 18. Manual Test Checklist (run before every release)

1. Paste button and Ctrl+V fill the URL; border is green for valid, red for invalid.
2. Thumbnail, title, uploader and duration appear; DOWNLOAD enables only after metadata loads.
3. MP3, WAV and MP4 each download; progress, speed and ETA update; "converting" state shows.
4. MP3 and MP4 contain embedded cover art (check in Explorer preview or VLC).
5. Cancel (✕) stops immediately and leaves no running yt-dlp/ffmpeg process.
6. Same video twice gives name `(2).ext`; never overwrites.
7. History item appears, survives app restart, actions work (open folder, remove, delete file with confirmation).
8. Dragging the completed card and a history thumbnail into FL Studio drops the real file.
9. Changing the output folder persists after restart.
10. The packaged portable exe works from the Desktop on its own.
11. Check Tempo / Check Key buttons work on CompletedCard and History items.
12. Analysis results persist in history and show immediately on restart.
13. Synthetic fixtures test passes (`npm run test:analysis`).

## 19. Current Status

| Phase | Status |
|-------|--------|
| 1. Architecture & planning | Done |
| 2. Foundation & GitHub | Done |
| 3. Main UI + format selector | Done |
| 4. Metadata + thumbnail retrieval | Done |
| 5. Download + conversion engine | Done |
| 6. History + persistence + embedded cover art | Done |
| 7. Native drag-and-drop to FL Studio | Done (built together with Phase 6) |
| 8. Error handling + testing | Partial: error codes + Arabic messages done; no automated tests |
| 9. Windows packaging | Done: portable exe only |
| 10. Documentation + handoff | Done (this file + README.md) |
| 11. Accurate BPM/Key analysis (Essentia.js) | In Progress |

## 20. Suggested Next Work

1. "Check for updates" button that compares package.json version with the latest GitHub Release and opens the download page.
2. Fix the items in Section 16 (unify metadata errors, shared URL regex, shared VideoMeta).
3. Custom minimal title bar matching the dark theme.
4. Basic automated tests for fileManager.ts, utils/youtube.ts and progress-line parsing.