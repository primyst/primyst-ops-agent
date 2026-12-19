import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Primyst Wholesale",
  description: "Wholesale operations control centre.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
