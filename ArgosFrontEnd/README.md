# Argos Frontend

Next.js 15 (App Router) + TypeScript + Tailwind CSS v4 frontend for Argos.

For architecture, auth flow, permission system, and coding patterns, see [`CLAUDE.md`](../CLAUDE.md) at the repo root.

## Development

Use Bun 1.5.0 to install dependencies and run tests. Next.js uses Node.js. Run the type check after Next.js has generated `.next/types`.

```bash
bun install --frozen-lockfile
npm run dev     # dev server
npm run build   # production build
npm run lint    # lint
bun run typecheck
bun run test
```
