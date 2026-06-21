import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://aicheckbook.com"),
  title: "AI Checkbook",
  description: "A calm, trustworthy digital check register with AI cash-flow coaching.",
  applicationName: "AI Checkbook",
  keywords: ["digital checkbook", "check register", "balance tracker", "AI finance"],
  openGraph: {
    title: "AI Checkbook",
    description: "Track cleared, pending, and projected balances with AI coaching.",
    url: "https://aicheckbook.com",
    siteName: "AI Checkbook",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Checkbook",
    description: "A calm digital checkbook with AI cash-flow coaching.",
  },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "AI Checkbook" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
