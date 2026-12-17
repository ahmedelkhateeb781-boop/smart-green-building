# Smart Green Building - graduation project website

Static frontend for a 17-floor hotel with a green hydrogen system, built as the
graduation project for Electrical Power Engineering at Misr University for
Science and Technology (MUST).

- Live site: https://red-sun-9f96.ahmedelkhateeb781.workers.dev/
- These files are the **deployed site recovered from Cloudflare** (Worker
  `red-sun-9f96`, which runs as static assets only). They are what visitors are
  served, not the original design or build workspace: two referenced media files
  were already missing (404) and the separate backend Worker `sgb-api` is not
  included.
- `public/` holds the pages and assets. `wrangler.jsonc` deploys them as a
  static-assets Worker named `red-sun-9f96-recovered`, so a deploy creates a
  separate copy instead of replacing the live site.
- To run or deploy a copy: `npx wrangler@latest dev` / `npx wrangler@latest deploy`.
- `RECOVERY-NOTES.md` lists every recovered file and the limits of the recovery.
