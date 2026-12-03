// Temporarily paints the searched words yellow inside the open page.
// Uses the browser's built-in "CSS Highlight" feature, so the page text itself is never changed.
const NAME = 'search-hit'

export function clearHits() {
  try {
    CSS.highlights?.delete(NAME)
  } catch {
    /* old browser */
  }
}

export function applyHits(editors, terms) {
  const ranges = []
  const list = terms.map((t) => t.toLowerCase()).filter(Boolean)
  for (const ed of editors) {
    if (!ed?.view?.dom) continue
    const walker = document.createTreeWalker(ed.view.dom, NodeFilter.SHOW_TEXT)
    let node
    while ((node = walker.nextNode())) {
      const low = node.textContent.toLowerCase()
      for (const t of list) {
        let i = low.indexOf(t)
        while (i >= 0) {
          const r = new Range()
          r.setStart(node, i)
          r.setEnd(node, i + t.length)
          ranges.push(r)
          i = low.indexOf(t, i + t.length)
        }
      }
    }
  }
  try {
    if (ranges.length && CSS.highlights && typeof Highlight !== 'undefined') {
      CSS.highlights.set(NAME, new Highlight(...ranges))
    }
  } catch {
    /* old browser: we still scroll to the first match */
  }
  return ranges
}
