// Root layout for the redirect-only pages (legacy /d/<date> and /w/<week>). The site itself
// lives under app/[lang], which has its own root layout and <html lang>.
export default function RedirectLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
