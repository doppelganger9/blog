<script lang="ts">
  import { onMount } from 'svelte';

  // The <qr-code> custom element comes from another project of mine, made with StencilJS:
  // https://github.com/doppelganger9/stencil-qrcode-component. Its build is copied in
  // static/vendor/stencil-qrcode-component (QR-3), so this page depends on no other site.
  const COMPONENT = '/vendor/stencil-qrcode-component/stqrcmp.esm.js';
  const SIZES = [256, 512, 1024, 2048];

  let contents = $state('https://lacourt.dev');
  let errorCorrection = $state('M');
  let pngSize = $state(1024);
  let ready = $state(false);
  let qr: HTMLElement | undefined = $state();

  onMount(async () => {
    await import(/* @vite-ignore */ COMPONENT);
    await customElements.whenDefined('qr-code');
    ready = true;
  });

  /** The SVG drawn by the component (in its shadow DOM), as a standalone file. */
  function svgMarkup(): string | undefined {
    const svg = qr?.shadowRoot?.querySelector('svg');
    if (!svg) return undefined;
    const copy = svg.cloneNode(true) as SVGSVGElement;
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    return new XMLSerializer().serializeToString(copy);
  }

  function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadSvg() {
    const svg = svgMarkup();
    if (svg) download(new Blob([svg], { type: 'image/svg+xml' }), 'qr-code.svg');
  }

  async function downloadPng() {
    const svg = svgMarkup();
    if (!svg) return;
    const image = new Image();
    image.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: pngSize, height: pngSize });
    const context = canvas.getContext('2d')!;
    context.imageSmoothingEnabled = false; // crisp modules
    context.drawImage(image, 0, 0, pngSize, pngSize);
    URL.revokeObjectURL(image.src);
    canvas.toBlob((blob) => blob && download(blob, `qr-code-${pngSize}.png`), 'image/png');
  }

  // print only the QR code: a class on <html> during the print, removed afterwards, so the print
  // styles never apply to the other pages of the site
  function print() {
    document.documentElement.classList.add('print-qr-code');
    addEventListener('afterprint', () => document.documentElement.classList.remove('print-qr-code'), { once: true });
    window.print();
  }
</script>

<h1>QR code generator</h1>
<p>
  Type a text or a link: the QR code is drawn in your browser, nothing is sent anywhere. It is a static QR code,
  without tracking nor expiry, unlike the « dynamic » QR codes of many online services, which go through their servers.
</p>

<div class="settings">
  <label for="qr-content">Contents</label>
  <textarea id="qr-content" rows="3" bind:value={contents}></textarea>
  <label for="qr-ecl">Error correction</label>
  <select id="qr-ecl" bind:value={errorCorrection}>
    <option value="L">L — 7 % (smallest)</option>
    <option value="M">M — 15 %</option>
    <option value="Q">Q — 25 %</option>
    <option value="H">H — 30 % (sturdiest)</option>
  </select>
</div>

<div class="print-area">
  <qr-code bind:this={qr} contents={contents} error-correction-level={errorCorrection} output-mode="SVG"></qr-code>
</div>

<div class="actions">
  <button onclick={downloadSvg} disabled={!ready || !contents}>Download SVG</button>
  <span class="png">
    <button onclick={downloadPng} disabled={!ready || !contents}>Download PNG</button>
    <select aria-label="PNG size" bind:value={pngSize}>
      {#each SIZES as size}<option value={size}>{size} px</option>{/each}
    </select>
  </span>
  <button onclick={print} disabled={!ready || !contents}>Print</button>
</div>

<p class="about">
  The <code>&lt;qr-code&gt;</code> element is a <a href="https://developer.mozilla.org/docs/Web/API/Web_components">web component</a>
  from another project of mine, <a href="https://github.com/doppelganger9/stencil-qrcode-component">stencil-qrcode-component</a>,
  made with StencilJS and integrated in this page as is (the story is in <a href="/2023/01/21">this post</a>).
  QR codes follow the ISO/IEC 18004 standard; the SVG is the sharpest file to print at any size.
</p>

<style>
  .settings { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 0.5rem 1rem; align-items: center; }
  textarea { width: 100%; box-sizing: border-box; font-size: 1rem; padding: 0.4rem; }
  .print-area { display: flex; justify-content: center; margin: 1.5rem 0; }
  qr-code { display: block; width: min(320px, 80vw); height: min(320px, 80vw); }
  .actions { display: flex; flex-wrap: wrap; gap: 0.6rem; justify-content: center; align-items: center; }
  .png { display: inline-flex; gap: 0.3rem; align-items: center; }
  button { padding: 0.5rem 0.9rem; font-size: 1rem; }
  .about { font-size: 0.9rem; margin-top: 2rem; }

  @media print {
    :global(html.print-qr-code body *) { visibility: hidden; }
    :global(html.print-qr-code) .print-area,
    :global(html.print-qr-code) .print-area * { visibility: visible; }
    :global(html.print-qr-code) .print-area { position: fixed; inset: 0; align-items: center; margin: 0; }
    :global(html.print-qr-code) qr-code { width: 12cm; height: 12cm; }
  }
</style>
