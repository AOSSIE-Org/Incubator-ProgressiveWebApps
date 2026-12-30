# GitHub Pages

Build a dedicated Pages artifact in the contributor’s own repository. No incubator-level workflow is needed. The [live RepoAtlas app](https://manascodez.github.io/Aossie-Incubator-ProgressiveWebApps/) uses the repository subpath below.

```sh
npm ci
export BASE_PATH=/Aossie-Incubator-ProgressiveWebApps
export SITE_URL=https://manascodez.github.io/Aossie-Incubator-ProgressiveWebApps/
npm run build
npm run e2e
npm run preview
```

Use an empty BASE_PATH at a domain root. SITE_URL must end in a slash. It adds the canonical and social URLs and sitemap. Upload only the contents of `build/` as the Pages artifact after authorization. An artifact deployment preserves the `_app` directory. For a branch deployment disable Jekyll with a .nojekyll file in the deployment output. Never copy .env or the working tree.

The static adapter emits the shell. The postbuild script inventories assets and writes the scoped worker. To test the exact result the preview uses a plain Vite static server. Serve through HTTPS or localhost. Check the manifest, icons, policy links, offline reload, a local import and a freshly downloaded export. A waiting worker activates after old tabs close. Model assets use WebLLM’s own cache. No application backend or server routes are required.
