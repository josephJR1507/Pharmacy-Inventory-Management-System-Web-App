import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "react-hot-toast";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "Woodwards Pharmacy",
  description: "Pharmacy Management System",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <Toaster
          position="top-right"
          toastOptions={{
            success: {
              style: {
                background: "#B9E6D4",
                color: "#3E7A74",
                borderRadius: "20px",
              },
            },
            error: {
              style: {
                background: "#F4D9D6",
                color: "#A14B43",
                borderRadius: "20px",
              },
            },
            style: {
              boxShadow: "0 4px 20px rgba(0,0,0,0.04)",
              padding: "16px",
              borderRadius: "20px",
            },
          }}
        />
      </body>
    </html>
  );
}
