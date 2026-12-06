---
description: Build and typecheck the AudioJuicy Next.js project
---

1. Navigate to the project root:
   ```powershell
   Set-Location "G:\STREAM ENGINE V2\vibe-editing\audiojuicy"
   ```
2. Install dependencies:
   ```powershell
   npm.cmd install
   ```
3. Run TypeScript typechecking:
   ```powershell
   npm.cmd run typecheck
   ```
4. Build the Next.js production bundle (with Windows system CA enabled for `next/font`):
   ```powershell
   $env:NODE_OPTIONS = "--use-system-ca"
   npm.cmd run build
   ```
