/**
 * Builds an APK with Gradle and copies it to `dist/`: the debug build, or with
 * `--release` the release build signed with your own key.
 *
 * The release build reads the key from the file named by ALESA_KEYSTORE_PROPERTIES,
 * or from ~/.alesa/keystore.properties (storeFile, storePassword, keyAlias,
 * keyPassword). Keep that file and the keystore out of the repository.
 *
 * Needs JDK 21 (Capacitor 8 / Gradle 8.14 do not run on JDK 25) and the Android
 * SDK. JAVA_HOME is used when set; otherwise a JDK 21 under ~/.jdks is picked up.
 * The SDK is found through ANDROID_HOME or android/local.properties.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const windows = process.platform === "win32";
const env = { ...process.env };
const variant = process.argv.includes("--release") ? "release" : "debug";

if (variant === "release") {
  const keystore =
    env.ALESA_KEYSTORE_PROPERTIES ?? join(homedir(), ".alesa", "keystore.properties");
  if (!existsSync(keystore)) {
    console.error(`No signing key: ${keystore} is missing. See "Release build" in the README.`);
    process.exit(1);
  }
}

if (!env.JAVA_HOME) {
  const jdks = join(homedir(), ".jdks");
  const found = existsSync(jdks)
    ? readdirSync(jdks).find(
        (name) => /(^|\D)21(\D|$)/.test(name) && existsSync(join(jdks, name, "bin")),
      )
    : undefined;
  if (found) env.JAVA_HOME = join(jdks, found);
}
if (!env.JAVA_HOME) {
  console.error("Set JAVA_HOME to a JDK 21 install, then run this again.");
  process.exit(1);
}
console.log(`JAVA_HOME=${env.JAVA_HOME}`);

// Point Gradle at the SDK if nothing else does.
const localProperties = "android/local.properties";
if (!env.ANDROID_HOME && !env.ANDROID_SDK_ROOT && !existsSync(localProperties)) {
  const sdk = windows
    ? join(env.LOCALAPPDATA ?? "", "Android", "Sdk")
    : join(homedir(), process.platform === "darwin" ? "Library/Android/sdk" : "Android/Sdk");
  if (!existsSync(sdk)) {
    console.error("Android SDK not found. Set ANDROID_HOME to its location.");
    process.exit(1);
  }
  writeFileSync(localProperties, `sdk.dir=${sdk.replace(/\\/g, "\\\\")}\n`);
}

// An explicit relative path: some shells do not search the current folder.
const task = variant === "release" ? "assembleRelease" : "assembleDebug";
const gradle = spawnSync(windows ? ".\\gradlew.bat" : "./gradlew", [task, "--console=plain"], {
  cwd: "android",
  env,
  stdio: "inherit",
  shell: windows,
});
if (gradle.status !== 0) process.exit(gradle.status ?? 1);

const built = `android/app/build/outputs/apk/${variant}/app-${variant}.apk`;
mkdirSync("dist", { recursive: true });
const target = `dist/Alesa-${variant}.apk`;
copyFileSync(built, target);
console.log(`\nAPK: ${resolve(target)} (${(statSync(target).size / 1e6).toFixed(1)} MB)`);
