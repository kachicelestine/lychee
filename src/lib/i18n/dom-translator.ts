// Swaps the interface's English for the shopper's language in the page React rendered. Only
// the text of text nodes and a few attributes change, never the elements, so React carries
// on as normal: when it renders new English, the observer translates that too. Parts of the
// page React hasn't hydrated yet are left alone until it has, or hydration would see text it
// didn't render.

const ATTRIBUTES = ["placeholder", "aria-label", "title", "alt"];
/** Never looked inside: anything marked translate="no" (people's own words), and code. */
const SKIP = "script,style,[translate='no']";
/** Text never translated: code and what people type. Their placeholders and labels still are. */
const SKIP_TEXT = `${SKIP},code,pre,textarea,[contenteditable='true'],[contenteditable='']`;
const RESCAN_MS = 1500;
const RESCAN_FOR_MS = 60_000;

/** The translation of an English interface string, or undefined when there isn't one yet. */
export type Lookup = (english: string) => string | undefined;

export const normalize = (s: string) => s.replace(/\s+/g, " ").trim();

const translatable = (s: string) => s.length <= 400 && /\p{L}/u.test(s);

/** Whether React has hydrated (and so manages) this element: it tags the ones it does. */
function hydrated(el: Element) {
  for (const key of Object.keys(el)) if (key.startsWith("__reactFiber$")) return true;
  return false;
}

/** The translation, keeping the original's spaces at either end (they separate it from its neighbours). */
const respace = (source: string, translated: string) => `${/^\s*/.exec(source)![0]}${translated}${/\s*$/.exec(source)![0]}`;

export function startTranslating(root: Element, initial: Lookup, onMissing: (english: string) => void) {
  let lookup = initial;
  // What each node said in English, and what was last written into it.
  const english = new WeakMap<Text, string>();
  const written = new WeakMap<Text, string>();
  const attrEnglish = new WeakMap<Element, Map<string, { english: string; written: string }>>();
  let waiting = false;

  /** Text in English for this node: the original, unless React has written something new since. */
  function translateText(node: Text) {
    const el = node.parentElement;
    if (!el || el.closest(SKIP_TEXT)) return;
    if (!hydrated(el)) {
      waiting = true;
      return;
    }
    const current = node.data;
    const source = written.get(node) === current ? english.get(node)! : current;
    const key = normalize(source);
    if (!key || !translatable(key)) return;
    const translated = lookup(key);
    if (translated === undefined) {
      if (current !== source) node.data = source;
      english.delete(node);
      written.delete(node);
      onMissing(key);
      return;
    }
    const out = respace(source, translated);
    english.set(node, source);
    written.set(node, out);
    if (current !== out) node.data = out;
  }

  function translateAttributes(el: Element) {
    if (!ATTRIBUTES.some((a) => el.hasAttribute(a))) return;
    if (el.closest(SKIP)) return;
    if (!hydrated(el)) {
      waiting = true;
      return;
    }
    const seen = attrEnglish.get(el) ?? new Map<string, { english: string; written: string }>();
    attrEnglish.set(el, seen);
    for (const name of ATTRIBUTES) {
      const current = el.getAttribute(name);
      if (current === null) continue;
      const before = seen.get(name);
      const source = before && before.written === current ? before.english : current;
      const key = normalize(source);
      if (!key || !translatable(key)) continue;
      const translated = lookup(key);
      if (translated === undefined) {
        onMissing(key);
        continue;
      }
      seen.set(name, { english: source, written: translated });
      if (current !== translated) el.setAttribute(name, translated);
    }
  }

  function scan(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) return translateText(node as Text);
    if (node.nodeType !== Node.ELEMENT_NODE || (node as Element).closest(SKIP)) return;
    translateAttributes(node as Element);
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeType === Node.ELEMENT_NODE && (n as Element).matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeType === Node.TEXT_NODE) translateText(n as Text);
      else translateAttributes(n as Element);
    }
  }

  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "characterData") translateText(r.target as Text);
      else if (r.type === "attributes") translateAttributes(r.target as Element);
      else r.addedNodes.forEach(scan);
    }
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });

  // Parts that weren't hydrated yet are looked at again for a while.
  const started = Date.now();
  const timer = setInterval(() => {
    if (!waiting) return;
    if (Date.now() - started > RESCAN_FOR_MS) return clearInterval(timer);
    waiting = false;
    scan(root);
  }, RESCAN_MS);
  scan(root);

  return {
    /** Looks at the whole page again: after new translations arrive, or with another language's. */
    refresh(next?: Lookup) {
      if (next) lookup = next;
      scan(root);
    },
    stop() {
      observer.disconnect();
      clearInterval(timer);
    },
  };
}
