import { crawlerRules } from '#lib/playground.ts';

export const prerender = true;

// The playground's hub and polished tools are indexed, its lab experiments are not (src/lib/playground.ts).
export function GET() {
  const disallow = [...crawlerRules().disallow, '/future/', '/alternate-reality/', '/hidden-links/', '/vdi/'];
  const body = ['User-agent: *', ...disallow.map((path) => `Disallow: ${path}`), 'Sitemap: https://lacourt.dev/sitemap.xml', ''].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
