const ALLOWED_TAGS = new Set([
  'B',
  'STRONG',
  'I',
  'EM',
  'U',
  'UL',
  'OL',
  'LI',
  'P',
  'BR',
  'DIV',
  'SPAN',
])

const BLOCKED_SUBTREE_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'IFRAME',
  'OBJECT',
  'EMBED',
  'SVG',
  'MATH',
  'LINK',
  'META',
  'BASE',
  'NOSCRIPT',
  'TEMPLATE',
])

const HAS_ALLOWED_HTML_TAG_RE = /<\/?(?:b|strong|i|em|u|ul|ol|li|p|br|div|span)(?:\s[^>]*)?>/i

function escapeHtmlText(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/**
 * Convierte texto plano legado (con \n) en HTML básico preservando saltos de línea.
 * Si el contenido ya posee etiquetas de formato HTML, lo sanitiza directamente.
 */
export function normalizeLegacyPlainTextToHtml(rawInput) {
  if (typeof rawInput !== 'string') return ''
  const trimmed = rawInput.replace(/\u200B/g, '')
  if (!trimmed.trim()) return ''

  if (!HAS_ALLOWED_HTML_TAG_RE.test(trimmed)) {
    return trimmed
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map(line => escapeHtmlText(line))
      .join('<br>')
  }

  return sanitizeRichTextHtml(trimmed)
}

/**
 * Sanitiza HTML permitiendo únicamente etiquetas básicas de formato
 * (b, strong, i, em, u, ul, ol, li, p, br, div, span) sin ningún atributo.
 */
export function sanitizeRichTextHtml(rawInput) {
  if (typeof rawInput !== 'string') return ''
  const cleanedRaw = rawInput.replace(/\u200B/g, '')
  if (!cleanedRaw.trim()) return ''

  // Si es texto plano puro sin etiquetas HTML, convertir \n a <br>
  if (!HAS_ALLOWED_HTML_TAG_RE.test(cleanedRaw) && !/<[a-z][\s\S]*>/i.test(cleanedRaw)) {
    return cleanedRaw
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map(line => escapeHtmlText(line))
      .join('<br>')
  }

  if (typeof DOMParser === 'undefined') {
    return escapeHtmlText(cleanedRaw).replace(/\r\n|\n/g, '<br>')
  }

  const parser = new DOMParser()
  const doc = parser.parseFromString(`<div>${cleanedRaw}</div>`, 'text/html')
  const sourceRoot = doc.body.firstElementChild
  if (!sourceRoot) return ''

  const outDoc = doc
  const sanitizeNode = (node) => {
    if (node.nodeType === 3) {
      // Text node
      return outDoc.createTextNode(node.nodeValue || '')
    }
    if (node.nodeType !== 1) {
      return null
    }

    const tagName = node.tagName.toUpperCase()
    if (BLOCKED_SUBTREE_TAGS.has(tagName)) {
      return null
    }

    const frag = outDoc.createDocumentFragment()
    for (const child of Array.from(node.childNodes)) {
      const cleanChild = sanitizeNode(child)
      if (cleanChild) frag.appendChild(cleanChild)
    }

    if (!ALLOWED_TAGS.has(tagName)) {
      return frag
    }

    const cleanEl = outDoc.createElement(tagName.toLowerCase())
    if (tagName !== 'BR') {
      cleanEl.appendChild(frag)
    }
    return cleanEl
  }

  const wrapper = outDoc.createElement('div')
  for (const child of Array.from(sourceRoot.childNodes)) {
    const cleanChild = sanitizeNode(child)
    if (cleanChild) wrapper.appendChild(cleanChild)
  }

  const visibleText = (wrapper.textContent || '').replace(/\u00A0/g, ' ').trim()
  if (!visibleText) return ''

  return wrapper.innerHTML
}

export function getRichTextPlainText(rawInput) {
  if (typeof rawInput !== 'string' || !rawInput.trim()) return ''
  if (typeof DOMParser === 'undefined') {
    return rawInput.replace(/<[^>]+>/g, '').replace(/\u200B/g, '').trim()
  }
  const doc = new DOMParser().parseFromString(`<div>${rawInput}</div>`, 'text/html')
  return (doc.body.textContent || '').replace(/\u200B/g, '').replace(/\u00A0/g, ' ').trim()
}

export function hasRichTextContent(rawInput) {
  return getRichTextPlainText(rawInput).length > 0
}
