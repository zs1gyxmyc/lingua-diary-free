import type { Metadata, Viewport } from "next";
import { Noto_Serif_SC } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import { UserSyncEffect } from "@/components/user-profile/user-sync-effect";
import { Toaster } from "@/components/ui/sonner";
import { SidebarNav } from "@/components/nav/sidebar-nav";
import { SidebarProvider } from "@/lib/context/sidebar-context";
import { MainContent } from "@/components/nav/main-content";
import { PageTopBar } from "@/components/nav/page-top-bar";
import { ServiceWorkerRegistrar } from "@/components/pwa/service-worker-registrar";
import { PodcastWrapper } from "@/components/podcast-wrapper";

const notoSerifSC = Noto_Serif_SC({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-heading-loaded",
  display: "swap",
});

export const metadata: Metadata = {
  title: "多语种日记",
  description: "沉浸式多语言聚合日记，在每日记录中深度解析语法与表达。",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "多语种日记",
  },
  other: {
    "mobile-web-app-capable": "yes",
    "msapplication-TileColor": "#3D8B6E",
    "msapplication-tap-highlight": "no",
  },
};

export const viewport: Viewport = {
  themeColor: "#3D8B6E",
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider>
      <html lang="zh-CN" className={notoSerifSC.variable}>
        <head>
          <link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png" />
          <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
          <link rel="apple-touch-icon" sizes="192x192" href="/icon-192.png" />
          <link rel="apple-touch-icon" sizes="512x512" href="/icon-512.png" />
          <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        </head>
        <body>
          <ServiceWorkerRegistrar />
          <UserSyncEffect />
          <SidebarProvider>
            <PodcastWrapper>
              <div className="flex min-h-svh bg-[var(--color-accent)]">
                <SidebarNav />
                <MainContent>
                  <PageTopBar />
                  {children}
                </MainContent>
              </div>
            </PodcastWrapper>
          </SidebarProvider>
          <Toaster
            position="top-center"
            offset="50vh"
            toastOptions={{
              style: {
                transform: "translateY(-50%)",
                opacity: 1,
                zIndex: 99999,
              },
            }}
          />
        </body>
      </html>
    </ClerkProvider>
  );
}
