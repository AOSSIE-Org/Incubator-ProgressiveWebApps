Use the installed aossie-project-standards and
aossie-project-check skills to resolve WEB-02 and WEB-03
for my existing RepoAtlas project.

RepoAtlas is an incubating progressive web application
submitted under AOSSIE GSoC 2027 I1.

Existing PR:
https://github.com/AOSSIE-Org/Incubator-ProgressiveWebApps/pull/4

Live deployment:
https://manascodez.github.io/Aossie-Incubator-ProgressiveWebApps/

Official requirements:
https://github.com/AOSSIE-Org/Info/blob/main/ProjectRequirements.md

First inspect the existing implementation, production build
and live deployment. Identify the root cause of missing
metadata before making changes.

1. SEO METADATA — WEB-02

Implement complete SEO metadata for all public pages,
including the homepage, About, Privacy and Terms pages.

Include:

- Unique, descriptive page titles.
- Meaningful page-specific meta descriptions.
- Absolute canonical URLs.
- Correct HTML language attributes.
- Appropriate heading hierarchy.
- Accessible image alternative text.
- Theme colour metadata.
- Correct favicon and application icons.
- Appropriate JSON-LD structured data using
  SoftwareApplication or WebApplication where applicable.

Use accurate project information. Do not fabricate ratings,
reviews, statistics or product claims.

2. SOCIAL LINK PREVIEWS — WEB-03

Implement complete Open Graph and Twitter Card metadata.

Include:

- og:title
- og:description
- og:type
- og:url
- og:site_name
- og:image
- og:image:width
- og:image:height
- og:image:alt
- twitter:card = summary_large_image
- twitter:title
- twitter:description
- twitter:image
- twitter:image:alt

Ensure all metadata exists in the generated static HTML
without requiring JavaScript execution.

3. SOCIAL PREVIEW IMAGE

Improve the existing 1200 × 630 social preview image.

Create a professional branded preview using the existing
RepoAtlas visual identity.

Include:

- Original RepoAtlas logo.
- Existing dark background and turquoise accent.
- RepoAtlas product name.
- "Understand any codebase.
   Find your first contribution."
- A genuine repository dependency graph or an accurate
  representation derived from the existing application.

Make it readable when displayed as a small Discord,
LinkedIn, GitHub or X link preview.

Avoid generic stock imagery, excessive text, decorative
gradients and unnecessary visual effects.

Keep the source assets in the existing brand directory
and use a reproducible generation script.

4. DEPLOYMENT CONFIGURATION

Investigate why the current live deployment is missing
canonical URLs and social preview metadata even though
the existing build scripts support them.

Preserve support for configurable BASE_PATH and SITE_URL.

Verify using the actual deployment configuration:

BASE_PATH=/Aossie-Incubator-ProgressiveWebApps
SITE_URL=https://manascodez.github.io/Aossie-Incubator-ProgressiveWebApps/

Ensure:

- Absolute image URLs resolve correctly.
- No duplicated repository subpaths.
- No localhost or placeholder URLs in production.
- Correct canonical URLs for individual pages.
- Static assets and service worker still function.
- Local development continues working.
- Offline functionality remains intact.

The previous GitHub Pages workflow was moved to the
backup/main-with-pages branch to maintain AOSSIE PR
compliance.

Inspect the existing deployment setup and determine a
safe method to redeploy without introducing changes
outside the project directory in the submission PR.

Do not restore .github/workflows/deploy.yml to main.

5. TESTING

Add meaningful automated regression tests for:

- Production HTML metadata.
- Canonical URL generation.
- Open Graph metadata.
- Twitter Card metadata.
- Social image dimensions and accessibility.
- GitHub Pages subpath deployment.
- Missing or invalid configuration.
- Duplicate metadata tags.
- All public information pages.

Run the complete existing test suite.

Run the production build and inspect the actual generated
HTML of every public page.

Inspect desktop and mobile rendering.

Check for build warnings, browser console errors,
broken links and offline regressions.

Verify the generated preview image visually.

6. DOCUMENTATION

Update ProjectStatus.md with accurate evidence for
WEB-02 and WEB-03.

Update docs/deployment.md with the correct build and
deployment instructions.

Only update README.md if necessary.

Keep live deployment and external social preview checks
pending until they have actually been verified.

7. STRICT CONSTRAINTS

- Preserve the existing application and visual identity.
- Do not rebuild the application.
- Do not introduce a backend.
- Do not modify unrelated functionality.
- Do not modify CAA.md.
- Do not rewrite existing prompt history.
- Do not implement unrelated Release or Launch requirements.
- Only change files inside projects/ManasCodez/repo-atlas/.
- Do not commit, push, deploy or modify PR #4 yet.
- Do not mark any requirement as completed without evidence.

8. FINAL REPORT

Provide:

- Root cause of the existing deployment problem.
- Files changed.
- Before-and-after metadata comparison.
- Generated social preview image.
- Automated test results.
- Remaining manual verification steps.
- Updated WEB-02 and WEB-03 compliance status.
- Safe deployment procedure that preserves PR compliance.

Complete all locally verifiable work before stopping.
