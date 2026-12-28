# Data boundaries

The browser reads user-selected files. Public imports send the repository and revision to GitHub. The raw-content host receives selected paths, with the GitHub blob API as a fallback. File filters cannot detect every hard-coded secret. Inspect source before sharing or requesting inference.

Saving is explicit. Dexie keeps source, graph, bookmarks, positions, completed steps, task text and validated model results in IndexedDB. The theme lives in localStorage. JSON includes source and progress, omits the result cache and reconstructs graph records on import. Diagrams and Markdown reveal names and relationships. Sharing a link does not publish a workspace. A hosting provider can log visits including URL parameters.

Local Ollama requests go to loopback only. Browser inference downloads weights and model libraries from their configured hosts. Gemini discovery sends the key to Google in a request header. Generation requires a separate action with the request visible. Session keys never belong in a workspace. Review provider policies before use.

Use the menu beside a recent workspace to delete it or clear all saved workspaces. Clear browser site data to discard model caches and the offline shell. Delete downloaded files separately. No analytics or remote account service is included.

Opening the assistant prepares local excerpts in a worker. Common credential assignments and private key blocks are masked, with original line numbering retained. Review **Exact request** for embedded sensitive values, including in paths, questions and prior context. Masking is heuristic. The sidebar keeps up to 20 turns in memory. Clearing it leaves previously cached answers in the workspace. Delete the saved workspace to remove its persisted copy.

RepoAtlas checks answer titles, facts and interpretations for common credential patterns before adding them to the conversation. It skips caching raw answers that match those patterns. This check can miss sensitive text or withhold legitimate examples. It cannot undo a request sent to a provider. The Gemini attempt counter and provider cooldowns stay in page memory and reset on reload.
