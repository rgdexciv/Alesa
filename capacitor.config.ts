import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.alesa.civil",
  appName: "Alesa",
  // The Next.js static export. Everything in here ships inside the APK.
  webDir: "out",
  // Matches the light theme, so there is no flash before the first paint.
  backgroundColor: "#ffffff",
  plugins: {
    SystemBars: {
      // The page pads itself with env(safe-area-inset-*); see globals.css.
      insetsHandling: "native",
      initialViewportFitValueHint: "cover",
    },
  },
};

export default config;
