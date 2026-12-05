YT DROP

Minimal YouTube media downloader for Windows. Paste a URL, pick MP3 / WAV / MP4, download, then drag the finished file straight into FL Studio.

Use only for content you own or are authorized to download. Respect YouTube's Terms of Service and copyright law.

Tech Stack

• Electron + electron-vite
• React + TypeScript
• Vite
• yt-dlp (media retrieval)
• FFmpeg (audio/video conversion)

Requirements

• Node.js LTS
• Git
• Windows 10/11

Setup

npm install

External Binaries (required, not committed)

Download these and place them in resources/bin/:

File	Source
yt-dlp.exe	https://github.com/yt-dlp/yt-dlp/releases/latest
ffmpeg.exe	https://www.gyan.dev/ffmpeg/builds/ (release essentials build)

Verify:

.\resources\bin\yt-dlp.exe --version