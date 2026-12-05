# Building from source

The Windows app is built in two layers:

1. **`app/`**: the Formulator itself, a React + TypeScript web app (Vite, Tailwind CSS, shadcn/ui on Radix). It builds to **one self-contained `index.html`** with every script, style, font and the materials database inlined.
2. **`desktop/`**: a thin [Neutralinojs](https://neutralino.js.org) wrapper that shows that page in a native window using Windows' built-in WebView2. It adds native Save/Open dialogs through `desktop/resources/js/bridge.js`. Everything is embedded in one `.exe`.

## Requirements

- [Node.js](https://nodejs.org) 20 or newer (22 LTS recommended)
- An internet connection the first time (npm packages, and the Neutralinojs binaries downloaded by `neu update`)
- `zip` on macOS/Linux to make the release zip (PowerShell is used on Windows)

The build runs on Windows, macOS or Linux. Only the Windows `.exe` is published.

## One command

From the repository root:

```
node tools/build-windows.mjs
```

This:

1. installs the app's packages (`npm ci`), type-checks and builds `app/dist/index.html`;
2. copies it to `desktop/resources/index.html`;
3. downloads the Neutralinojs 6.10.0 binaries on the first run and builds the embedded `.exe`;
4. adds the icon and version details (`tools/set-exe-info.mjs`) and zips the result.

The output goes to **`release/`**: `3D Printing Formulator 2.0.exe` and `3D Printing Formulator 2.0 Windows.zip`.

## Working on the app

```
cd app
npm ci
npm run dev        # live-reloading preview in the browser
npm run typecheck
npm run build      # → app/dist/index.html
```

In a normal browser the app saves files as downloads. Inside the Windows wrapper it uses native dialogs.

## Versions

- Every npm package is pinned to an exact version (see `package.json` and `package-lock.json`).
- Neutralinojs binary and client are both 6.10.0 (`desktop/neutralino.config.json`).
- The app version is in `app/package.json` and `app/src/lib/version.ts`; the build script uses `app/package.json` for the `.exe` details.

## Windows wrapper settings (`desktop/neutralino.config.json`)

| Setting | Why |
|---|---|
| `"port": 51791` | A fixed port keeps the page's origin the same every launch, so the materials database, saved-recipe list and settings (browser storage) persist. |
| `"dataLocation": "system"` | Neutralinojs' own files (window size and position) go to `%APPDATA%\com.thanosgoulas.formulator` instead of a `.tmp` folder next to the `.exe`. |
| `"tokenSecurity": "one-time"` | Only the page loaded at start-up can use the native functions. This is why `bridge.js` blocks reload keys and the browser right-click menu. |
| `"exitProcessOnClose": false` | The window's close button asks the page first, so it can offer to save unsaved work. |
| `"injectGlobals": false`, `"injectClientLibrary": true` | Injecting both consumes the one-time token twice (error `NE_CL_IVCTOKN`). |
| `nativeAllowList` | Only the app, OS, filesystem, window and events APIs that the bridge uses. |

WebView2 keeps the page's storage in `%APPDATA%\<exe file name>\`. That is why renaming the `.exe` starts with fresh settings.

## Code signing

The release `.exe` is not code-signed, so Windows SmartScreen warns on first run. To sign it, run `signtool sign` with your certificate on `release/3D Printing Formulator 2.0.exe` **after** `set-exe-info.mjs`. Editing resources after signing breaks the signature.
