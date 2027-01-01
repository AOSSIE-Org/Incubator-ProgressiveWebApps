# Static Deployment Guide — GitHub Pages

ScrubRoom is built as a **zero-backend static PWA** with `base: './'` in `vite.config.ts`, so it works cleanly both at domain root (`/`) and in GitHub Pages subdirectories (`/scrub-room/`).

## Build Locally
```bash
npm install
npm run build
```
Output is written to `dist/`, including:
- `dist/index.html` (strict CSP allowing localhost Ollama `:11434`, xOllama `:22434`, OpenAI, Gemini, Hugging Face, Tesseract CDN)
- `dist/manifest.webmanifest` (`start_url: "./"`, `scope: "./"`)
- `dist/sw.js` (build-time precached app-shell only; excludes `transformers.web-*`, `ort-*`, and `tesseract*`)

## Local Subdirectory Verification
```bash
npx vite preview --host 127.0.0.1 --port 4173 --base /scrub-room/
```
Verify:
1. App loads cleanly at `http://127.0.0.1:4173/scrub-room/`
2. Service worker activates with scope `/scrub-room/`
3. Reload offline succeeds and demo redaction works with zero network requests

## Using Local xOllama / Ollama From GitHub Pages
Set `OLLAMA_ORIGINS` before launching your local server:
```powershell
$env:OLLAMA_ORIGINS="https://<your-github-username>.github.io,http://127.0.0.1:4173"
$env:OLLAMA_VULKAN="false"   # Recommended on Intel Arc B390 if Vulkan probe fails
xollama serve                # Listens on http://127.0.0.1:22434
```
Select **xOllama (:22434)** in ScrubRoom → **AI Review** → **Local Ollama**.
