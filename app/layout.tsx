import type { ReactNode } from "react";

export const metadata = { title: "Primyst Ops" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", maxWidth: 560, margin: "0 auto", padding: 16, colorScheme: "light dark" }}>
        {children}
      </body>
    </html>
  );
}
