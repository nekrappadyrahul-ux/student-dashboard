import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Poppins } from "next/font/google";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { GroupProvider } from "@/components/providers/GroupProvider";
import { PwaRegistrar } from "@/components/providers/PwaRegistrar";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-poppins",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TiffinTrack — Who's Bringing Lunch Today?",
  description:
    "Track daily home-cooked tiffins with friends, see who's bringing lunch, save ₹70 every tiffin day, and collect food memories.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "TiffinTrack",
  },
  icons: {
    icon: "/icons/icon-192x192.png",
    apple: "/icons/icon-192x192.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFBF4" },
    { media: "(prefers-color-scheme: dark)", color: "#14100D" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${jakarta.variable} ${poppins.variable} font-sans antialiased`}
      >
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <GroupProvider>
                <PwaRegistrar />
                {children}
              </GroupProvider>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
