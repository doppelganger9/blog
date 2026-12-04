<script>
  import ArticleFooter from "#lib/components/ArticleFooter.svelte";
  import Separator from "#lib/components/Separator.svelte";
  import TitleBar from "#lib/components/TitleBar.svelte";
  import URIComponentsTool from "#lib/components/URIComponentsTool.svelte";
  import Base64Tool from "#lib/components/Base64Tool.svelte";
  import JSONFormatter from "#lib/components/JSONFormatter.svelte";
</script>

<TitleBar level='h3' />

<h1 data-cy='blog-post-heading'>Developer Tools</h1>

<div data-cy='blog-post-content' class='content'>
  <p class="trust">
    Everything runs in this page: what you type is neither sent nor stored. Check it in the Network tab of your
    browser's developer tools, or read <a href="https://github.com/doppelganger9/blog/tree/main/src/lib">the source code</a>
    (<code>urlEncoding.ts</code>, <code>base64.ts</code>).
  </p>
  
  <div>
    <h3>Encode/Decode URI Components</h3>
    <URIComponentsTool />
  </div>

  <div>
    <h3>Encode/Decode Base64</h3>
    <Base64Tool />
  </div>

  <div>
    <h3>Pretty-print 💅 JSON data</h3>
    <JSONFormatter />
  </div>

  <section class="references">
    <h3>Specifications</h3>
    <ul>
      <li><a href="https://www.rfc-editor.org/rfc/rfc3986#section-2">RFC 3986 §2</a>, percent-encoding in URIs: reserved and unreserved characters, UTF-8 bytes (§2.5).</li>
      <li><a href="https://url.spec.whatwg.org/#application/x-www-form-urlencoded">WHATWG URL, application/x-www-form-urlencoded</a>: the "+" for a space of forms and <code>URLSearchParams</code>.</li>
      <li><a href="https://www.rfc-editor.org/rfc/rfc4648">RFC 4648</a>, Base64 (§4) and base64url (§5).</li>
      <li><a href="https://www.rfc-editor.org/rfc/rfc8259">RFC 8259</a>, JSON.</li>
    </ul>
  </section>

</div>

<style>
  .trust { background: #eef6ee; border-left: 4px solid #4a8a4a; padding: 0.5rem 0.8rem; }
  .references { font-size: 0.9rem; margin-top: 2rem; }
</style>

<Separator />
<ArticleFooter />
