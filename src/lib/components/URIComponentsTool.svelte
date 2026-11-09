<script>
import { i18n } from "#lib/stores/i18n.js";
import { onMount } from "svelte";
import { decodeUrl, encodeUrl } from "#lib/urlEncoding.ts";
import CopyButton from "#lib/components/CopyButton.svelte";

// ---- percent-encoding of URL text, three modes (src/lib/urlEncoding.ts: DEV-1, DEV-7, DEV-9)
export let encode = "some/url?with=query&parameters=to_encode";
export let decode = undefined;
export let useComponents = true; // kept for the 2021 post: false selects the whole-URL mode
export let mode = useComponents ? "component" : "uri";
let error = undefined;

const SPECS = {
  component: "https://www.rfc-editor.org/rfc/rfc3986#section-2.3",
  uri: "https://www.rfc-editor.org/rfc/rfc3986#section-2.2",
  form: "https://url.spec.whatwg.org/#application/x-www-form-urlencoded",
};

const onInputDecodeURI = () => {
  const result = decodeUrl(decode ?? "", mode);
  error = result.ok ? undefined : result.error;
  if (result.ok) encode = result.value;
}
const onInputEncodeURI = () => {
  error = undefined;
  decode = encodeUrl(encode ?? "", mode);
}

onMount(() => {
  onInputEncodeURI();
})
</script>

<style>
  textarea {
    width: 100%;
    height: 100px;
    box-sizing: border-box;
  }
  p.error {
    color: #b00020;
  }
  .field { display: flex; justify-content: space-between; align-items: end; gap: 0.5rem; margin-top: 0.5rem; }
  .rule { font-size: 0.85rem; color: #555; }
  select { max-width: 100%; }
</style>

<div>
  <label>{$i18n`url.mode`}
    <select bind:value={mode} on:change={onInputEncodeURI} name="urlmode">
      <option value="component">{$i18n`url.mode.component`}</option>
      <option value="uri">{$i18n`url.mode.uri`}</option>
      <option value="form">{$i18n`url.mode.form`}</option>
    </select>
  </label>
  <p class="rule">{$i18n`rule.url.${mode}`} <a href={SPECS[mode]}>Spec</a></p>

  <div class="field">
    <label for="urlencodedtext">{$i18n`label.encode.uricomponents`}</label>
    <CopyButton text={encode} label={$i18n`label.encode.uricomponents`} />
  </div>
  <textarea id="urlencodedtext" name="urlencodedtext"
    bind:value={encode}
    on:input={onInputEncodeURI}></textarea>

  <div class="field">
    <label for="urldecodedtext">{$i18n`label.decode.uricomponents`}</label>
    <CopyButton text={decode} label={$i18n`label.decode.uricomponents`} />
  </div>
  <textarea id="urldecodedtext" name="urldecodedtext"
    bind:value={decode}
    on:input={onInputDecodeURI}></textarea>
  {#if error}
    <p class="error" role="alert">
      {error.kind === "malformed" ? $i18n`error.url.malformed` : $i18n`error.url.notutf8`} {error.index + 1}
      (<code>{error.sequence}</code>) : {error.kind === "malformed" ? $i18n`error.url.malformed.hint` : $i18n`error.url.notutf8.hint`}
    </p>
  {/if}
</div>
