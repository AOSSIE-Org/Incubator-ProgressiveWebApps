# Demo Recording Guide — ScrubRoom

AOSSIE's `Incubator-ProgressiveWebApps` requires a short user-facing video showing the app being used in a browser, **including installation and offline use** (per `AOSSIE-Org/Info/Guides/Videos.md`).

## Recommended 2–3 Minute Shot List
1. **Intro & Install (0:00–0:25):** Open live ScrubRoom URL → show browser **Install PWA** button → launch standalone window.
2. **Deterministic Transcript Flow (0:25–1:05):** Click *Load synthetic demo* → *Analyze transcript* → show clickable highlights, Undo/Redo, *Sanitised* preview (`[SECRET_001]`, `[CREDENTIAL_001]`).
3. **Export AOSSIE `prompts/` ZIP (1:05–1:25):** Open *Export* → inspect `prompts/0001-prompt.md` → download & show verified archive.
4. **Local AI Review (1:25–1:55):** Open *AI Review* → show clear distinction between **Rules Only**, **Browser NER (non-LLM)**, **Browser LLM (`Qwen2.5-0.5B`)**, **Local Ollama / xOllama**, and **Cloud BYOK** payload preview. Run live `xollama` (`phi4-mini:latest`) or consented Browser NER if desired.
5. **Screenshot Privacy Workspace (1:55–2:25):** Switch to *Screenshots* → drop a synthetic terminal screenshot → draw manual opaque mask → toggle *Preview sanitised* → export clean PNG.
6. **Offline Verification (2:25–2:45):** Turn DevTools → **Offline** (or disconnect Wi-Fi) → reload app → run synthetic demo analysis offline!

*Do not show real API keys, private chats, or local passwords in the recording.*
