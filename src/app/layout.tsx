import type { Metadata } from "next";
import { Atkinson_Hyperlegible } from "next/font/google";
import { Toaster } from "react-hot-toast";
import "./globals.css";

// Designed for legibility: easy to tell 0/O and 1/l/I apart on prices and codes
const atkinson = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-atkinson",
});

export const metadata: Metadata = {
  title: "Woodwards Pharmacy",
  description: "Pharmacy Management System",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${atkinson.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: "#FFFFFF",
              color: "#13261C",
              border: "1px solid #D5E4DB",
              boxShadow: "0 6px 20px rgba(15,70,48,0.14)",
              padding: "14px 16px",
              borderRadius: "12px",
            },
            success: { iconTheme: { primary: "#176B45", secondary: "#FFFFFF" } },
            error: { iconTheme: { primary: "#AE2A1F", secondary: "#FFFFFF" } },
          }}
        />
      </body>
    </html>
  );
}
