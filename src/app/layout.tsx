import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "react-hot-toast";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "Woodwards Pharmacy",
  description: "Pharmacy Management System",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <Toaster
          position="top-right"
          toastOptions={{
            success: {
              style: { background: "rgba(42,34,32,0.95)", color: "#4AC896", border: "1px solid rgba(74,200,150,0.15)", borderRadius: "16px" },
            },
            error: {
              style: { background: "rgba(42,34,32,0.95)", color: "#C97B7B", border: "1px solid rgba(201,123,123,0.15)", borderRadius: "16px" },
            },
            style: {
              background: "rgba(42,34,32,0.95)",
              color: "#F0E6DC",
              border: "1px solid rgba(255,255,255,0.08)",
              boxShadow: "0 8px 40px rgba(0,0,0,0.3)",
              padding: "16px",
              borderRadius: "16px",
              backdropFilter: "blur(20px)",
            },
          }}
        />
      </body>
    </html>
  );
}
