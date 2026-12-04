<script lang="ts">
  import { i18n } from '#lib/stores/i18n.js';

  // DEV-4: copies a field of the dev tools to the clipboard
  let { text, label }: { text: string | undefined; label: string } = $props();
  let copied = $state(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text ?? '');
      copied = true;
      setTimeout(() => (copied = false), 1500);
    } catch { /* clipboard not allowed: nothing to do */ }
  }
</script>

<button type="button" class="copy" onclick={copy} disabled={!text} aria-label="{$i18n`button.copy`} {label}">
  {copied ? `✓ ${$i18n`copied`}` : $i18n`button.copy`}
</button>

<style>
  .copy { font-size: 0.85rem; padding: 0.15rem 0.6rem; }
</style>
