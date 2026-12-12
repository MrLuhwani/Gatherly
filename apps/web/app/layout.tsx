import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { AttendeeSessionProvider } from "../components/attendee-session";
import { PublicNavigation } from "../components/public-navigation";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Gatherly — discover events",
  description: "Gatherly brings people together around the events they love.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AttendeeSessionProvider>
          <div className="public-shell">
            <header className="public-header">
              <Link className="wordmark" href="/" aria-label="Gatherly home">
                <span className="brand-symbol" aria-hidden="true">g</span>
                <span>gatherly</span>
              </Link>
              <PublicNavigation />
            </header>
            {children}
            <footer className="public-footer">
              <span>Gatherly</span>
              <span>Finding your people starts here.</span>
            </footer>
          </div>
        </AttendeeSessionProvider>
      </body>
    </html>
  );
}
