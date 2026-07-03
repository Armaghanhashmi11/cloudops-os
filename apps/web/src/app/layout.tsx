import type { Metadata } from "next";
import { JetBrains_Mono, Public_Sans } from "next/font/google";
import "./globals.css";
import { SideNav } from "@/components/SideNav";
import { TopHeader } from "@/components/TopHeader";

const publicSans = Public_Sans({
  subsets: ["latin"],
  variable: "--font-public-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CloudOps OS — Build, Deploy, Monitor, Fix, Audit",
  description:
    "Design and generate cloud infrastructure from a prompt, deploy applications onto it, then monitor, troubleshoot, remediate, and audit — across AWS, Azure, GCP, and Kubernetes.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${publicSans.variable} ${jetbrainsMono.variable}`}>
      <body>
        <a href="#main-content" className="skip-link rounded bg-blue px-4 py-2 text-sm font-semibold text-white">
          Skip to main content
        </a>
        <div className="flex min-h-screen">
          <SideNav />
          <div className="flex min-w-0 flex-1 flex-col">
            <TopHeader />
            <main id="main-content" className="flex-1">
              <div className="mx-auto max-w-[1440px] animate-fade-in px-8 py-7">{children}</div>
            </main>
          </div>
        </div>
      </body>
    </html>
  );
}
