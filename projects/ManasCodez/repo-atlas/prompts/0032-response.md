This is still happening. GitHub Pages and the local Ollama model list returned HTTP 200. Ollama returned HTTP 403 for both the request and the browser preflight from the Pages origin. The previous rate-limit fixes do not change Ollama's allowed origins.

On macOS, quit Ollama, run `launchctl setenv OLLAMA_ORIGINS "https://manascodez.github.io"`, then reopen Ollama. Refresh RepoAtlas and choose Models → Test & list models. Allow local network access if prompted. This trusts the whole Pages origin. No system settings were changed. See the [Ollama FAQ](https://docs.ollama.com/faq).
