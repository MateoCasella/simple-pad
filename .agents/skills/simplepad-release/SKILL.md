---
name: simplepad-release
description: Publish a new Simple Pad SemVer release (vX.Y.Z) with synchronized version bumps, PR verification via ci.yml, tag-triggered Windows builds (release.yml), and SHA-256 asset verification on GitHub Releases. Use whenever preparing, bumping, tagging, or verifying a release.
---
# Simple Pad — Release Runbook (`vX.Y.Z`)

Follow this exact sequence to publish a clean, verified Windows release (`Simple-Pad-X.Y.Z-Setup-x64.exe` and `Simple.Pad.X.Y.Z.exe`).

## 1. Pre-flight & Branch

1. Confirm `main` is clean and up to date (`git checkout main && git pull --ff-only origin main`).
2. Confirm SemVer target `X.Y.Z` (e.g., patch for fixes, minor for features/UX).
3. Create release branch:
   ```bash
   git checkout -b chore/release-vX.Y.Z
   ```

## 2. Synchronize the 5 Exact Version Files

Update **all 5 files** so `npm run check`, `tests/interface.cjs`, and `.github/workflows/release.yml` match:

1. `package.json`: `"version": "X.Y.Z"`
2. `package-lock.json`: root `"version": "X.Y.Z"` **and** `packages[""].version: "X.Y.Z"`
3. `index.html`:
   - `<span id="appLoadingVersion">vX.Y.Z</span>` (with `v` prefix)
   - `<strong id="appVersion" ...>X.Y.Z</strong>` (without `v` prefix)
4. `src/js/ui-search.js`: fallback string `'X.Y.Z'` inside `bootSimplePad()`
5. `README.md`: ``(`vX.Y.Z`)`` header reference and `Simple-Pad-X.Y.Z-Setup-x64.exe` occurrences

Confirm zero lingering references to the previous version across `src/`, `index.html`, `package.json`, `electron/`, `scripts/`, and `README.md`.

## 3. Local Verification

```bash
npm run check
npm run test:headless -- interface
```

`npm run check` verifies syntax, version sync across all 5 files, offline CSP, ASAR hygiene, and CSS guardrails (`BUG-15`, `BUG-52`).

## 4. PR, CI Check & Merge

1. Commit and push `chore/release-vX.Y.Z`:
   ```bash
   git add README.md index.html package.json package-lock.json src/js/ui-search.js
   git commit -m "chore: release vX.Y.Z"
   git push -u origin chore/release-vX.Y.Z
   ```
2. Open PR to `main` using `--body-file - << 'EOF'` (single-quoted `'EOF'`).
3. Wait for the automatic `.github/workflows/ci.yml` check (`verify`) to pass (it also runs the Windows installer & ASAR check because `package.json` and `package-lock.json` changed).
4. Merge and clean branch:
   ```bash
   gh pr merge <pr-number> -R MateoCasella/simple-pad --merge --delete-branch
   git checkout main && git pull --ff-only origin main
   ```

## 5. Tag & Automated GitHub Release

1. Create and push the tag on `main`:
   ```bash
   git tag vX.Y.Z
   git push origin vX.Y.Z
   ```
2. Locate and watch the triggered `release.yml` run until both `build-windows` and `publish-release` succeed:
   ```bash
   gh run list -R MateoCasella/simple-pad --workflow release.yml --limit 5 --json databaseId,headBranch,event,status,conclusion
   gh run watch <run-id> -R MateoCasella/simple-pad --exit-status --compact
   ```

## 6. Asset Verification & Bookmarking

1. Verify both executables are uploaded with SHA-256 digests:
   ```bash
   gh release view vX.Y.Z -R MateoCasella/simple-pad --json tagName,name,url,assets,body
   ```
   Confirm:
   - `Simple-Pad-X.Y.Z-Setup-x64.exe` (`state: "uploaded"`, non-zero `size`, `digest`)
   - `Simple.Pad.X.Y.Z.exe` (`state: "uploaded"`, non-zero `size`, `digest`)
2. Save an actionable URL artifact `Simple Pad vX.Y.Z.url.json` pointing to `https://github.com/MateoCasella/simple-pad/releases/tag/vX.Y.Z`.
3. Report both download links clearly in Spanish, noting `Simple-Pad-X.Y.Z-Setup-x64.exe` as the recommended installer and `Simple.Pad.X.Y.Z.exe` as the portable binary.
