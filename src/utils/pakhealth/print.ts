import { escapeHtml } from './format';

export function printHtmlDocument(title: string, bodyHtml: string) {
  const popup = window.open('', '_blank', 'noopener,noreferrer,width=860,height=960');
  if (!popup) return false;
  popup.document.open();
  popup.document.write(`<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(title)}</title>
    <style>
      body { font-family: Georgia, "Times New Roman", serif; color: #14233d; margin: 32px; }
      h1 { font-family: "Segoe UI", sans-serif; font-size: 22px; margin: 0 0 4px; }
      h2 { font-family: "Segoe UI", sans-serif; font-size: 14px; letter-spacing: 0.04em; text-transform: uppercase; color: #0f766e; margin: 22px 0 8px; }
      p, li { font-size: 14px; line-height: 1.5; }
      .muted { color: #52627a; font-family: "Segoe UI", sans-serif; font-size: 12px; }
      .card { border: 1px solid #d7e3ea; border-radius: 12px; padding: 16px 18px; margin-top: 12px; }
      ul { padding-left: 18px; }
      @media print { body { margin: 16px; } }
    </style>
  </head>
  <body>
    ${bodyHtml}
    <p class="muted">PakHealth AI demonstration export. This document is not a medical certificate and not clinical advice.</p>
    <script>window.onload = function () { window.print(); };</script>
  </body>
</html>`);
  popup.document.close();
  return true;
}
