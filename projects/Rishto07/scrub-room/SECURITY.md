# Security Model & Reporting — ScrubRoom

## Threat Model & Mitigations
- **Untrusted imported transcripts:** All content is rendered exclusively via React text nodes (no `dangerouslySetInnerHTML`, no `eval`, no script execution).
- **Content Security Policy:** `index.html` enforces `default-src 'self'; script-src 'self'; object-src 'none'; connect-src 'self'; base-uri 'self'; form-action 'self'`. *(Note: `frame-ancestors 'none'` cannot be enforced via `<meta>` tag and should be configured via HTTP response headers when hosted behind a server supporting custom headers.)*
- **File & scan limits:** Imports are capped at `5 MB`; per-message scanning is capped at `250,000` characters and `5,000` total findings to protect browser responsiveness.
- **ReDoS hygiene:** Detector patterns avoid nested unbounded quantifiers.
- **Export allowlist:** `buildAossieZipBytes()` only accepts paths matching `/^prompts\/\d{4}-(prompt|response|system|message)\.md$/`.
- **No sensitive console logging:** Finding previews shown in the UI are masked (`abc••••xy`).

## Reporting Vulnerabilities
Please report security issues responsibly through the repository maintainers' public contact instructions on GitHub or AOSSIE's security process. Do not post real leaked credentials in public issues.
