# Security Policy

## Design

AP Recon Toolkit is a static page (`index.html`, `style.css`, `app.js`) with:

- **No server, no accounts, no uploads.** CSV data is parsed and reconciled entirely in the browser tab.
- **No network calls** — no `fetch`, `XMLHttpRequest`, `WebSocket` or beacons. The test suite asserts this.
- **No third-party scripts, fonts or analytics.**
- **No storage of your data.** Closing the tab discards everything you pasted or loaded.

The only file the tool produces is the exceptions CSV you explicitly download.

## Supported versions

Only the latest release on the `main` branch / GitHub Pages is supported.

## Reporting a vulnerability

If you find a security issue (for example, a way for a crafted CSV to execute script in the page, or any data leaving the device):

1. Please do **not** open a public issue with exploit details.
2. Contact the maintainer via GitHub ([@abdulhasifcbs2-hub](https://github.com/abdulhasifcbs2-hub)) with a description and a dummy-data reproduction.
3. You should get an acknowledgement within a few days. Fixes will be released as a patch version and noted in `CHANGELOG.md`.

## Safe use

- Follow your company policy before using any tool with real finance data.
- Never paste bank account / IBAN details — the tool does not need them.
- Treat exported exceptions CSVs with the same care as the source data.
