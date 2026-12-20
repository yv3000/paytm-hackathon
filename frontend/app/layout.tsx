import type { Metadata } from "next";
import "./globals.css";
import DemoAccess from "./demo-access";
export const metadata: Metadata = {
  title: "Paytm Restock | Credit at the right moment",
  description:
    "Unofficial hackathon prototype. Simulated lending with synthetic data.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body><DemoAccess>{children}</DemoAccess></body>
    </html>
  );
}
