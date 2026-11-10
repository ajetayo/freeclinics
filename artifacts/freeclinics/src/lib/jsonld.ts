// Serialize structured data for <script type="application/ld+json" set:html={...}>.
// `<`, `>` and `&` are written as \u escapes so a clinic name or answer can
// never close the script tag or start an HTML comment. The JSON value is unchanged.
export function jsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}
