import { readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PLAYGROUND_TOOLS, findTool, toolForPath, toolTitle } from './playground.ts';

const ROUTES = 'src/routes/playground';
const routeSlugs = readdirSync(ROUTES).filter((entry) => statSync(`${ROUTES}/${entry}`).isDirectory());

describe('PLAYGROUND_TOOLS', () => {
  it('has exactly one entry per route of src/routes/playground', () => {
    expect(PLAYGROUND_TOOLS.map((t) => t.slug).sort()).toEqual([...routeSlugs].sort());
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
