<script lang="ts">
  import {
    PanelsTopLeft,
    Blocks,
    Waypoints,
    LayoutTemplate,
    Library,
    Palette,
    FileCode,
    Database,
    Settings2,
    BookOpen,
    FlaskConical,
    Shield,
    Box,
    CircleAlert,
    Play,
    Folder,
    FileText,
    Braces,
    Code,
    Workflow,
  } from '@lucide/svelte'
  import { tone } from '../../brand/colors'
  let {
    name,
    size = 16,
    tile = false,
    file = false,
  }: { name: string; size?: number; tile?: boolean; file?: boolean } = $props()
  const icons: Record<string, typeof Folder> = {
    Pages: PanelsTopLeft,
    Components: Blocks,
    'API routes': Waypoints,
    Layouts: LayoutTemplate,
    'Shared libraries': Library,
    Stylesheets: Palette,
    Scripts: FileCode,
    State: Database,
    Configuration: Settings2,
    Documentation: BookOpen,
    Tests: FlaskConical,
    Middleware: Shield,
    external: Box,
    unresolved: CircleAlert,
    'Entry points': Play,
    Logic: Workflow,
    HTML: Code,
    Markdown: FileText,
    JSON: Braces,
    CSS: Palette,
  }
  const Icon = $derived(Object.hasOwn(icons, name) ? icons[name] : file ? FileCode : Folder)
</script>

<span class={['glyph', { tile }]} style:--tone={tone(name)}><Icon {size} /></span>

<style>
  .glyph {
    display: inline-grid;
    place-items: center;
    flex: none;
    color: var(--tone);
  }
  .tile {
    background: color-mix(in srgb, var(--tone) 12%, transparent);
    border-radius: 8px;
    width: 32px;
    height: 32px;
  }
  :global(.light) .glyph {
    color: color-mix(in srgb, var(--tone) 52%, black);
  }
</style>
