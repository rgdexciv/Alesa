# Alesa

An offline civil engineering field calculator for Android, set up for Philippine practice
(NSCP 2015, DPWH and the estimating tables in common use). Thirty-three calculators in eight
sections, built with Next.js and packaged as a standalone APK with Capacitor. Nothing is
fetched at runtime: every formula, font and section table ships inside the app.

## Download

- **Android (APK):** [Download `Alesa-release.apk` (v0.1.0, 6.0 MB)](https://github.com/rgdexciv/Alesa/releases/latest/download/Alesa-release.apk) — signed standalone release. Open the file on your device to install (allow unknown sources if prompted). All builds are on the [Releases page](https://github.com/rgdexciv/Alesa/releases).
- **Web / PWA:** [alesa-rho.vercel.app](https://alesa-rho.vercel.app) — works in any browser (iOS, Android, desktop) and caches itself for offline use.

## Preview

| Home & Sections | Concrete Mix Estimator | Beam Shear & Moment Diagrams | NSCP 2015 RC Beam (Dark Mode) |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/01-home.png" alt="Alesa home screen listing civil engineering calculators" width="210" /> | <img src="docs/screenshots/02-concrete-mix.png" alt="Concrete mix estimator showing live cement, sand, and gravel results" width="210" /> | <img src="docs/screenshots/03-beam-diagrams.png" alt="Beam analysis with sticky results and shear and bending moment diagrams" width="210" /> | <img src="docs/screenshots/04-rc-beam-dark.png" alt="RC beam check in high-contrast dark mode" width="210" /> |

## Key Features

- **33 calculators across 8 sections** — Concrete & Masonry, Estimating, Structural, NSCP Design, Earthwork & Geotechnical, Hydraulics, Surveying, and Units.
- **Built for Philippine practice** — references NSCP 2015 (ACI 318-14 / ASCE 7-10), PNS 49 rebar grades, DPWH runoff coefficients, Fajardo estimating tables, and 153 steel sections (AISC, JIS, local angles & C-purlins).
- **100% offline, zero accounts** — every formula, font, and section table ships inside the app. No runtime API calls, no login, no telemetry.
- **Live results, no submit buttons** — answers recompute on every keystroke and stay pinned at the top of the screen above the mobile keyboard.
- **Project-organized history** — save any calculation with its inputs into named projects (stored locally in IndexedDB), filter by project, and move or rename saves anytime.
- **Readable on site** — pure black/white contrast in light and dark themes, Atkinson Hyperlegible fonts, safety-yellow accent reserved strictly for computed answers, and 56 px minimum touch targets.

## Quick Walkthrough

1. **Pick a calculator** from the home screen or jump across the five bottom tabs: **Estimate**, **Structure**, **Site**, **Survey**, and **Units**.
2. **Enter site values** — inputs use large, unit-labeled fields and segmented toggles. The yellow result card updates immediately as you type and stays visible while scrolling (e.g., down to the beam shear/moment diagrams and section picker).
3. **Save to a project** — tap Save on any result to file it under your last-used project, another existing project, or a brand-new one named on the spot.
4. **Review or switch modes** — open **History** from the top bar to revisit past runs, or tap the moon/sun button to toggle high-contrast light and dark themes.

## How It Works

- **Pure TypeScript calculation engine (`src/lib/calc/`)** — every engineering formula and lookup table lives in framework-free functions covered by Vitest unit tests, including handbook checks on steel section properties.
- **Static Next.js shell (`output: "export"`)** — pages compile into a flat `out/` bundle with zero server dependency.
- **Two distribution targets from one build** — **Capacitor** wraps `out/` directly inside the standalone Android APK, while `scripts/build-sw.mjs` generates a precaching service worker (`out/sw.js`) so the Vercel web app works offline as a PWA.
- **On-device persistence** — active calculator inputs stay in `localStorage`, and saved results/projects are stored in IndexedDB via Dexie.

## Calculators

| Section | Calculators |
| --- | --- |
| Concrete & Masonry | Concrete mix by class AA to C, rebar lap splices, CHB wall (blocks, mortar, plaster, rebar) |
| Estimating | Formworks, cement plaster, tile work, painting, roofing sheets, tie wire |
| Structural | Beam analysis with diagrams, steel sections table, rebar weight |
| NSCP Design | Load combinations, RC beam, one-way and two-way slab, RC column with moment, isolated footing, seismic base shear, seismic detailing, wind pressure |
| Earthwork & Geotechnical | Cut & fill (end-area and grid), Terzaghi bearing capacity, gradient converter |
| Hydraulics | Manning open channel flow, Rational Method runoff |
| Surveying | Leveling, traverse closure and lot area by DMD, horizontal curve, vertical curve |
| Units | Unit converter (psi and MPa, feet and metres), board feet, lumber sizes |

The bottom bar has five tabs that group these sections: Estimate, Structure, Site, Survey
and Units.

Any result can be saved with its inputs. Saving asks which project it belongs to: the one
last used, another one, a new one named on the spot, or none. The History screen filters
by project, moves a save between projects, and renames or deletes a project. Saves and
projects stay on the device.

## Commands

```bash
npm install          # once
npm run dev          # http://localhost:3000
npm test             # unit tests on every formula and the steel table
npm run typecheck
npm run lint
npm run build        # static export to out/, plus the offline service worker
npm run android:apk      # build, sync into android/, assemble dist/Alesa-debug.apk
npm run android:release  # the same, signed with your own key: dist/Alesa-release.apk
```

Building the APK needs **JDK 21** and the **Android SDK** (platform 36). Set `JAVA_HOME`
to the JDK, or keep one under `~/.jdks/`; the build script finds it there. Gradle 8.14
does not run on JDK 25, which is what recent Android Studio bundles.

Install the APK on a phone with `adb install dist/Alesa-release.apk`, or copy the file
over and open it.

## Release build

Hand out the release APK, not the debug one. The debug build can be inspected from a
computer over USB and is signed with the Android debug key. The release build is not
debuggable and carries your own signature, so Android refuses to install a copy that
someone else has changed over the top of yours.

The build reads the signing key from `~/.alesa/keystore.properties`, or from the file
named by `ALESA_KEYSTORE_PROPERTIES`:

```properties
storeFile=/home/you/.alesa/alesa-release.jks
storePassword=...
keyAlias=alesa
keyPassword=...
```

Create the keystore once with `keytool -genkeypair -storetype PKCS12 -keystore
alesa-release.jks -alias alesa -keyalg RSA -keysize 4096 -validity 10000`. Keep both
files out of the repository and keep a backup: an update must be signed with the same
key, so a lost key means every user has to uninstall and install again.

Signing does not hide the code. An APK is a zip file, and the calculators inside it are
minified JavaScript that anyone can unpack and read, the same files the website serves.
No source maps, comments, tests or TypeScript ship in either.

## Device test

`gh workflow run device-test.yml` builds the release APK on GitHub Actions, installs it on
Android 15 and Android 16 emulators with no network, and drives it through adb: open a
calculator, type, save to a new project, History, Back at every level, a restart, dark
mode and landscape. `gh run download` fetches the report and a screenshot of every step.
The build there is signed with a key made for the run; yours stays on your machine.

Both emulator images carry a WebView older than 140, where Capacitor insets the page
between the system bars. A current phone has a newer one, where the page draws under the
bars and pads itself with `env(safe-area-inset-*)`. That layout is not covered by the
emulators, so check it on a phone before a wide release.

The script also runs against a phone on USB: `node scripts/device-test.mjs
dist/Alesa-release.apk`. It switches the phone to aeroplane mode and leaves it there.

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
    estimate/{formworks,plaster,tiles,paint,roofing,tie-wire}/
    structural/{beam,sections,rebar}/
    design/{loads,rc-beam,slab,two-way-slab,column,footing,seismic,seismic-detail,wind}/
    earthwork/{cut-fill,bearing,gradient}/
    hydraulics/{manning,rational}/
    survey/{leveling,traverse,horizontal-curve,vertical-curve}/
    units/{convert,board-feet,lumber}/
    history/
  lib/
    calc/                   pure TypeScript formulas, no React, fully unit tested
    data/steel-sections.ts  153 sections: AISC W and C, JIS H-beams, angle bars, C-purlins
    modules.ts              sections and tabs driving the home screen and the bottom bar
    store.ts                calculator inputs and the current project, in localStorage
    db.ts                   saved calculations and projects in IndexedDB (Dexie)
    projects.ts             project names, sorting and filtering, unit tested
    theme.ts                light and dark theme
  components/
    shell/                  header, bottom tabs, theme toggle, native bridge
    ui/                     number field, segmented control, result panel, buttons, project sheet
    calculators/            one client component per calculator
scripts/
  fix-export.mjs            repairs prefetch file names when exporting on Windows
  build-sw.mjs              generates the precaching service worker
  make-icons.mjs            renders app icons and Android launch screens
  build-apk.mjs             runs Gradle and copies the APK to dist/
  device-test.mjs           drives the installed app through adb, with screenshots
android/app/src/main/java/  the activity and one plugin, which colours the system bar area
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
| Concrete mix | Fajardo, Simplified Construction Estimate, Table 1-2: bags per m³ by class, 0.50 m³ sand, 1.00 m³ gravel |
| Lap splices | NSCP 2015 Chapter 4 (ACI 318-14, 25.4 and 25.5); bars and grades to PNS 49 |
| CHB wall, plaster | Fajardo: 12.5 blocks per m², mortar and cell filler per m², mortar classes A to D, bar lengths per m² |
| Formworks, tie wire | Fajardo: board feet of frame per plywood sheet; 53 m of No. 16 wire per kg |
| Tiles, paint, roofing | Geometry plus editable coverage figures; check the product |
| Steel sections | AISC W and C shapes (ASTM A6), JIS G 3192 H-beams, local angle bars and C-purlins |
| Load combinations | NSCP 2015 Section 203 |
| RC beam, slab, column, footing | NSCP 2015 Chapter 4 (ACI 318-14), strength design; column interaction by strain compatibility; two-way slabs by the direct design method |
| Seismic detailing | NSCP 2015 Section 418 (ACI 318-14 Chapter 18), special moment frames |
| Seismic base shear | NSCP 2015 Section 208.5.2, static force procedure |
| Wind pressure | NSCP 2015 Section 207 (after ASCE 7-10), directional procedure |
| Beam analysis | Elastic superposition, simply supported |
| Cut & fill | Average end area; four-corner grid method |
| Bearing capacity | Terzaghi, general shear; NSCP 2015 Table 304-1 presumptive pressures |
| Manning, Rational Formula | V = (1/n) R^(2/3) S^(1/2); Q = C i A / 3.6 with DPWH runoff coefficients, for catchments under 20 km² |
| Leveling, traverse, curves | Height of instrument; compass rule and DMD; simple circular and parabolic curves |

W and H section properties are computed from the rolled dimensions and unit mass, and a
test checks them against handbook values. Estimating factors were checked against page scans of Fajardo, Simplified Construction
Estimate, 2000 Edition. Load combinations, seismic and wind factors and the bearing table
were checked against a scan of NSCP 2015 Volume 1, first printing. Reinforced concrete
formulas were compared with Chapter 4 of the same scan. ASEP published no list of the changes
in the 2019 second printing; the two that are known are applied, the special moment frame
beam width (200 mm) and column side (250 mm). Paint and tile adhesive defaults sit inside the
ranges printed by makers that sell in the Philippines.

This app is a calculation aid, not a design check. Verify anything safety-critical
against the governing code and a qualified engineer.
