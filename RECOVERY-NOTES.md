# red-sun-9f96 recovered deployment snapshot

Graduation-project website static frontend for the Smart Green Building / MUST graduation project.

Live Worker: https://red-sun-9f96.ahmedelkhateeb781.workers.dev/

## What is included

The live deployment is static-assets-only. The archive has 30 currently reachable same-origin files: the main HTML page, two route pages, CSS, JavaScript, images, and video media. Two media references returned 404 during recovery and are not included. The site also loads some font resources from Google Fonts and a separate backend API is not part of this archive.

Files in this archive (30):

- `public/favicon.ico` (721 bytes)
- `public/index.html` (34,501 bytes)
- `public/journey/index.html` (5,004 bytes)
- `public/journey/journey.css` (7,333 bytes)
- `public/journey/journey.js` (53,596 bytes)
- `public/journey/media/facade-fallback.mp4` (1,220,829 bytes)
- `public/journey/media/facade-poster.webp` (83,454 bytes)
- `public/journey/media/facade.mp4` (2,264,194 bytes)
- `public/journey/media/hero-poster.webp` (83,454 bytes)
- `public/journey/media/lobby.webp` (98,138 bytes)
- `public/journey/media/roof.webp` (205,552 bytes)
- `public/journey/media/room-720.mp4` (407,161 bytes)
- `public/journey/media/room-poster.webp` (35,606 bytes)
- `public/journey/media/room.mp4` (1,733,594 bytes)
- `public/journey/media/tower-720.mp4` (974,821 bytes)
- `public/journey/media/tower.mp4` (4,832,176 bytes)
- `public/media/apple-touch-icon.png` (3,443 bytes)
- `public/media/favicon-32.png` (699 bytes)
- `public/media/og-image.jpg` (140,556 bytes)
- `public/scripts/app.js` (115,765 bytes)
- `public/scripts/charts.js` (23,074 bytes)
- `public/scripts/data-store.js` (56,185 bytes)
- `public/scripts/edit-engine.js` (18,617 bytes)
- `public/scripts/plans-manager.js` (29,768 bytes)
- `public/styles/components.css` (19,203 bytes)
- `public/styles/light.css` (2,921 bytes)
- `public/styles/main.css` (33,215 bytes)
- `public/twin/twin-data.js` (13,540 bytes)
- `public/twin/vendor/three.module.js` (603,113 bytes)
- `public/why-hydrogen/index.html` (20,363 bytes)

## Deploying a copy

1. Install Node.js and npm if needed.
2. From this folder, run `npx wrangler@latest login` and complete Cloudflare sign-in.
3. Preview with `npx wrangler@latest dev`.
4. Deploy with `npx wrangler@latest deploy`.

The included `wrangler.jsonc` deliberately names the new Worker `red-sun-9f96-recovered` so the first deploy creates a separate copy instead of replacing the live Worker. To replace the current Worker, change the `name` field to `red-sun-9f96` only after reviewing the recovered files and testing the copy. Deploying updates the named Worker in the Cloudflare account.

## Recovery limits

This is a snapshot of deployed public assets, not the original Git repository or full source/build workspace. It does not include the Worker/backend code or any unreferenced historical assets.

The Wrangler configuration in this archive was created for redeploying the recovered files; it is not a copy of the original deployment configuration.

Deployment instructions follow Cloudflare's current [Static Assets](https://developers.cloudflare.com/workers/static-assets/) and [Get Started](https://developers.cloudflare.com/workers/static-assets/get-started/) documentation.
