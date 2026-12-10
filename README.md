# Alesa

An offline civil engineering field calculator for Android. Twelve calculators in five
modules, built with Next.js and packaged as a standalone APK with Capacitor. Nothing is
fetched at runtime: every formula, font and section table ships inside the app.

| Module | Calculators |
| --- | --- |
| Concrete & Masonry | Mix volume estimator, rebar lap lengths, block & mortar estimator |
| Structural | Beam analysis (shear, moment, deflection, diagrams), steel sections table, rebar weight |
| Earthwork & Geotechnical | Cut & fill (end-area and grid), Terzaghi bearing capacity, gradient converter |
| Hydraulics | Manning open channel flow, Rational Method runoff |
| Surveying | Elevation leveling by height of instrument, with loop closure check |

## Commands

```bash
npm install          # once
npm run dev          # http://localhost:3000
npm test             # 180 unit tests on the formulas and the steel table
npm run typecheck
npm run lint
npm run build        # static export to out/, plus the offline service worker
npm run android:apk  # build, sync into android/, assemble dist/Alesa-debug.apk
```

Building the APK needs **JDK 21** and the **Android SDK** (platform 36). Set `JAVA_HOME`
to the JDK, or keep one under `~/.jdks/`; the build script finds it there. Gradle 8.14
does not run on JDK 25, which is what recent Android Studio bundles.

Install the APK on a phone with `adb install dist/Alesa-debug.apk`, or copy the file
over and open it. It is a debug build signed with the debug key: fine for sideloading,
not for a store listing.

## Setting up from scratch

The commands that produced this project:

```bash
# 1. Next.js with TypeScript, Tailwind CSS v4, ESLint, App Router, src/ folder
npx create-next-app@latest field-calc --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --yes
cd field-calc

# 2. Runtime: Capacitor, IndexedDB, icons, self-hosted fonts
npm install @capacitor/core@8 @capacitor/app@8 dexie dexie-react-hooks lucide-react \
  @fontsource-variable/atkinson-hyperlegible-next @fontsource-variable/atkinson-hyperlegible-mono

# 3. Tooling: Capacitor CLI and Android platform, tests, icon rendering
npm install -D @capacitor/cli@8 @capacitor/android@8 vitest sharp @types/node@22

# 4. next.config.ts: set output: "export", trailingSlash: true, images.unoptimized: true
#    (and remove cacheComponents / partialPrefetching, which static export does not support)

# 5. Android project
npm run build
npx cap add android
npm run icons
```

Capacitor 8 is used because Capacitor 9 requires Node 24.

## Structure

```
src/
  app/                      routes: one folder per module, one page per calculator
    layout.tsx              root shell, theme boot script, bottom tabs
    page.tsx                home screen listing every calculator
    concrete/{mix,lap,block}/
    structural/{beam,sections,rebar}/
    earthwork/{cut-fill,bearing,gradient}/
    hydraulics/{manning,rational}/
    survey/leveling/
    history/
  lib/
    calc/                   pure TypeScript formulas, no React, fully unit tested
    data/steel-sections.ts  68 European sections (IPE, HE A, HE B, UPN)
    modules.ts              route registry driving the home screen and the tabs
    store.ts                calculator inputs persisted to localStorage
    db.ts                   saved calculations in IndexedDB (Dexie)
    theme.ts                light and dark theme
  components/
    shell/                  header, bottom tabs, theme toggle, native bridge
    ui/                     number field, segmented control, result panel, buttons
    calculators/            one client component per calculator
scripts/
  fix-export.mjs            repairs prefetch file names when exporting on Windows
  build-sw.mjs              generates the precaching service worker
  make-icons.mjs            renders app icons and Android launch screens
  build-apk.mjs             runs Gradle and copies the APK to dist/
```

Pages are thin server components. Each calculator is a client component that reads its
inputs from `useToolState`, calls one function from `lib/calc`, and renders the result.
There are no submit buttons: the answer recomputes on every keystroke.

## How offline works

- **In the APK**, Capacitor serves the exported files from inside the app package. No
  network is involved, and the service worker is not registered.
- **In a browser**, `out/sw.js` precaches every file of the export on first visit, so the
  site keeps working with no connection and can be installed as a PWA.

`next-pwa` is not used. It targets the webpack build, and a static export only needs a
precache list, which `scripts/build-sw.mjs` writes from the contents of `out/`.

Next.js 16.5 has a path-separator bug when exporting on Windows that makes in-app
navigation fall back to full page loads. `scripts/fix-export.mjs` corrects the file
names after each build and does nothing on macOS or Linux.

## Design

Built for reading in sunlight with gloves on.

- Pure black on white, or white on black. Body text contrast is 9.8:1 or better in both
  themes; status colours are 6.7:1 or better.
- One accent, safety yellow, used for exactly one thing: the computed answer.
- Controls are at least 56 px tall with 2 px borders. Selected controls invert.
- The result panel sticks to the top of the screen, so it stays visible above the
  keyboard while values are typed. The tab bar hides while the keyboard is open.
- Atkinson Hyperlegible, a typeface designed to keep 0, O, 1, l and I apart, with the
  mono cut for every number.

## Engineering basis

| Calculator | Basis |
| --- | --- |
| Mix volume | Nominal mixes M15 1:2:4, M20 1:1.5:3, M25 1:1:2; dry factor 1.54; cement 1440 kg/m³ |
| Lap lengths | IS 456:2000 cl. 26.2.1 and 26.2.5 |
| Block & mortar | Units per m² from unit size plus joint; mortar dry factor 1.33 |
| Beam analysis | Elastic superposition, simply supported, uniform load plus one point load |
| Steel sections | Euronorm 19-57 (IPE), 53-62 (HE), DIN 1026-1 (UPN) |
| Rebar weight | π/4 × d² × 7850 kg/m³ |
| Cut & fill | Average end area; four-corner grid method |
| Bearing capacity | Terzaghi, general shear; N-gamma from Kumbhojkar's values |
| Manning | V = (1/n) R^(2/3) S^(1/2) |
| Rational Method | Q = C i A / 360 |
| Leveling | Height of instrument, ΣBS − ΣFS check, k√K misclosure |

The steel table is checked by a test that recomputes area, both second moments of area
and both section moduli of every section from its dimensions and compares them with the
tabulated values.

This app is a calculation aid, not a design check. Verify anything safety-critical
against the governing code and a qualified engineer.
