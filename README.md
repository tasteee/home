# home

One site for all my small web tools. Built with SolidJS, Vite, and [Zest](https://www.npmjs.com/package/@tasteee/zest).

## Run

```sh
bun install
bun run dev
```

## Deploy

Every push to `main` or `master` builds and deploys to GitHub Pages.

One-time setup: **Settings → Pages → Source → GitHub Actions**.

## Apps

- **Trimmer** (`#/trim`): pick a video, drag or tap the reel under the centered playhead to set a start and end, zoom in to land on the exact frame, save the frame on screen as a PNG with the camera button, and export the clip as an MP4 or GIF. Everything runs in the browser with [Mediabunny](https://mediabunny.dev) (WebCodecs) and [gifenc](https://github.com/mattdesl/gifenc). Nothing is uploaded.

## Add an app

1. Build it under `src/apps/<app-name>/`.
2. Add an entry to `appRegistry` in `src/apps/registry.ts`.
