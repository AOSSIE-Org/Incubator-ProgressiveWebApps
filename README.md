<!-- Don't delete it -->
<div name="readme-top"></div>

<!-- Organization Logo -->
<div align="center" style="display: flex; align-items: center; justify-content: center; gap: 16px;">
  <img alt="AOSSIE" src="public/aossie-logo.svg" width="175">
</div>

&nbsp;

<!-- Organization Name -->
<div align="center">

[![Static Badge](https://img.shields.io/badge/aossie.org-228B22?style=for-the-badge&labelColor=FFC517)](https://aossie.org/)

</div>

<!-- Organization Social Handles -->
<p align="center">
<!-- Telegram -->
<a href="https://t.me/+bMWGzaMTMa8xN2Ex">
<img src="https://img.shields.io/badge/Telegram-black?style=flat&logo=telegram&logoColor=white&logoSize=auto&color=24A1DE" alt="Telegram Badge"/></a>
&nbsp;&nbsp;
<!-- X (formerly Twitter) -->
<a href="https://x.com/aossie_org">
<img src="https://img.shields.io/twitter/follow/aossie_org" alt="X (formerly Twitter) Badge"/></a>
&nbsp;&nbsp;
<!-- Discord -->
<a href="https://discord.gg/hjUhu33uAn">
<img src="https://img.shields.io/discord/1022871757289422898?style=flat&logo=discord&logoColor=white&logoSize=auto&label=Discord&labelColor=5865F2&color=57F287" alt="Discord Badge"/></a>
&nbsp;&nbsp;
<!-- LinkedIn -->
<a href="https://www.linkedin.com/company/aossie/">
  <img src="https://img.shields.io/badge/LinkedIn-black?style=flat&logo=LinkedIn&logoColor=white&logoSize=auto&color=0A66C2" alt="LinkedIn Badge"></a>
&nbsp;&nbsp;
<!-- Youtube -->
<a href="https://www.youtube.com/@AOSSIE-Org">
  <img src="https://img.shields.io/youtube/channel/subscribers/UCKVVLbawY7Gej_3o2WKsoiA?style=flat&logo=youtube&logoColor=white%20&logoSize=auto&labelColor=FF0000&color=FF0000" alt="Youtube Badge"></a>
</p>

---

<div align="center">
<h1>Incubator: Progressive Web Apps</h1>
</div>

This is one of AOSSIE's incubator repos. Here, contributors submit **whole projects** built with
AI, each in a folder of their own, instead of small pull requests to an existing codebase. Two
kinds of projects are welcome: novel prototypes; and new better versions of AOSSIE's ongoing or past projects, to make them ready for users.

- **Why we do this:** the essay [AI-Enhanced Software Development](https://github.com/AOSSIE-Org/Info/blob/main/Essays/AI-Enhanced-Software-Development.md).
- **AOSSIE's rules, roles and guides:** the [Info repo](https://github.com/AOSSIE-Org/Info), in particular
  [CONTRIBUTING.md](https://github.com/AOSSIE-Org/Info/blob/main/CONTRIBUTING.md#incubation).

---

## What belongs here

Web apps that can be installed and that keep working offline, for example:

- a new app that solves a real problem for its users, working end to end;
- a ready-for-users version of one of AOSSIE's existing web projects: a rewrite, a redesign, or
  a fork that finishes what the original left unfinished;
- a tool that today needs a server and could work entirely in the browser.

An app belongs here when it runs in the browser as a static site. Apps wrapped in a native shell
go to [Incubator-MobileApps](https://github.com/AOSSIE-Org/Incubator-MobileApps) or
[Incubator-DesktopApps](https://github.com/AOSSIE-Org/Incubator-DesktopApps).

---

## Preferred tech stack

- **TypeScript with Svelte** (SvelteKit with its static adapter).
- **A static frontend** that can be deployed to GitHub Pages: no server-side rendering, no API
  routes, and no backend unless the app cannot work without one.
- **Local-first:** data stays in the browser (IndexedDB, localStorage, OPFS), with export and
  import so that users own their data.
- **A real PWA:** web app manifest, service worker, offline support, installable, responsive
  from phone to desktop, accessible.
- **Bring your own key** for any paid API, with a choice between providers, and a local option
  (e.g. Ollama or an in-browser model) where that is feasible.
- A live deployment linked from the project's README, and tests that run with one command.

These are preferences, not requirements. If you choose something else, say why in your
project's README.

---

## How to submit a project

1. Fork this repo and create your project's folder:

   ```
   projects/
   └── <github-username>/            your GitHub username, exactly as on GitHub
       └── <project-name>/           lower case, words separated by dashes: my-first-app
           ├── README.md             follows AOSSIE's README template; has screenshots and a video link
           ├── CAA.md                copy of this repo's CAA.md, with your username and the date at the end
           ├── AGENTS.md             context and rules for AI agents working on this project
           ├── prompts/              every prompt and every response, one file each
           │   ├── 0001-prompt.md
           │   ├── 0002-response.md
           │   └── ...
           └── ...                   the project itself
   ```

2. Build the project inside that folder with your AI tools. Save every prompt and every
   response in `prompts/`, each in a Markdown file of its own, numbered in the order in which
   they happened. Remove secrets and private data from them first.
3. Write the project's `README.md` following [AOSSIE's README template](https://github.com/AOSSIE-Org/Template-Repo/blob/main/README.md).
   It must show screenshots of the app's main screens, on desktop and on a phone, and link to a video showing the app being used in a browser, including installation and offline use (see the
   [video guide](https://github.com/AOSSIE-Org/Info/blob/main/Guides/Videos.md)). Keep the screenshots in the project's folder.
4. Write the project's `AGENTS.md`: what the project is, its stack, the commands to install,
   run and test it, its structure and the rules an agent must not break.
5. Copy [`CAA.md`](CAA.md) into the project's folder and fill in your GitHub username and the
   date at the end. By doing so you assign the copyright of your contribution to AOSSIE, which
   licenses it under the GPL v3 and grants you back a broad licence to it.
6. Open **one pull request per project**, which changes nothing outside
   `projects/<your-github-username>/<project-name>/`. Put the screenshots and the video link in
   the pull request's description too, and say which AI tools you used.
7. Announce the pull request on [Discord](https://discord.gg/hjUhu33uAn).

A pull request whose README lacks screenshots or a video link is work in progress: open it as a
draft and start its title with `WIP:`. Maintainers will mark it as WIP otherwise, and it will not
be evaluated until both are there.

To improve your project later, add commits to your pull request, always changing only your project's
folder, and continue the numbering in `prompts/`.

### Rules

- **Do not touch other contributors' folders**, and do not change files outside `projects/`.
  To build on somebody else's project, copy it into a folder of your own and credit the
  original in your README.
- **Third-party material:** if your project contains material whose copyright you do not own
  (code, images, fonts, music, data, model weights), list each item in a CREDITS.md file,
  with its author, source and licence. It must be under a licence compatible with the GPL v3.
  Do not commit dependencies that a package manager can install.
- **No secrets** (API keys, tokens, private keys), no build output, and no large binaries in
  the repo.

---

## Finished and polished, not merely generated

Submit projects that are as complete, finished and well-polished as you can make them: every
feature works, the design is consistent, edge cases and errors are handled, the tests pass, the
documentation is accurate, and you have used the result yourself as its users would. Generating
a project has become easy, so a project that was merely generated has no value to anybody.
Projects that are the straightforward output of a prompt, with little direction, testing or
polish, are considered spam and will be rejected, and repeated cases lead to a ban.

Mentors are here to help you get there. Ask them on [Discord](https://discord.gg/hjUhu33uAn)
about planning, prompting, choosing among the options your AI suggests, skills that steer the AI
in the right direction, and polishing. Do not expect line-by-line code review. The most
promising projects may graduate into repos of their own.

---

## License

Copyright © 2026 AOSSIE. This repository is licensed under the GNU General Public License v3.0.
See [LICENSE](LICENSE) and [COPYRIGHT.md](COPYRIGHT.md). Contributions are made under the
[Contributor Assignment Agreement](CAA.md).
