<script>
  import { i18n } from "#lib/stores/i18n.js";
  import { onMount } from "svelte";
  import { decodeBase64, encodeBase64, encodeBase64Url, isBase64Url } from "#lib/base64.ts";
  import CopyButton from "#lib/components/CopyButton.svelte";

  // ---- Base64 of UTF-8 text (src/lib/base64.ts, DEV-2: btoa/atob failed on « Café ☕ »)
  export let encode = "Café ☕ with some text to encode";
  export let decode = undefined;
  export let encodeUsesBase64URLFormat = false;
  let decodeUsesBase64URLFormat = false;
  let error = undefined;

  const onInputDecodeB64 = () => {
    error = undefined;
    decodeUsesBase64URLFormat = isBase64Url(decode ?? "");
    try {
      encode = decodeBase64(decode ?? "");
    } catch (e) {
      error = e instanceof TypeError ? $i18n`error.base64.utf8` : `${$i18n`error.base64`} ${e.message}`;
    }
  }
  const onInputEncodeB64 = () => {
    error = undefined;
    decode = encodeUsesBase64URLFormat ? encodeBase64Url(encode ?? "") : encodeBase64(encode ?? "");
    decodeUsesBase64URLFormat = encodeUsesBase64URLFormat;
  }
  const handleClickCheckboxEncodeUsesB64URL = () => {
    encodeUsesBase64URLFormat = !encodeUsesBase64URLFormat
    onInputEncodeB64();
  }

  onMount(() => {
    onInputEncodeB64();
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
</style>

<div>
  <p class="rule">{$i18n`rule.base64`} <a href="https://www.rfc-editor.org/rfc/rfc4648#section-4">RFC 4648</a></p>
  <div class="field">
    <label for="b64encodedtext">{$i18n`label.encode.base64`}</label>
    <CopyButton text={encode} label={$i18n`label.encode.base64`} />
  </div>
  <textarea id="b64encodedtext"
    bind:value={encode}
    on:input={onInputEncodeB64}></textarea>
  <input id="encodeuseb64url" type="checkbox"
    on:click={handleClickCheckboxEncodeUsesB64URL}
    checked={encodeUsesBase64URLFormat}>
  <label for="encodeuseb64url">{$i18n`encode.using.base64url`}</label>
  <div class="field">
    <label for="b64decodedtext">{$i18n`label.decode.base64`}</label>
    <CopyButton text={decode} label={$i18n`label.decode.base64`} />
  </div>
  <textarea id="b64decodedtext"
    bind:value={decode}
    on:input={onInputDecodeB64}></textarea>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <input id="decodeuseb64url" type="checkbox" disabled="disabled"
    bind:checked={decodeUsesBase64URLFormat}>
  <label for="decodeuseb64url">{$i18n`decoded.text.base64url`}</label>
</div>
