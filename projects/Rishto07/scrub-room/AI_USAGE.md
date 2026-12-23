# AI Usage Disclosure — ScrubRoom

Following [AOSSIE's AI Policy](https://github.com/AOSSIE-Org/Info/blob/main/CONTRIBUTING.md#using-ai):

- **AI-assisted development:** Phase 04 implementation, test authoring, and documentation were developed interactively with Antigravity (AI coding assistant).
- **Human verification & accountability:** All outputs are intended to be reviewed, run, and understood by the human contributor (`Rishto07`) before any upstream PR submission.
- **No fabricated history:** No fake transcripts or synthetic approval records are included. See `prompts/README.md` for the transcript export workflow and honest completeness notes.
- **No VEIL source copied:** All detectors, importers, exporters, and UI components in ScrubRoom are original implementations.
- **Zero runtime AI in Phase 04:** ScrubRoom's Phase 04 workspace operates 100% deterministically with no active AI API calls or fake AI controls. Optional local/browser/BYO AI contextual review is specified for Phase 05 via `src/core/aiProvider.ts`.
