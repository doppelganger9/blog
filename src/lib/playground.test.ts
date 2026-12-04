import { readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HUB_LANG, PLAYGROUND_TOOLS, crawlerRules, findTool, hubSections, playgroundLang, toolForPath, toolTitle } from './playground.ts';

const ROUTES = 'src/routes/playground';
const routeSlugs = readdirSync(ROUTES).filter((entry) => statSync(`${ROUTES}/${entry}`).isDirectory());

describe('PLAYGROUND_TOOLS', () => {
  it('has exactly one entry per route of src/routes/playground', () => {
    expect(PLAYGROUND_TOOLS.map((t) => t.slug).sort()).toEqual([...routeSlugs].sort());
  });
  it('gives every tool a known language and section', () => {
    for (const tool of PLAYGROUND_TOOLS) {
      expect(['en', 'fr'], `${tool.slug} lang`).toContain(tool.lang);
      expect(['tools', 'lab'], `${tool.slug} section`).toContain(tool.section);
    }
  });
  it('gives every tool a name and a description in English and French', () => {
    for (const tool of PLAYGROUND_TOOLS) {
      for (const lang of ['en', 'fr'] as const) {
        expect(tool.name[lang], `${tool.slug} name.${lang}`).toMatch(/\S/);
        expect(tool.description[lang].length, `${tool.slug} description.${lang}`).toBeGreaterThan(20);
      }
    }
  });
});

describe('toolForPath', () => {
  it('finds the tool of a playground page, with or without trailing slash or extension', () => {
    expect(toolForPath('/playground/jwt')?.slug).toBe('jwt');
    expect(toolForPath('/playground/jwt/')?.slug).toBe('jwt');
    expect(toolForPath('/playground/jwt.html')?.slug).toBe('jwt');
  });
  it('finds nothing outside the playground or for an unknown tool', () => {
    expect(toolForPath('/2019/06/16')).toBeUndefined();
    expect(toolForPath('/playground')).toBeUndefined();
    expect(toolForPath('/playground/nope')).toBeUndefined();
    expect(toolForPath('/other/playground/jwt')).toBeUndefined();
  });
});

describe('toolTitle', () => {
  it('names the tool in its own language, then the site', () => {
    expect(toolTitle(findTool('au-hasard')!)).toBe('Tirage au sort · Playground · lacourt.dev');
    expect(toolTitle(findTool('jwt')!)).toBe('JWT decoder · Playground · lacourt.dev');
  });
});

describe('playgroundLang', () => {
  it('is the language of the hub on /playground, the tool’s on a tool page', () => {
    expect(playgroundLang('/playground')).toBe(HUB_LANG);
    expect(playgroundLang('/playground/')).toBe(HUB_LANG);
    expect(playgroundLang('/playground/jwt')).toBe('en');
    expect(playgroundLang('/playground/au-hasard')).toBe('fr');
  });
  it('is undefined elsewhere', () => {
    expect(playgroundLang('/')).toBeUndefined();
    expect(playgroundLang('/playgrounds')).toBeUndefined();
    expect(playgroundLang('/x/playground')).toBeUndefined();
  });
});

describe('hubSections', () => {
  const sections = hubSections();
  it('lists the tools, then the lab', () => {
    expect(sections.map((s) => s.id)).toEqual(['tools', 'lab']);
    expect(sections[0].tools.map((t) => t.slug)).toContain('jwt');
    for (const section of sections) expect(section.tools.every((t) => t.section === section.id)).toBe(true);
  });
  it('lists every tool once, except the hidden ones', () => {
    const listed = sections.flatMap((s) => s.tools.map((t) => t.slug));
    expect(listed).not.toContain('simple-module-example');
    expect(new Set(listed).size).toBe(listed.length);
    expect(listed.length).toBe(PLAYGROUND_TOOLS.filter((t) => !t.hidden).length);
  });
  it('sorts each section by name, ignoring case and accents', () => {
    for (const section of hubSections('fr')) {
      const names = section.tools.map((t) => t.name.fr);
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' })));
    }
    const lab = hubSections('en')[1].tools.map((t) => t.name.en);
    expect(lab).toEqual([...lab].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })));
    expect(hubSections('fr')[1].tools.map((t) => t.name.fr)).not.toEqual(hubSections('en')[1].tools.map((t) => t.name.fr));
  });
  it('plays with the puns of the names, and explains them', () => {
    for (const slug of ['time-boxing', 'poupoulse', 'tabasse', 'typing-train']) {
      for (const lang of ['en', 'fr'] as const) {
        expect(findTool(slug)?.tagline?.[lang], `${slug} tagline.${lang}`).toMatch(/\S/);
        expect(findTool(slug)?.why?.[lang], `${slug} why.${lang}`).toMatch(/\S/);
      }
    }
  });
});

describe('crawlerRules', () => {
  const rules = crawlerRules();
  it('lets crawlers in the hub and the polished tools only', () => {
    expect(rules.sitemap).toEqual(['playground/', ...hubSections()[0].tools.map((t) => `playground/${t.slug}`)]);
    expect(rules.sitemap).toContain('playground/jwt');
    expect(rules.sitemap).not.toContain('playground/accords');
  });
  it('keeps them out of the lab experiments and the hidden pages', () => {
    expect(rules.disallow).toContain('/playground/accords');
    expect(rules.disallow).toContain('/playground/simple-module-example');
    expect(rules.disallow).not.toContain('/playground/jwt');
    expect(rules.disallow).toHaveLength(PLAYGROUND_TOOLS.filter((t) => t.section === 'lab').length);
  });
});
