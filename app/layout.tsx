import type { Metadata } from "next";
import "./globals.css";
import { AppProviders } from "@/app-client";

export const metadata: Metadata = {
  title: "SikshaSetu | VidyaDesk",
  description: "Multi-tenant school management workspace for Nepal.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
