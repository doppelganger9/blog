// Markdown to HTML for the Markdown editor (/playground/md), with marked: heading anchors,
// PlantUML diagrams, external links in a new tab. Kept out of the component to be unit-tested.
import { Marked, type Tokens } from 'marked';
import { encode as encodePlantUml } from 'plantuml-encoder';

const PLANTUML_SERVER = 'https://www.plantuml.com/plantuml/svg/';
export const PLANTUML_NOTICE = 'Ce diagramme est dessiné par plantuml.com : son texte y est envoyé.';

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** GitHub-like anchor of a heading text: lower case, accents and punctuation dropped, dashes for spaces. */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

const stripTags = (html: string) => html.replace(/<[^>]*>/g, '');

/**
 * A Markdown renderer. Each call renders a whole document: the anchors of the headings
 * (`id`, unique within the document) do not change from one render to the next.
 */
export function createMarkdownRenderer(): (markdown: string) => string {
  const marked = new Marked({ gfm: true });
  let usedIds = new Map<string, number>();

  marked.use({
    hooks: {
      preprocess(markdown: string) {
        usedIds = new Map();
        return markdown;
      },
    },
    renderer: {
      code({ text, lang, escaped }: Tokens.Code) {
        const language = (lang ?? '').split(/\s/)[0];
        if (language === 'plantuml') {
          const url = `${PLANTUML_SERVER}${encodePlantUml(text)}`;
          return `<figure class="plantuml"><img src="${url}" alt="Diagramme PlantUML" title="${escapeHtml(PLANTUML_NOTICE)}" loading="lazy"><figcaption>Dessiné par plantuml.com</figcaption></figure>\n`;
        }
        const code = escaped ? text : escapeHtml(text);
        const cls = language ? ` class="language-${escapeHtml(language)}"` : '';
        return `<pre><code${cls}>${code}</code></pre>\n`;
      },
      link({ href, title, tokens }: Tokens.Link) {
        const text = this.parser.parseInline(tokens);
        const external = !href.startsWith('/') && !href.startsWith('#');
        const attributes = [
          `href="${escapeHtml(href)}"`,
          'class="text-link"',
          ...(external ? ['target="_blank"', 'rel="noopener"'] : []),
          ...(title ? [`title="${escapeHtml(title)}"`] : []),
        ];
        return `<a ${attributes.join(' ')}>${text}</a>`;
      },
      heading({ tokens, depth }: Tokens.Heading) {
        const html = this.parser.parseInline(tokens);
        const base = slugify(stripTags(html)) || 'titre';
        const count = usedIds.get(base) ?? 0;
        usedIds.set(base, count + 1);
        const id = count ? `${base}-${count + 1}` : base;
        return `<h${depth} id="${id}"><a aria-hidden="true" tabindex="-1" href="#${id}" class="heading-anchor"><span class="icon icon-link"></span></a>${html}</h${depth}>\n`;
      },
    },
  });

  return (markdown: string) => marked.parse(markdown, { async: false }) as string;
}
