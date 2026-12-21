# Paseo macOS 12 fork

This branch (`macos12`) keeps the Paseo Desktop **0.7.2** Electron app runnable on macOS 12 Monterey while adding the newer relay security handshake needed to connect to current remote Paseo daemons.

## Changes

- **Protected relay E2EE support**: backported the Noise_NK / protected record endpoint-security channel from Paseo `v0.20.3` (`packages/relay/src/secure-channel.ts`, `protected-records.ts`, `noise/*`, and the client relay transport in `packages/client/src/daemon-client-relay-e2ee-transport.ts`). The client still speaks the legacy handshake to old daemons, but now connects to relays whose daemon requires protected endpoint security (for example daemon 0.20.3+).
- **Big Sur dock and Finder icons**: `packages/desktop/assets/icon.png` is a 1024×1024 canvas with 850 px artwork (renders at the same 66 px visible size as native app icons in the Dock via `app.dock.setIcon`), and `packages/desktop/assets/icon.icns` is the standard 824 px Big Sur grid on a 1024 canvas.
- **Local build configuration**: macOS signing/notarization is disabled for local builds, and the GitHub publish target points at this fork (`ibarakil0l/paseo`) so the updater will not try to install upstream builds that require macOS 13+.
- **Inline generated images (daemon patch)**: Paseo Desktop 0.7.2 already renders `file://` Markdown images inline with a click-to-zoom lightbox. OpenCode v2 reports finished `generate_image` jobs as `synthetic` session messages, which Paseo CLI 0.21.6's OpenCode v2 timeline mapper ignored. `scripts/patch-paseo-cli-generated-images.mjs` patches the installed `@getpaseo/server` so completed generated-image notices are emitted as inline Markdown image messages (`generated-image:<messageId>:<index>`), just like `read` tool images. Run it after installing/reinstalling `@getpaseo/cli@0.21.6`, then restart the Paseo daemon.

## Build (macOS 12, Intel)

```sh
export PATH="$HOME/.nvm/versions/node/v22.17.0/bin:$PATH"
npm install
npm run build:desktop -- --publish never --mac --x64 --dir
```

The app is written to `packages/desktop/release/mac/Paseo.app`.

Install it over `/Applications/Paseo.app` and launch it. The local Paseo daemon (`@getpaseo/cli@0.21.6`) and OpenCode providers are unchanged.

To reapply the local generated-image daemon patch after reinstalling the CLI:

```sh
node scripts/patch-paseo-cli-generated-images.mjs
launchctl kickstart -k "gui/$(id -u)/dev.paseo.daemon"
```

## Upstream

Forked from [getpaseo/paseo](https://github.com/getpaseo/paseo) at tag `v0.7.2` (Apache-2.0). Upstream's newer Desktop releases require macOS 13+; this fork intentionally stays on the 0.7.2 base for macOS 12 compatibility.
