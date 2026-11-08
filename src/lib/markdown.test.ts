import { describe, expect, it } from 'vitest';
import { PLANTUML_NOTICE, createMarkdownRenderer, escapeHtml, slugify } from './markdown.ts';

describe('slugify', () => {
  it('makes GitHub-like anchors: lower case, no accents nor punctuation, dashes', () => {
    expect(slugify('Diagramme de Classe')).toBe('diagramme-de-classe');
    expect(slugify("Notice d'utilisation")).toBe('notice-dutilisation');
    expect(slugify('Sous-titre alternatif 🐓')).toBe('sous-titre-alternatif');
    expect(slugify('  Éléments   à  voir !  ')).toBe('elements-a-voir');
    expect(slugify('a -- b')).toBe('a-b');
  });
});

describe('escapeHtml', () => {
  it('escapes the characters that matter in HTML text and attributes', () => {
    expect(escapeHtml(`<b class="x">'&'</b>`)).toBe('&lt;b class=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/b&gt;');
  });
});

describe('createMarkdownRenderer', () => {
  it('gives headings anchors from their text, stable from one render to the next (MD-1, MD-2)', () => {
    const render = createMarkdownRenderer();
    const doc = '# Diagramme de Classe\n\nNotice\n------\n\n## Sous-titre **gras** 🐓';
    const first = render(doc);
    expect(first).toContain('<h1 id="diagramme-de-classe">');
    expect(first).toContain('<h2 id="notice">');
    expect(first).toContain('<h2 id="sous-titre-gras">');
    expect(render(doc)).toBe(first);
    expect(render(doc + '\n\nx')).toContain('<h1 id="diagramme-de-classe">');
  });
  it('numbers the anchors of headings with the same text', () => {
    const html = createMarkdownRenderer()('# A\n\n# A\n\n# A');
    expect(html).toContain('id="a"');
    expect(html).toContain('id="a-2"');
    expect(html).toContain('id="a-3"');
  });
  it('escapes the HTML of code blocks instead of running it (MD-3)', () => {
    const html = createMarkdownRenderer()('```html\n<b id="inj">bold?</b>\n```');
    expect(html).toContain('<pre><code class="language-html">&lt;b id=&quot;inj&quot;&gt;bold?&lt;/b&gt;</code></pre>');
    expect(html).not.toContain('<b id="inj">');
  });
  it('keeps the formatting of link texts and escapes their title (MD-4)', () => {
    const html = createMarkdownRenderer()('[**gras** et texte](https://x.y "a \\"b\\"")');
    expect(html).toContain('<strong>gras</strong> et texte</a>');
    expect(html).toContain('title="a &quot;b&quot;"');
  });
  it('opens external links in a new tab, internal ones in place', () => {
    const render = createMarkdownRenderer();
    expect(render('[x](https://lacourt.dev)')).toContain('target="_blank" rel="noopener"');
    expect(render('[x](/privacy-policy)')).not.toContain('target=');
    expect(render('[x](#a)')).not.toContain('target=');
  });
  it('draws PlantUML blocks with plantuml.com and says so (MD-17)', () => {
    const html = createMarkdownRenderer()('```plantuml\n@startuml\nA -> B\n@enduml\n```');
    expect(html).toMatch(/<img src="https:\/\/www\.plantuml\.com\/plantuml\/svg\/[\w-]+"/);
    expect(html).toContain(`title="${PLANTUML_NOTICE}"`);
    expect(html).toContain('<figcaption>Dessiné par plantuml.com</figcaption>');
  });
  it('renders GitHub-flavoured tables and task lists', () => {
    const html = createMarkdownRenderer()('| a | b |\n| - | - |\n| 1 | 2 |\n\n- [x] fait');
    expect(html).toContain('<table>');
    expect(html).toContain('type="checkbox"');
  });
});
