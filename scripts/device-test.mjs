/**
 * Drives the installed app on a connected Android device or emulator through adb,
 * and saves a screenshot and the accessibility tree at each step.
 *
 * Usage: node scripts/device-test.mjs <apk> [output folder]
 *
 * The device is taken offline before the first launch, so a pass also shows that the
 * app needs no network. Read the screenshots as well as the report: whether content
 * clears the status bar and the keyboard, and whether the bars are readable in each
 * theme, is judged by eye.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const [apk, out = "device-test-output"] = process.argv.slice(2);
if (!apk) {
  console.error("Usage: node scripts/device-test.mjs <apk> [output folder]");
  process.exit(2);
}

const APP = "app.alesa.civil";
const ACTIVITY = `${APP}/.MainActivity`;
const TOOL = "Concrete mix estimator";
const PROJECT = "Site1";
const BACK = 4;
const ENTER = 66;

mkdirSync(out, { recursive: true });

const report = [];
let failed = 0;
let shots = 0;
/** Latest accessibility tree, as the XML that uiautomator wrote. */
let tree = "";

const log = (line) => {
  console.log(line);
  report.push(line);
};
const check = (label, ok, detail = "") => {
  if (!ok) failed++;
  log(`${ok ? "PASS" : "FAIL"} ${label}${detail ? ` | ${detail}` : ""}`);
};
const note = (label, detail) => log(`NOTE ${label} | ${detail}`);

/** Ends the run early when a step the rest depends on did not happen. */
class Stop extends Error {}
const need = (node, what) => {
  if (!node) throw new Stop(`${what} not found on screen`);
  return node;
};

function adb(...args) {
  const run = spawnSync("adb", args, {
    encoding: "utf8",
    timeout: 120_000,
    maxBuffer: 64 * 1024 * 1024,
  });
  return `${run.stdout ?? ""}${run.stderr ?? ""}`.trim();
}
const shell = (command) => adb("shell", command);
const key = (code) => shell(`input keyevent ${code}`);
const lastLine = (text) => text.split("\n").pop() ?? "";

const decode = (value) =>
  value
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

/** Reads the accessibility tree: one entry for each node that is on screen. */
function dump(retries = 3) {
  tree = adb(
    "exec-out",
    "rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; cat /sdcard/ui.xml",
  );
  const nodes = [];
  for (const [, raw] of tree.matchAll(/<node\b([^>]*)>/g)) {
    const at = {};
    for (const [, name, value] of raw.matchAll(/([\w-]+)="([^"]*)"/g)) at[name] = decode(value);
    const bounds = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(at.bounds ?? "");
    if (!bounds) continue;
    const [x1, y1, x2, y2] = bounds.slice(1).map(Number);
    nodes.push({
      text: at.text ?? "",
      desc: at["content-desc"] ?? "",
      type: at.class ?? "",
      x1,
      y1,
      x2,
      y2,
      area: Math.max(0, x2 - x1) * Math.max(0, y2 - y1),
    });
  }
  // A slow emulator's own launcher can hang and cover the app with "isn't responding".
  const hung = nodes.find((node) => /isn't responding/.test(node.text));
  const wait = hung && nodes.find((node) => node.text === "Wait");
  if (wait && retries > 0) {
    note("system dialog dismissed", hung.text);
    tap(wait);
    shell("sleep 2");
    return dump(retries - 1);
  }
  return nodes;
}

/** A string matches a node's whole text or description; a pattern matches part of it. */
const test = (wanted) =>
  typeof wanted === "function"
    ? wanted
    : (node) =>
        [node.text, node.desc].some((value) =>
          typeof wanted === "string" ? value === wanted : wanted.test(value),
        );

/** The largest node on screen that matches. */
const pick = (nodes, wanted) =>
  nodes.filter((node) => node.area > 0 && test(wanted)(node)).sort((a, b) => b.area - a.area)[0];

const isField = (node) => /EditText/.test(node.type);
const where = (node) => `[${node.x1},${node.y1}][${node.x2},${node.y2}]`;

const size = /(\d+)x(\d+)/.exec(shell("wm size")) ?? [0, 1080, 2400];
const width = Number(size[1]);
const height = Number(size[2]);

const swipeUp = () =>
  shell(
    `input swipe ${width / 2} ${Math.round(height * 0.7)} ${width / 2} ${Math.round(height * 0.4)} 250`,
  );

async function waitFor(wanted, { timeout = 30_000, scroll = false } = {}) {
  const end = Date.now() + timeout;
  let tries = 0;
  for (;;) {
    const found = pick(dump(), wanted);
    if (found) return found;
    if (Date.now() > end) return undefined;
    // Give the page two looks before scrolling it, and stop after eight swipes.
    if (scroll && ++tries > 2 && tries <= 10) swipeUp();
    await sleep(700);
  }
}

const middle = (node) => (node.y1 + node.y2) / 2;
const tap = (node) =>
  shell(`input tap ${Math.round((node.x1 + node.x2) / 2)} ${Math.round(middle(node))}`);

/**
 * Finds a control further down the page and brings it clear of the tab bar.
 * The tree reports a control as on screen even where the fixed tab bar covers it,
 * and a tap there would land on a tab.
 */
async function reach(wanted) {
  let found = await waitFor(wanted, { scroll: true });
  for (let nudges = 0; found && nudges < 5; nudges++) {
    const nodes = dump();
    found = pick(nodes, wanted) ?? found;
    // The page ends at the tab bar, or at the bottom of the web view when the bar is hidden.
    const pageEnd =
      pick(nodes, "Estimate")?.y1 ?? nodes.find((node) => /WebView/.test(node.type))?.y2 ?? height;
    if (middle(found) < pageEnd - 110) break;
    shell(
      `input swipe ${width / 2} ${Math.round(height * 0.6)} ${width / 2} ${Math.round(height * 0.45)} 250`,
    );
    await sleep(900);
  }
  // Read the position once more, after any scrolling has come to rest.
  await sleep(600);
  return pick(dump(), wanted) ?? found;
}

/** Saves what the screen shows and the tree behind it. */
function shot(name) {
  dump();
  const base = join(out, `${String(++shots).padStart(2, "0")}-${name}`);
  const png = spawnSync("adb", ["exec-out", "screencap", "-p"], {
    timeout: 60_000,
    maxBuffer: 64 * 1024 * 1024,
  });
  if (png.stdout?.length) writeFileSync(`${base}.png`, png.stdout);
  writeFileSync(`${base}.xml`, tree);
}

const keyboardState = () =>
  shell("dumpsys input_method | grep -iE 'mInputShown|inputShown|mImeWindowVis' | head -4")
    .replace(/\s+/g, " ")
    .trim();
const keyboardShown = () => /inputShown=true/i.test(keyboardState());
const foreground = () =>
  shell("dumpsys activity activities | grep -E 'ResumedActivity' | head -2").replace(/\s+/g, " ");

const launch = () => shell(`am start -W -n ${ACTIVITY}`);

/** From the home screen, opens the calculator used for the run. */
async function openTool() {
  tap(need(await waitFor(new RegExp(`^${TOOL}`), { timeout: 60_000 }), `${TOOL} on the home screen`));
  return waitFor("Home, all calculators");
}

async function run() {
  log(
    `Device: Android ${shell("getprop ro.build.version.release")} (API ${shell("getprop ro.build.version.sdk")}), ${width}x${height}, ${shell("wm density")}`,
  );
  note("WebView", shell("dumpsys webviewupdate | grep -i 'Current WebView package'").trim());
  // An emulator has a hardware keyboard, which keeps the on-screen one away.
  shell("settings put secure show_ime_with_hard_keyboard 1");

  const install = adb("install", "-r", apk);
  check("APK installs", /Success/.test(install), lastLine(install));

  shell("cmd connectivity airplane-mode enable");
  shell("svc wifi disable");
  shell("svc data disable");
  await sleep(4000);
  const network = shell("dumpsys connectivity | grep -i 'Active default network'").trim();
  check("device is offline", /none/i.test(network), network);

  // 1. First launch, with no network.
  shell("logcat -c");
  launch();
  const home = await waitFor(new RegExp(`^${TOOL}`), { timeout: 90_000 });
  shot("home");
  check("opens offline to the home screen", Boolean(home));
  need(home, "Home screen");
  const tabs = ["Estimate", "Structure", "Site", "Survey", "Units"];
  const atHome = dump();
  const missing = tabs.filter((tab) => !pick(atHome, tab));
  check("all five tabs show", missing.length === 0, missing.length ? `missing ${missing}` : "");

  // 2. A calculator, and typing into it.
  check("opens a calculator", Boolean(await openTool()));
  shot("calculator");
  const field = need(pick(dump(), isField), "A number field");
  tap(field);
  await sleep(2000);
  note("keyboard after tapping a field", keyboardState());
  check("keyboard opens on a number field", keyboardShown());
  shell("input text 7");
  await sleep(1000);
  shot("typing");
  check("tab bar hides while typing", !pick(dump(), "Estimate"));
  key(BACK);
  await sleep(1500);
  shot("keyboard-closed");
  const typed = dump();
  check(
    "Back closes the keyboard and stays on the calculator",
    !keyboardShown() && Boolean(pick(typed, "Home, all calculators")),
    keyboardState(),
  );
  check("tab bar returns when the keyboard closes", Boolean(pick(typed, "Estimate")));

  // 3. The save sheet. The page is scrolled by now, so the Save button, not the
  // header, tells whether the calculator is still the page showing.
  tap(need(await reach("Save to history"), "Save to history"));
  check("save sheet opens", Boolean(await waitFor("Save to project", { timeout: 15_000 })));
  shot("sheet");
  key(BACK);
  await sleep(1500);
  const afterBack = dump();
  const sheetClosed = !pick(afterBack, "Save to project");
  const onTool = Boolean(pick(afterBack, "Save to history"));
  check(
    "Back closes the save sheet and stays on the calculator",
    sheetClosed && onTool,
    `sheet ${sheetClosed ? "closed" : "still open"}, ${
      onTool ? "calculator showing" : pick(afterBack, "Saved calculations") ? "went to the home screen" : "calculator not showing"
    }`,
  );
  if (!sheetClosed) {
    tap(need(pick(afterBack, "Cancel"), "Cancel"));
    await sleep(1000);
  }
  if (!pick(dump(), "Save to history")) {
    note("recovery", "opening the calculator again from its tab");
    tap(need(await waitFor("Estimate"), "Estimate tab"));
    need(await waitFor("Home, all calculators"), "The calculator");
  }

  // 4. Save to a new project, typing its name with the keyboard open.
  tap(need(await reach("Save to history"), "Save to history"));
  tap(need(await waitFor(/^New project/, { timeout: 15_000 }), "New project"));
  const nameField = need(await waitFor(isField, { timeout: 15_000 }), "Project name field");
  await sleep(1500);
  note("keyboard after choosing New project", keyboardState());
  check("keyboard opens for the project name without a second tap", keyboardShown());
  shot("sheet-name");
  if (!keyboardShown()) {
    tap(nameField);
    await sleep(1500);
  }
  shell(`input text ${PROJECT}`);
  await sleep(1000);
  shot("sheet-typed");
  const confirm = pick(dump(), "Save");
  check("Save shows while the keyboard is open", Boolean(confirm), confirm ? where(confirm) : "");
  if (confirm) tap(confirm);
  await sleep(1200);
  const status = pick(dump(), /^Saved to /);
  note("status after Save", status ? status.text || status.desc : "not caught (it clears after 2.5 s)");
  const closedBySave = !pick(dump(), "Save to project");
  check("tapping Save with the keyboard open saves and closes the sheet", closedBySave);
  if (!closedBySave) {
    key(ENTER);
    await sleep(2000);
    note("fallback", `Enter ${pick(dump(), "Save to project") ? "did not close" : "closed"} the sheet`);
  }
  shot("saved");

  // 5. Back to home, then History.
  if (keyboardShown()) key(BACK);
  key(BACK);
  const historyLink = await waitFor("Saved calculations", { timeout: 15_000 });
  check("Back returns to the home screen", Boolean(historyLink));
  tap(need(historyLink ?? (await waitFor("Saved calculations")), "History link"));
  const saved = await waitFor(new RegExp(PROJECT), { timeout: 20_000 });
  shot("history");
  check("History lists the save under its project", Boolean(saved));

  const bin = pick(dump(), new RegExp(`^Delete ${TOOL}, saved [^?]*$`));
  if (bin) {
    tap(bin);
    check("bin asks before deleting", Boolean(await waitFor("Delete this calculation?", { timeout: 10_000 })));
    shot("history-delete");
    const keep = pick(dump(), "Keep");
    if (keep) tap(keep);
    await sleep(1200);
    const kept = dump();
    check(
      "Keep leaves the save in place",
      !pick(kept, "Delete this calculation?") && Boolean(pick(kept, new RegExp(PROJECT))),
    );
  } else {
    check("bin button is on screen", false);
  }

  // 6. Close the app for good and open it again.
  shell(`am force-stop ${APP}`);
  launch();
  check("opens again after being closed", Boolean(await waitFor("Saved calculations", { timeout: 90_000 })));
  key(BACK);
  await sleep(2500);
  const front = foreground();
  check("Back on the home screen leaves the app", !front.includes(APP), front);
  launch();
  tap(need(await waitFor("Saved calculations", { timeout: 60_000 }), "History link"));
  check("the save is still there after a restart", Boolean(await waitFor(new RegExp(PROJECT), { timeout: 20_000 })));
  key(BACK);
  await waitFor("Saved calculations", { timeout: 15_000 });

  // 7. Looks to judge by eye. The clock and icons in the status bar must stay readable
  // whatever the phone's own dark mode is, and whichever theme the app is in.
  shell("cmd uimode night yes");
  await sleep(2500);
  shot("phone-turns-dark-while-open");
  shell(`am force-stop ${APP}`);
  launch();
  need(await waitFor("Saved calculations", { timeout: 90_000 }), "Home screen");
  await sleep(1500);
  shot("opened-on-a-dark-phone");
  const themeButton = pick(dump(), /^Switch to (light|dark) theme$/);
  const offered = themeButton ? themeButton.text || themeButton.desc : "no theme button";
  check("with no theme chosen, opens dark on a dark phone", offered === "Switch to light theme", offered);
  if (themeButton) {
    tap(themeButton);
    await sleep(1500);
    shot("light-theme-on-a-dark-phone");
  }
  shell("cmd uimode night no");
  await sleep(2500);
  shot("phone-back-to-light");

  shell("settings put system accelerometer_rotation 0");
  shell("settings put system user_rotation 1");
  await sleep(3000);
  shot("home-landscape");
  const inLandscape = pick(dump(), new RegExp(`^${TOOL}`));
  if (inLandscape) {
    tap(inLandscape);
    await waitFor("Home, all calculators", { timeout: 15_000 });
    shot("calculator-landscape");
  }
  shell("settings put system user_rotation 0");
}

try {
  await run();
} catch (error) {
  if (!(error instanceof Stop)) throw error;
  check("run completed", false, error.message);
  shot("stopped");
} finally {
  const logcat = adb("logcat", "-d").split("\n");
  writeFileSync(
    join(out, "logcat.txt"),
    logcat.filter((line) => /chromium|Capacitor|AndroidRuntime|alesa/i.test(line)).join("\n"),
  );
  const crashes = logcat.filter((line) => /FATAL EXCEPTION/.test(line));
  check("no crash in the device log", crashes.length === 0, crashes.slice(0, 2).join(" / "));
  note("JavaScript errors", "a release build does not write the page console to the device log");
  log(failed ? `${failed} FAILED` : "ALL PASS");
  writeFileSync(join(out, "report.txt"), `${report.join("\n")}\n`);
}

process.exit(failed ? 1 : 0);
