---
description: Start and preview the AudioJuicy Next.js development server
---

1. Navigate to the project root:
   ```powershell
   Set-Location "G:\STREAM ENGINE V2\vibe-editing\audiojuicy"
   ```
2. Start the Next.js development server (with Windows system CA enabled for `next/font`):
   ```powershell
   $env:NODE_OPTIONS = "--use-system-ca"
   npm.cmd run dev
   ```
3. Open the local URL printed by the dev server in the browser (e.g. `http://localhost:9002` or `http://localhost:3000`).
