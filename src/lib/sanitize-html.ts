/**
 * Sanitizes announcement HTML to allow only basic text formatting and http(s) links.
 */
export function sanitizeAnnouncementHtml(input: string): string {
  if (!input) return '';

  // Remove script/style blocks completely
  let clean = input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '');

  // Strip event handlers and javascript: URIs
  clean = clean.replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '');

  // Allow only safe tags: b, strong, i, em, u, br, p, div, span, a
  clean = clean.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (match, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    const isClosing = match.startsWith('</');

    if (['b', 'strong', 'i', 'em', 'u', 'br', 'p'].includes(tag)) {
      return isClosing ? `</${tag}>` : tag === 'br' ? '<br />' : `<${tag}>`;
    }

    // Map div/span from contentEditable to clean p/span without arbitrary attributes
    if (tag === 'div') {
      return isClosing ? '</p>' : '<p>';
    }
    if (tag === 'span') {
      return isClosing ? '</span>' : '<span>';
    }

    if (tag === 'a') {
      if (isClosing) return '</a>';
      const hrefMatch = rawAttrs.match(/href\s*=\s*(['"])(.*?)\1/i);
      const href = hrefMatch?.[2]?.trim() || '';
      if (/^https?:\/\//i.test(href)) {
        const safeHref = href.replace(/"/g, '&quot;');
        return `<a href="${safeHref}" target="_blank" rel="noopener noreferrer">`;
      }
      return '';
    }

    return '';
  });

  return clean.trim();
}
