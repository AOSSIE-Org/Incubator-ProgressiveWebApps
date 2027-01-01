# ScrubRoom Brand Guidelines

## Logo & Icons
- Primary vector mark: [`logo.svg`](logo.svg) (redacted-text geometric emblem on dark rounded square).
- Web & PWA icons (in `../public/`):
  - `icon.svg` (scalable SVG)
  - `icon-192.png` (192×192 PNG, `any`)
  - `icon-512.png` (512×512 PNG, `any`)
  - `apple-touch-icon.png` (180×180 PNG)

## Color Palette
Tokens match `src/index.css`:

| Role | Light Theme | Dark Theme |
|---|---|---|
| Background (`--bg`) | `#fafaf8` | `#121211` |
| Surface (`--surface`) | `#ffffff` | `#1a1a18` |
| Primary Text (`--text`) | `#18181b` | `#f4f4f1` |
| Muted Text (`--text-muted`) | `#52525b` | `#a1a1aa` |
| Accent (`--accent`) | `#b45309` | `#f59e0b` |
| Danger (`--danger`) | `#b91c1c` | `#f87171` |
| Success (`--ok`) | `#15803d` | `#4ade80` |
| Pending Span (`--mark-pending`) | `#fde68a` | `#78350f` |
| Redacted Span (`--mark-accepted`) | `#18181b` | `#f4f4f1` |

## Typography
Zero third-party web fonts are loaded (preserves local-first privacy and zero outbound font requests):
- **UI / Sans:** `ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`
- **Documents / Mono:** `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace`
