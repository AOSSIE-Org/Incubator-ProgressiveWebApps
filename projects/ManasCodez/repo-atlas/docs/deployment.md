# GitHub Pages

Build a dedicated Pages artifact in the contributor’s own repository. No incubator-level workflow is needed. The [live RepoAtlas app](https://manascodez.github.io/Aossie-Incubator-ProgressiveWebApps/) uses the repository subpath below.

```sh
npm ci
export BASE_PATH=/Aossie-Incubator-ProgressiveWebApps
export SITE_URL=https://manascodez.github.io/Aossie-Incubator-ProgressiveWebApps/
npx playwright install chromium
npm test
npm run preview
```

Use an empty BASE_PATH at a domain root. SITE_URL must end in a slash. It adds the canonical and social URLs and sitemap. Upload only the contents of `build/` as the Pages artifact after authorization. An artifact deployment preserves the `_app` directory. For a branch deployment disable Jekyll with a .nojekyll file in the deployment output. Never copy .env or the working tree.

The static adapter emits the shell. The postbuild script inventories assets and writes the scoped worker. To test the exact result the preview uses a plain Vite static server. Serve through HTTPS or localhost. Check the manifest, icons, policy links, offline reload, a local import and a freshly downloaded export. A waiting worker activates after old tabs close. Model assets use WebLLM’s own cache. No application backend or server routes are required.

## Metadata and previews

The archived workflow on `backup/main-with-pages` supplied only `BASE_PATH`. Earlier builds skipped canonical and preview URLs when `SITE_URL` was absent. The build now defaults to the fork's HTTPS address for the exact Pages path above. Set both variables explicitly for publication. For another host set the public HTTPS URL with a trailing slash and the matching path without a trailing slash. At a domain root use an empty base path. Local builds on other paths without a site URL omit absolute metadata and the sitemap.

The test command builds the site and checks static HTML before Chromium starts. Inspect the page source of index.html, about.html, privacy.html and terms.html. Each should have its own canonical and og:url plus the same absolute 1200.png image. The homepage includes WebApplication structured data.

## Publishing separately from the submission

After approval, build the reviewed revision locally with the commands above. In the fork, use a dedicated gh-pages branch containing only the contents of build/ and an empty .nojekyll file. Use an isolated checkout for that branch. Select Settings → Pages → Deploy from a branch → gh-pages → / (root). Record the previous Pages source first for rollback. Keep the branch separate from main and the archived workflow. Future releases require rebuilding and updating that branch.

After publication, check all four public HTML responses in a fresh browser profile. Open the absolute preview URL and confirm a 1200×630 PNG. Check a fresh Discord link embed, LinkedIn Post Inspector and X preview for the correct title, description and graphic. Recheck offline reload after closing old tabs. Record live evidence in ProjectStatus.md before marking WEB-02 or WEB-03 met.
