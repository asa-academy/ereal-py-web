#!/usr/bin/env python3
"""Traducción de la web de EReal PY a varios idiomas.

Uso (desde la carpeta de la web):
  python3 i18n/i18n.py extract [--only a.html,b.js]  -> textos en español y pendientes por idioma (i18n/missing-<idioma>.json)
  python3 i18n/i18n.py add <idioma> <archivo.json>   -> guarda traducciones nuevas en el diccionario que toca
  python3 i18n/i18n.py build [--only a.html,b.js]    -> genera /en/, /ca/, /pt/, /de/, /fr/
  python3 i18n/i18n.py check [--only ...]            -> resumen de pendientes
  python3 i18n/i18n.py split                          -> reparte los diccionarios por página (mantenimiento)

Archivos:
  i18n/config.json               idiomas, páginas, scripts y valores de la intranet que se traducen
  i18n/dict/<idioma>/<origen>.json  diccionario { "texto en español": "traducción" } por página o script;
                                 _shared.json = textos que salen en varias páginas (menú, pie...); data.json = valores de la intranet
  i18n/js-skip.json              textos de los scripts que NO se traducen (se usan como datos)
"""
import html as html_mod
import json, os, re, sys, hashlib

ROOT = os.getcwd()
CFG_PATH = os.path.join(ROOT, "i18n", "config.json")

INLINE = {"b", "strong", "em", "i", "a", "span", "br", "small", "sup", "sub", "u", "mark", "abbr", "time", "code", "s", "wbr"}
VOID = {"br", "img", "input", "meta", "link", "hr", "wbr", "source", "area", "base", "col", "embed", "param", "track"}
RAW = {"script", "style", "svg", "template", "noscript", "textarea"}
ATTRS = ("title", "alt", "placeholder", "aria-label")
META_NAMES = {"description", "og:title", "og:description", "twitter:title", "twitter:description"}

TAG_RE = re.compile(r"<!--.*?-->|<![^>]*>|<(/?)([a-zA-Z][a-zA-Z0-9-]*)((?:[^>\"']|\"[^\"]*\"|'[^']*')*)>", re.S)
ATTR_RE = re.compile(r"""([a-zA-Z_:][-a-zA-Z0-9_:.]*)(\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?""")


def load(p, d=None):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return d


def save(p, obj):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write("\n")


ONLY = None
if "--only" in sys.argv:
    ONLY = set(sys.argv[sys.argv.index("--only") + 1].split(","))


def picked(name):
    return ONLY is None or name in ONLY


def load_dict(lang):
    d = {}
    legacy = os.path.join(ROOT, "i18n", f"{lang}.json")
    if os.path.exists(legacy):
        d.update(load(legacy, {}))
    folder = os.path.join(ROOT, "i18n", "dict", lang)
    if os.path.isdir(folder):
        for f in sorted(os.listdir(folder)):
            if f.endswith(".json"):
                d.update(load(os.path.join(folder, f), {}))
    return d


def dict_file(sources):
    srcs = sorted(sources)
    if srcs == ["data"]:
        return "data.json"
    if len(srcs) == 1:
        return srcs[0] + ".json"
    return "_shared.json"


def norm(s):
    return re.sub(r"\s+", " ", s).strip()


def is_text(s):
    t = re.sub(r"<[^>]+>", " ", s)
    t = re.sub(r"&[a-z]+;|&#\d+;", " ", t)
    letters = re.findall(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ¿¡]", t)
    if len(letters) < 2:
        return False
    if re.fullmatch(r"\s*(https?://\S+|\S+@\S+\.\S+|[\w.-]+\.(png|jpe?g|svg|webp|mp4|pdf|js|css)\S*)\s*", t):
        return False
    return True


# ---------------------------------------------------------------- HTML
def tokens(html):
    pos = 0
    for m in TAG_RE.finditer(html):
        if m.start() > pos:
            yield ("text", html[pos:m.start()], None, None)
        tag = m.group(0)
        if tag.startswith("<!"):
            yield ("other", tag, None, None)
        else:
            name = m.group(2).lower()
            closing = m.group(1) == "/"
            yield ("close" if closing else "open", tag, name, m.group(3))
        pos = m.end()
    if pos < len(html):
        yield ("text", html[pos:], None, None)


def balanced(parts):
    st = []
    for kind, _, name, _a in parts:
        if kind == "open" and name not in VOID and not _.endswith("/>"):
            st.append(name)
        elif kind == "close":
            if not st or st[-1] != name:
                return False
            st.pop()
    return not st


def segment_html(html, on_seg, on_attr):
    """Recorre el HTML; on_seg(texto) devuelve el reemplazo de cada bloque de texto
    (con etiquetas en línea dentro) y on_attr(texto) el de cada atributo traducible."""
    out = []
    run = []
    raw_stack = []
    skip_depth = []  # pila de nombres con translate="no"

    def flush():
        nonlocal run
        if not run:
            return
        parts = run
        run = []
        # recortar etiquetas de cierre al principio y de apertura al final
        lead, trail = [], []
        while parts and parts[0][0] == "close":
            lead.append(parts.pop(0))
        while parts and (parts[-1][0] == "open"):
            trail.insert(0, parts.pop())
        for p in lead:
            out.append(p[1])
        if parts and not balanced(parts):
            # respaldo: texto por texto
            for p in parts:
                if p[0] == "text":
                    out.append(text_node(p[1]))
                else:
                    out.append(attr_fix(p))
        elif parts:
            inner = "".join(p[1] if p[0] == "text" else attr_fix(p) for p in parts)
            m = re.match(r"^(\s*)(.*?)(\s*)$", inner, re.S)
            body = m.group(2)
            if body and is_text(body) and not skip_depth:
                out.append(m.group(1) + on_seg(body) + m.group(3))
            else:
                out.append(inner)
        for p in trail:
            out.append(attr_fix(p))

    def text_node(t):
        m = re.match(r"^(\s*)(.*?)(\s*)$", t, re.S)
        if m.group(2) and is_text(m.group(2)) and not skip_depth:
            return m.group(1) + on_seg(m.group(2)) + m.group(3)
        return t

    def attr_fix(p):
        kind, tag, name, attrs = p
        if kind != "open" or not attrs or skip_depth:
            return tag
        is_meta = name == "meta"
        meta_ok = False
        if is_meta:
            for am in ATTR_RE.finditer(attrs):
                if am.group(1).lower() in ("name", "property") and (am.group(3) or am.group(4) or "") in META_NAMES:
                    meta_ok = True

        def rep(am):
            an = am.group(1).lower()
            val = am.group(3) if am.group(3) is not None else am.group(4)
            if val is None:
                return am.group(0)
            if (an in ATTRS or (meta_ok and an == "content")) and is_text(val):
                q = '"' if am.group(3) is not None else "'"
                return f"{am.group(1)}={q}{on_attr(val)}{q}"
            return am.group(0)

        new_attrs = ATTR_RE.sub(rep, attrs)
        return tag.replace(attrs, new_attrs, 1) if new_attrs != attrs else tag

    for kind, tag, name, attrs in tokens(html):
        if raw_stack:
            if kind == "close" and name == raw_stack[-1]:
                raw_stack.pop()
            if kind == "open" and name in RAW and name == raw_stack[-1]:
                raw_stack.append(name)
            out.append(tag)
            continue
        if kind == "open" and name in RAW:
            flush()
            out.append(attr_fix((kind, tag, name, attrs)))
            if not tag.endswith("/>"):
                raw_stack.append(name)
            continue
        if kind in ("open", "close") and name not in INLINE:
            flush()
            if kind == "open":
                out.append(attr_fix((kind, tag, name, attrs)))
                if attrs and re.search(r'translate\s*=\s*"no"', attrs) and name not in VOID:
                    skip_depth.append(name)
                elif skip_depth and name == skip_depth[-1]:
                    skip_depth.append(name)
            else:
                out.append(tag)
                if skip_depth and name == skip_depth[-1]:
                    skip_depth.pop()
            continue
        if kind == "other":
            flush()
            out.append(tag)
            continue
        run.append((kind, tag, name, attrs))
    flush()
    return "".join(out)


# ---------------------------------------------------------------- JS
def js_strings_full(src):
    res = []
    n = len(src)
    stack = []

    def tpl(i):
        # i justo después de ` o de } que cierra ${
        start = i
        while i < n:
            if src[i] == "\\":
                i += 2
                continue
            if src[i] == "`":
                res.append((start, i, "`"))
                return i + 1
            if src.startswith("${", i):
                res.append((start, i, "`"))
                stack.append(0)
                return i + 2
            i += 1
        res.append((start, n, "`"))
        return n

    i = 0
    prev = ""
    while i < n:
        c = src[i]
        if c in " \t\r":
            i += 1
            continue
        if c == "\n":
            i += 1
            continue
        if src.startswith("//", i):
            j = src.find("\n", i)
            i = n if j < 0 else j
            continue
        if src.startswith("/*", i):
            j = src.find("*/", i + 2)
            i = n if j < 0 else j + 2
            continue
        if c in "\"'":
            j = i + 1
            while j < n and src[j] != c:
                j += 2 if src[j] == "\\" else 1
            res.append((i + 1, j, c))
            i = j + 1
            prev = "a"
            continue
        if c == "`":
            i = tpl(i + 1)
            prev = "a"
            continue
        if c == "{" and stack:
            stack[-1] += 1
        if c == "}" and stack:
            if stack[-1] == 0:
                stack.pop()
                i = tpl(i + 1)
                prev = "a"
                continue
            stack[-1] -= 1
        if c == "/" and (prev == "" or prev in "(,=:[!&|?{};+-*%<>~^"):
            j = i + 1
            in_cls = False
            while j < n:
                if src[j] == "\\":
                    j += 2
                    continue
                if src[j] == "[":
                    in_cls = True
                elif src[j] == "]":
                    in_cls = False
                elif src[j] == "/" and not in_cls:
                    break
                elif src[j] == "\n":
                    break
                j += 1
            i = j + 1
            while i < n and src[i].isalpha():
                i += 1
            prev = "a"
            continue
        m = re.match(r"[A-Za-z0-9_$]+", src[i:i + 64])
        if m:
            w = m.group(0)
            i += len(w)
            prev = "(" if w in ("return", "typeof", "case", "in", "of", "else", "do", "void", "delete") else "a"
            continue
        prev = c
        i += 1
    return res


def js_human(s):
    """¿Es un literal de JS que parece texto para personas?"""
    t = s.strip()
    if not is_text(t):
        return False
    if "<" in t or ">" in t:
        return True  # HTML: se segmenta aparte
    if re.search(r"[=\[\]{};]|__|--|^\(|^[a-z]+[A-Z]|\.(png|jpe?g|svg|mp4|webp|js|css|json)\b|^/(api|content|linen|comprar|comparar|propiedad|agendar|residencia|empresa)", t):
        return False
    if "_" in t or re.fullmatch(r"[A-Z]{2,}", t) or re.fullmatch(r"[A-Za-z]+/[A-Za-z_/]+", t):
        return False
    if re.fullmatch(r"[a-z0-9.:-]+", t) or re.fullmatch(r"[a-z]{2}-[A-Z]{2}", t) or t[0] in "#.":
        return False
    return True


def code_like(t):
    t = re.sub(r"<[^>]*>", "", t)
    return bool(re.search(r'="|^"|">|^\s*>|=\s*$|\(\s*$', t))


def process_js(src, on_seg, skip, force=()):
    out = []
    last = 0
    for a, b, q in js_strings_full(src):
        s = src[a:b]
        out.append(src[last:a])
        last = b
        if s in force:
            m = re.match(r"^(\s*)(.*?)(\s*)$", s, re.S)
            out.append(m.group(1) + on_seg(m.group(2), q) + m.group(3))
            continue
        if not js_human(s) or norm(s) in skip:
            out.append(s)
            continue
        if "<" in s or ">" in s:
            # HTML dentro de un string: puede empezar o acabar a mitad de etiqueta
            pre, mid, suf = "", s, ""
            i_lt, i_gt = mid.find("<"), mid.find(">")
            if i_gt != -1 and (i_lt == -1 or i_gt < i_lt):
                pre, mid = mid[:i_gt + 1], mid[i_gt + 1:]
            j_lt, j_gt = mid.rfind("<"), mid.rfind(">")
            if j_lt != -1 and j_lt > j_gt:
                mid, suf = mid[:j_lt], mid[j_lt:]

            def seg(t, q=q):
                if norm(t) in skip or code_like(t):
                    return t
                return on_seg(t, q)
            out.append(pre + segment_html(mid, seg, seg) + suf)
        else:
            m = re.match(r"^(\s*)(.*?)(\s*)$", s, re.S)
            out.append(m.group(1) + on_seg(m.group(2), q) + m.group(3))
    out.append(src[last:])
    return "".join(out)


def inline_scripts(html, on_seg, skip, force=()):
    """Traduce los textos de los <script> sin src dentro de la página."""
    def rep(m):
        if "src=" in m.group(1) or "json" in m.group(1):
            return m.group(0)
        return m.group(1) + process_js(m.group(2), on_seg, skip, force) + "</script>"
    return re.sub(r"(<script\b[^>]*>)(.*?)</script>", rep, html, flags=re.S)


# ---------------------------------------------------------------- comandos
def cfg():
    c = load(CFG_PATH)
    if not c:
        sys.exit("Falta i18n/config.json")
    return c


def collect():
    c = cfg()
    skip = set(load(os.path.join(ROOT, "i18n", "js-skip.json"), []))
    segs = {}

    def add(where):
        def f(t, q=None):
            k = norm(t)
            segs.setdefault(k, set()).add(where)
            return t
        return f

    for p in c["pages"]:
        if not picked(p):
            continue
        with open(os.path.join(ROOT, p), encoding="utf-8") as fh:
            h = fh.read()
        segment_html(h, add(p), add(p))
        inline_scripts(h, add(p), skip, set(c.get("js_force", [])))
    for j in c["scripts"]:
        if not picked(j):
            continue
        with open(os.path.join(ROOT, j), encoding="utf-8") as fh:
            s = fh.read()
        process_js(s, add(j), skip, set(c.get("js_force", [])))
    for k in c.get("data", []):
        segs.setdefault(norm(k), set()).add("data")
    return segs


def cmd_extract():
    c = cfg()
    segs = collect()
    save(os.path.join(ROOT, "i18n", "es-segments.json"), {k: sorted(v) for k, v in segs.items()})
    for lang in c["langs"]:
        d = load_dict(lang)
        miss = {k: sorted(v) for k, v in segs.items() if k not in d}
        save(os.path.join(ROOT, "i18n", f"missing-{lang}.json"), miss)
        unused = [k for k in d if k not in segs]
        print(f"{lang}: {len(segs)} textos, faltan {len(miss)}, sin uso {len(unused)}")


def lang_prefix_links(html, lang, slugs):
    pat = "|".join(re.escape(s) for s in sorted(slugs, key=len, reverse=True))
    # enlaces internos /pagina
    html = re.sub(r'((?:href|action)=")/(%s)(?=["?#/])' % pat, lambda m: f'{m.group(1)}/{lang}/{m.group(2)}', html)
    html = re.sub(r'((?:href)=")/(?=["#?])', lambda m: f'{m.group(1)}/{lang}/', html)
    return html


def assets_absolute(html, lang, scripts):
    def rep(m):
        attr, url = m.group(1), m.group(2)
        if re.match(r"^(https?:|//|/|#|mailto:|tel:|data:|javascript:)", url) or not url:
            return m.group(0)
        base = url.split("?")[0]
        if base in scripts:
            return f'{attr}="/{lang}/{url}"'
        return f'{attr}="/{url}"'
    html = re.sub(r'\b(src|href)="([^"]*)"', rep, html)
    return re.sub(r'(<meta[^>]+content=")(?!https?:|/)([\w.-]+\.(?:jpg|jpeg|png|webp))"', lambda m: f'{m.group(1)}/{m.group(2)}"', html)


def cmd_build():
    c = cfg()
    skip = set(load(os.path.join(ROOT, "i18n", "js-skip.json"), []))
    langs = c["langs"]
    slugs = c["slugs"]
    pending = {}
    names = c["names"]
    for lang in langs:
        d = load_dict(lang)
        miss = set()

        def tr(t, q=None, d=d, miss=miss):
            k = norm(t)
            v = d.get(k)
            if v is None:
                miss.add(k)
                return t
            if q in ("'", '"'):
                v = v.replace("\\", "\\\\").replace(q, "\\" + q)
            elif q == "`":
                v = v.replace("`", "\\`").replace("${", "\\${")
            return v

        outdir = os.path.join(ROOT, lang)
        os.makedirs(outdir, exist_ok=True)
        for p in c["pages"]:
            if not picked(p):
                continue
            with open(os.path.join(ROOT, p), encoding="utf-8") as fh:
                h = fh.read()
            h2 = segment_html(h, tr, tr)
            h2 = inline_scripts(h2, tr, skip, set(c.get("js_force", [])))
            h2 = re.sub(r'<html lang="[^"]*"', f'<html lang="{lang}"', h2, count=1)
            h2 = assets_absolute(h2, lang, c["scripts"])
            h2 = lang_prefix_links(h2, lang, slugs)
            # pestaña Blog: al blog de su idioma (las noticias las genera blog/_generador/blog.py)
            h2 = re.sub(r'href="/blog(?=["#?])', f'href="/{lang}/blog', h2)
            h2 = add_alternates(h2, p, langs, c, lang)
            h2 = switcher(h2, p, lang, c)
            h2 = h2.replace("<head>", f'<head>\n<script>window.EREAL_LANG="{lang}";</script>', 1)
            h2 = h2.replace("</body>", f'<script src="/{lang}/i18n-data.js?v=3"></script>\n</body>', 1)
            with open(os.path.join(outdir, p), "w", encoding="utf-8") as fh:
                fh.write(h2)
        for j in c["scripts"]:
            if not picked(j):
                continue
            with open(os.path.join(ROOT, j), encoding="utf-8") as fh:
                s = fh.read()
            s2 = process_js(s, tr, skip, set(c.get("js_force", [])))
            loc = c["locales"][lang]
            s2 = s2.replace('"es-ES"', f'"{loc}"').replace('toLocaleUpperCase("es")', f'toLocaleUpperCase("{lang}")')
            pat = "|".join(re.escape(x) for x in sorted(slugs, key=len, reverse=True))
            s2 = re.sub(r'(["\'`])/(%s)(?=[?"\'`#/])' % pat, lambda m: f"{m.group(1)}/{lang}/{m.group(2)}", s2)
            s2 = re.sub(r'(href=\\?["\'])/(%s)(?=[?"\'#/\\])' % pat, lambda m: f"{m.group(1)}/{lang}/{m.group(2)}", s2)
            with open(os.path.join(outdir, j), "w", encoding="utf-8") as fh:
                fh.write(s2)
        # traducción en pantalla de los valores que vienen de la intranet (estado, tipo, Sí/No...)
        data = {k: tr(k) for k in c.get("data", [])}
        data = {k: v for k, v in data.items() if v != k}
        # textos de los proyectos (títulos, resúmenes, amenities...): los mismos que usa el servidor en las fichas
        data.update(load(os.path.join(ROOT, "api", "_proyectos", f"{lang}.json"), {}))
        with open(os.path.join(outdir, "i18n-data.js?v=3"), "w", encoding="utf-8") as fh:
            fh.write(DATA_JS.replace("__DICT__", json.dumps(data, ensure_ascii=False)))
        pending[lang] = sorted(miss)
    # páginas en español: hreflang y selector
    for p in c["pages"]:
        if not picked(p):
            continue
        path = os.path.join(ROOT, p)
        with open(path, encoding="utf-8") as fh:
            h = fh.read()
        h2 = add_alternates(h, p, langs, c)
        h2 = switcher(h2, p, "es", c)
        if h2 != h:
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(h2)
    for lang, m in pending.items():
        print(f"{lang}: {len(m)} textos sin traducir" + (" -> " + " | ".join(m[:5]) if m else ""))


DATA_JS = r"""/* Generado por i18n.py: traduce en pantalla los valores de la intranet. No editar. */
(function () {
  var D = __DICT__;
  var L = window.EREAL_LANG, A = { en: " to ", de: " bis ", fr: " à " }[L] || " a ";
  function de(k) { return Object.prototype.hasOwnProperty.call(D, k) ? D[k] : null; }
  function tr(k) {
    var v = de(k); if (v) return v;
    if (/^[\d.,]+ a [\d.,]+( (m²|US\$).*)?$/.test(k)) { k = k.replace(" a ", A); return L === "en" ? k.replace(/(\d),(\d)/g, "$1.$2") : k; }
    if (/\n\s*\n/.test(k)) return k.split(/\n\s*\n/).map(function (x) { return de(x.trim()); }).filter(Boolean).join("\n\n") || k;
    var q = k.match(/^(📍 ?)?Qué hay cerca( \(\d+\))?$/);
    if (q) return (q[1] || "") + ({ en: "What's nearby", ca: "Què hi ha a prop", pt: "O que há por perto", de: "Was in der Nähe ist", fr: "À proximité" }[L] || "Qué hay cerca") + (q[2] || "");
    var c = k.lastIndexOf(" · ");
    if (c > 0) return (de(k.slice(0, c)) || k.slice(0, c).split(" · ").map(function (x) { return de(x) || x; }).join(" · ")) + " · " + (de(k.slice(c + 3)) || k.slice(c + 3));
    var i = k.lastIndexOf(" En Asunción solo"), a = i > 0 && de(k.slice(0, i)), b = i > 0 && de(k.slice(i + 1));
    return a && b ? a + " " + b : k;
  }
  function fix(root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(function (t) {
      var raw = t.nodeValue, k = raw.trim();
      var v = k && tr(k);
      if (v && v !== k) t.nodeValue = raw.replace(k, function () { return v; });
    });
  }
  function start() {
    fix(document.body);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        m.addedNodes.forEach(function (x) { if (x.nodeType === 1) fix(x); else if (x.nodeType === 3 && x.parentNode) fix(x.parentNode); });
      });
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
"""


def page_url(p, lang):
    slug = "" if p == "index.html" else p[:-5]
    if lang == "es":
        return "/" + slug
    return f"/{lang}/" + slug


EMPRESA = {"@type": "RealEstateAgent", "@id": "https://www.erealpy.com/#empresa", "name": "EReal PY", "url": "https://www.erealpy.com/",
           "logo": "https://www.erealpy.com/apple-touch-icon.png", "image": "https://www.erealpy.com/og.jpg", "email": "info@erealpy.com", "telephone": "+595972900835",
           "address": {"@type": "PostalAddress", "streetAddress": "Calle Víctor Haedo 3430", "postalCode": "001402", "addressLocality": "Asunción", "addressCountry": "PY"},
           "areaServed": ["Asunción", "Gran Asunción", "Encarnación", "Ciudad del Este", "Paraguay"],
           "founder": {"@type": "Person", "@id": "https://www.erealpy.com/#eduardo-castilla", "name": "Eduardo Castilla López", "jobTitle": "CEO", "url": "https://www.erealpy.com/sobre-ereal-py"},
           "sameAs": ["https://www.instagram.com/erealpy/", "https://www.youtube.com/@ERealPY", "https://t.me/erealpy"]}


def datos_ld(h, p, lang):
    """Datos para buscadores: la empresa (portada y Sobre) y las preguntas que ya se ven en la página."""
    out = []
    if p in ("index.html", "sobre-ereal-py.html"):
        d = re.search(r'<meta name="description" content="([^"]*)"', h)
        out.append({"@context": "https://schema.org", **EMPRESA, **({"description": html_mod.unescape(d.group(1))} if d else {})})
    limpio = lambda t: norm(html_mod.unescape(re.sub(r"<[^>]+>", "", t)))
    qs = [(limpio(q), limpio(r)) for q, r in re.findall(r"<details[^>]*>\s*<summary[^>]*>(.*?)</summary>(.*?)</details>", h, re.S)] if 'class="svFaq"' in h else []
    qs = [(q, r) for q, r in qs if q.endswith("?") and r]
    if qs:
        out.append({"@context": "https://schema.org", "@type": "FAQPage", "inLanguage": lang,
                    "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": r}} for q, r in qs]})
    return ['<script type="application/ld+json" data-i18n>' + json.dumps(o, ensure_ascii=False).replace("<", "\\u003c") + "</script>" for o in out]


def add_alternates(h, p, langs, c, lang="es"):
    h = re.sub(r'\n?<link rel="(?:alternate" hreflang="[^"]*|canonical)" href="[^"]*" data-i18n>', "", h)
    h = re.sub(r'\n?<script type="application/ld\+json" data-i18n>.*?</script>', "", h, flags=re.S)
    h = re.sub(r'\n?<meta property="og:[^>]*>', "", h)
    base = c["site"]
    yo = base + page_url(p, lang)
    t = re.search(r"<title>(.*?)</title>", h, re.S).group(1).strip()
    d = re.search(r'<meta name="description" content="([^"]*)"', h)
    og = [("type", "website"), ("site_name", "EReal PY"), ("title", t.replace('"', "&quot;")), ("description", d.group(1) if d else ""), ("url", yo), ("image", base + "/og.jpg")]
    tags = [f'<link rel="canonical" href="{yo}" data-i18n>'] if p != "propiedad.html" else ['<meta name="robots" content="noindex">'] * ('name="robots"' not in h)
    tags += [f'<meta property="og:{k}" content="{v}">' for k, v in og]
    tags.append(f'<link rel="alternate" hreflang="es" href="{base}{page_url(p, "es")}" data-i18n>')
    tags += [f'<link rel="alternate" hreflang="{l}" href="{base}{page_url(p, l)}" data-i18n>' for l in langs]
    tags.append(f'<link rel="alternate" hreflang="x-default" href="{base}{page_url(p, "es")}" data-i18n>')
    tags += datos_ld(h, p, lang)
    return h.replace("</head>", "\n".join(tags) + "\n</head>", 1)


def switcher(h, p, lang, c):
    order = ["es"] + c["langs"]
    items = []
    for l in order:
        lab = l.upper()
        if l == lang:
            items.append(f'<b>{lab}</b>')
        else:
            items.append(f'<a href="{page_url(p, l)}" hreflang="{l}" lang="{l}" title="{c["names"][l]}" data-lang-link>{lab}</a>')
    new = '<span class="langs" translate="no">' + "".join(items) + "</span>"
    h = re.sub(r'<span class="langs"[^>]*>.*?</span>(?=\s*</div>)', new, h, count=0, flags=re.S)
    # selector también dentro del menú del móvil
    h = re.sub(r'<div class="nav__langs"[^>]*>.*?</div>', "", h, flags=re.S)
    mob = '<div class="nav__langs" translate="no">' + "".join(items) + "</div>"
    return re.sub(r'(<nav class="nav" id="nav">.*?)(</nav>)', lambda m: m.group(1) + mob + m.group(2), h, count=1, flags=re.S)


def cmd_check():
    c = cfg()
    segs = collect()
    for lang in c["langs"]:
        d = load_dict(lang)
        print(lang, "faltan", sum(1 for k in segs if k not in d), "de", len(segs))


def cmd_split():
    """Reparte todos los diccionarios en i18n/dict/<idioma>/<origen>.json (necesita todas las páginas)."""
    if ONLY is not None:
        sys.exit("split necesita la web completa (sin --only)")
    c = cfg()
    segs = collect()
    for lang in c["langs"]:
        d = load_dict(lang)
        files = {}
        for k, v in d.items():
            if k in segs:
                files.setdefault(dict_file(segs[k]), {})[k] = v
        folder = os.path.join(ROOT, "i18n", "dict", lang)
        if os.path.isdir(folder):
            for f in os.listdir(folder):
                os.remove(os.path.join(folder, f))
        for f, part in files.items():
            save(os.path.join(folder, f), part)
        legacy = os.path.join(ROOT, "i18n", f"{lang}.json")
        if os.path.exists(legacy):
            os.remove(legacy)
        print(lang, len(files), "archivos")


def cmd_add():
    """python3 i18n/i18n.py add <idioma> <archivo.json> [--only ...]: guarda traducciones nuevas.
    Cada texto va al archivo de la página donde aparece (o a _shared.json si sale en varias)."""
    lang, path = sys.argv[2], sys.argv[3]
    new = load(path, {})
    segs = collect()
    tag = re.compile(r"<[^>]+>")
    folder = os.path.join(ROOT, "i18n", "dict", lang)
    current = {}
    for k, v in new.items():
        k = norm(k)
        if sorted(tag.findall(k)) != sorted(tag.findall(v)):
            print("AVISO etiquetas distintas:", k[:80])
        f = dict_file(segs.get(k, {"_shared"}))
        # si el texto ya estaba guardado en otro archivo, se actualiza allí
        for g in (os.listdir(folder) if os.path.isdir(folder) else []):
            if k in load(os.path.join(folder, g), {}):
                f = g
        current.setdefault(f, load(os.path.join(folder, f), {}))[k] = v
    for f, part in current.items():
        save(os.path.join(folder, f), part)
        print(lang, f, len(part), "textos")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "check"
    {"extract": cmd_extract, "build": cmd_build, "check": cmd_check, "split": cmd_split, "add": cmd_add}[cmd]()
