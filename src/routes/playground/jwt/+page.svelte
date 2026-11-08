<script lang="ts">
  import TitleBar from '#lib/components/TitleBar.svelte';
  import { decodeJwt, encodeJwt, extractToken, timeClaims, type Json } from '#lib/jwt.ts';

  const SAMPLE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

  let input = $state(SAMPLE);
  let now = $state(new Date());
  let leeway = $state(0);

  const token = $derived(extractToken(input));
  const decoded = $derived(decodeJwt(input));
  const parts = $derived(token.split('.'));
  const claims = $derived(timeClaims(decoded.payload, now, leeway));

  // editable JSON of the header and the payload; editing them rebuilds the token (old signature kept)
  let headerText = $state('');
  let payloadText = $state('');
  let editError = $state('');
  let editingJson = false; // the token was rebuilt from the JSON fields: keep them as typed
  $effect(() => {
    const { header, payload } = decoded;
    if (editingJson) { editingJson = false; return; }
    headerText = header ? JSON.stringify(header, null, 2) : '';
    payloadText = payload ? JSON.stringify(payload, null, 2) : '';
    editError = '';
  });

  function rebuild() {
    try {
      const header = JSON.parse(headerText) as Json;
      const payload = JSON.parse(payloadText) as Json;
      editingJson = true;
      input = encodeJwt(header, payload, decoded.signature);
      editError = '';
    } catch (error) {
      editError = `Invalid JSON: ${(error as Error).message}`;
    }
  }

  $effect(() => {
    const id = setInterval(() => (now = new Date()), 30_000);
    return () => clearInterval(id);
  });

  const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' });
</script>

<TitleBar level="h3" />

<div class="jwt-tool">
  <h1>JWT decoder 🛠</h1>
  <p class="intro">
    Paste a JSON Web Token, or a whole <code>Authorization: Bearer …</code> header, cURL command or cookie:
    it is decoded in your browser and sent nowhere. The signature is <strong>not verified</strong>.
  </p>

  <div class="columns">
    <section class="encoded">
      <label for="jwt-input"><h2>Token</h2></label>
      <textarea id="jwt-input" bind:value={input} spellcheck="false" autocomplete="off"></textarea>
      {#if parts.length === 3 || parts.length === 5}
        <p class="colored" aria-label="Token parts">
          {#each parts as part, i}<span class="part part-{i}">{part}</span>{#if i < parts.length - 1}<span class="dot">.</span>{/if}{/each}
        </p>
      {/if}
      <button type="button" onclick={() => (input = '')}>Clear</button>
    </section>

    <section class="decoded">
      {#each decoded.errors as error}<p class="error" role="alert">{error}</p>{/each}
      {#each decoded.warnings as warning}<p class="warning">{warning}</p>{/each}
      {#if decoded.encrypted}
        <p class="warning">This is an encrypted token (JWE, 5 parts): only its header can be read without the key.</p>
      {/if}

      <h2 class="part-0-title"><label for="jwt-header">Header</label></h2>
      <textarea id="jwt-header" class="json part-0-border" bind:value={headerText} oninput={rebuild} spellcheck="false"></textarea>

      {#if !decoded.encrypted}
        <h2 class="part-1-title"><label for="jwt-payload">Payload</label></h2>
        <textarea id="jwt-payload" class="json payload part-1-border" bind:value={payloadText} oninput={rebuild} spellcheck="false"></textarea>
        {#if editError}<p class="error">{editError}</p>{/if}

        {#if claims.length}
          <table class="dates">
            <caption>Dates <label class="leeway">clock leeway <input type="number" min="0" step="30" bind:value={leeway} /> s</label></caption>
            <tbody>
              {#each claims as claim}
                <tr class:problem={claim.problem}>
                  <th scope="row"><code>{claim.claim}</code> {claim.label}</th>
                  <td>{dateFormat.format(claim.date)}</td>
                  <td>{claim.relative}{#if claim.problem} <strong class="badge">{claim.problem}</strong>{/if}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        {/if}

        <h2 class="part-2-title">Signature</h2>
        <p class="signature part-2-border"><code>{decoded.signature || '(empty)'}</code></p>
      {/if}
    </section>
  </div>

  <section class="references">
    <h2>Specifications</h2>
    <ul>
      <li><a href="https://www.rfc-editor.org/rfc/rfc7519">RFC 7519</a>, JSON Web Token: the claims, and dates as seconds since 1970 (NumericDate, §2).</li>
      <li><a href="https://www.rfc-editor.org/rfc/rfc7515">RFC 7515</a>, JSON Web Signature: three base64url parts without padding (§7.1).</li>
      <li><a href="https://www.rfc-editor.org/rfc/rfc4648#section-5">RFC 4648 §5</a>, the base64url alphabet (<code>-</code> and <code>_</code>).</li>
      <li><a href="https://www.rfc-editor.org/rfc/rfc7518">RFC 7518</a>, the signature algorithms (<code>alg</code>), and <a href="https://www.rfc-editor.org/rfc/rfc7516">RFC 7516</a>, encrypted tokens (JWE).</li>
    </ul>
    <p class="disclaimer">Everything runs in this page: nothing is stored or sent. Still, a token is a password for as long as it is valid: avoid pasting production tokens anywhere, here included.</p>
  </section>
</div>

<style>
  .jwt-tool {
    /* wider than the 42em column of the blog */
    width: min(1100px, calc(100vw - 2rem));
    margin-left: 50%;
    transform: translateX(-50%);
    --part-0: #8e24aa;
    --part-1: #c25e00;
    --part-2: #00897b;
  }
  h1 { margin-bottom: 0.25rem; }
  h2 { font-size: 1.1rem; margin: 1rem 0 0.4rem; }
  .intro { margin-top: 0; }
  .columns { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1.5rem; }
  @media (max-width: 760px) { .columns { grid-template-columns: minmax(0, 1fr); } }
  textarea {
    width: 100%;
    box-sizing: border-box;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.9rem;
    padding: 0.6rem;
    border: 1px solid #bbb;
    border-radius: 6px;
  }
  #jwt-input { min-height: 8rem; word-break: break-all; }
  .json { min-height: 5rem; border-left-width: 5px; field-sizing: content; max-height: 30rem; }
  .json.payload { min-height: 10rem; }
  .colored {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.85rem;
    word-break: break-all;
    background: #f7f7f7;
    padding: 0.6rem;
    border-radius: 6px;
  }
  .part-0, .part-0-title { color: var(--part-0); }
  .part-1, .part-1-title { color: var(--part-1); }
  .part-2, .part-2-title, .part-3, .part-4 { color: var(--part-2); }
  .part-0-border { border-left-color: var(--part-0); }
  .part-1-border { border-left-color: var(--part-1); }
  .signature { border-left: 5px solid var(--part-2); padding-left: 0.6rem; word-break: break-all; }
  .dot { color: #333; font-weight: bold; }
  .error { color: #b00020; margin: 0.3rem 0; }
  .warning { color: #8a5a00; background: #fff4d6; padding: 0.4rem 0.6rem; border-radius: 4px; margin: 0.3rem 0; }
  .dates { width: 100%; border-collapse: collapse; margin-top: 1rem; font-size: 0.9rem; }
  .dates caption { text-align: left; font-weight: bold; margin-bottom: 0.3rem; }
  .dates th, .dates td { text-align: left; padding: 0.3rem 0.4rem; border-bottom: 1px solid #e5e5e5; }
  .dates tr.problem { background: #fdecec; }
  .badge { background: #b00020; color: white; border-radius: 4px; padding: 0 0.35rem; font-size: 0.8rem; }
  .leeway { font-weight: normal; font-size: 0.85rem; margin-left: 0.5rem; }
  .leeway input { width: 4.5em; }
  button { margin-top: 0.4rem; }
  .references { margin-top: 2rem; font-size: 0.9rem; }
  .disclaimer { font-style: italic; }
</style>
