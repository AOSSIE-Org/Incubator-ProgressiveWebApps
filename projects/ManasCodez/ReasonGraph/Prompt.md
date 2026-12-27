# Project — ReasonGraph

Build an open-source, client-side visual argument analysis
application for students, researchers and educators.

## Problem

Users struggle to understand complex relationships between
claims, evidence, assumptions and counterarguments in long
documents.

The application must help users inspect, manipulate and
evaluate these relationships visually.

## Technical requirements

- React, TypeScript and Vite.
- Tailwind CSS and accessible UI components.
- React Flow for interactive argument maps.
- ELK.js for automatic layout.
- IndexedDB for local persistence.
- WebLLM, Ollama and optional cloud inference.
- No application backend.
- Static deployment through GitHub Pages.

## Core workflow

1. Paste text or import a document.
2. Extract claims and relationships.
3. Validate structured AI output.
4. Generate an interactive graph.
5. Link extracted claims to original source passages.
6. Allow manual editing and exploration.
7. Save and export the resulting project.

## Design requirements

Create a minimal, professional workspace with a collapsible
project sidebar, central graph canvas and contextual
inspector.

Support light mode, dark mode, keyboard navigation and
responsive layouts.

## Engineering constraints

Keep model providers interchangeable.
Never embed API secrets.
Separate AI-generated suggestions from extracted evidence.
Handle invalid model output and unsupported hardware.
Preserve user edits when regenerating individual nodes.

## Development process

First inspect the repository and propose an implementation
plan, architecture, data schema and testing strategy.

Implement the application in independently testable stages.

Verify each milestone before proceeding.


















