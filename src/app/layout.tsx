import type { Metadata, Viewport } from "next";
import "@fontsource-variable/atkinson-hyperlegible-next";
import "@fontsource-variable/atkinson-hyperlegible-mono";
import "./globals.css";
import { BottomTabs } from "@/components/shell/BottomTabs";
import { NativeBridge } from "@/components/shell/NativeBridge";
import { THEME_BOOT_SCRIPT, THEME_COLOR } from "@/lib/theme-boot";

export const metadata: Metadata = {
  title: {
    default: "Alesa",
    template: "%s · Alesa",
  },
  description:
    "Offline civil engineering field calculator: concrete, structural, earthwork, hydraulics and surveying.",
  applicationName: "Alesa",
  appleWebApp: { capable: true, title: "Alesa", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLOR.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLOR.dark },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The boot script sets data-theme before hydration, hence suppressHydrationWarning.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        {/* Covers the status bar zone so scrolled content never shows through it. */}
        <div aria-hidden="true" className="fixed inset-x-0 top-0 z-30 h-[var(--safe-top)] bg-bg" />
        <div className="flex min-h-dvh flex-col pb-[calc(var(--tabbar)+var(--safe-bottom))] pl-[var(--safe-left)] pr-[var(--safe-right)]">
          {children}
        </div>
        <BottomTabs />
        <NativeBridge />
      </body>
    </html>
  );
}
