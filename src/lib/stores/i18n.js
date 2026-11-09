import { writable } from 'svelte/store';
import { storable } from '#lib/stores/storable.ts';
/**
 * Dumb i18n
 *
 * How to use:
 *
 * In your component's <script> part:
 *     import { i18n } from '#lib/stores/i18n.js';
 *
 * i18n is an ES6 template literals function.
 *
 * So in your component's HTML part:
 *    use {$i18n`key`}
 * or use {@html $i18n`key`} if your content has some markup.
 *
 * As it is a template literal, you can put placeholders in it:
 *    use {$i18n`${someVarValue}`}
 *
 * I don't know if it will be of any use, but there you have it.
 *
 **/

const langs = ['en', 'fr'];
let currentLang = undefined;

let labelsByLang = {
  "en": {
    "title": "David's Blog",
    "built with": "built with",
    "and": "and",
    "Privacy Policy": "Privacy Policy",
    "article.footer.html": `Written by <strong>David Lacourt</strong> who lives in 
  <a href="https://en.wikipedia.org/wiki/Senlis">Senlis <span role="img" aria-label="Stag">🦌</span></a>, 
  works in Paris <span role="img" aria-label="France">🇫🇷</span>, 
  <span role="img" aria-label="Love">🧡</span>&nbsp;building things with code.`,
    "label.encode.base64": "Text to encode in Base64 (as UTF-8)",
    "label.decode.base64": "Base64 or base64url to decode",
    "rule.base64": "The UTF-8 bytes of the text, 6 bits per character: standard alphabet with \"=\" padding (RFC 4648 §4), or base64url, with \"-\" and \"_\" and usually no padding (§5), as in JWTs. White space is ignored when decoding.",
    "error.base64": "Not valid base64:",
    "error.base64.utf8": "These bytes are not UTF-8 text (binary data, or another encoding).",
    "button.copy": "Copy",
    "copied": "Copied",
    "url.mode": "Encoding:",
    "url.mode.component": "a URL part (query value, path segment)",
    "url.mode.uri": "a whole URL",
    "url.mode.form": "an HTML form (application/x-www-form-urlencoded)",
    "rule.url.component": "Every character but A-Z a-z 0-9 - . _ ~ becomes %XX, the hexadecimal of its UTF-8 bytes (RFC 3986 §2.1, §2.3). Stricter than encodeURIComponent, which keeps ! ' ( ) *.",
    "rule.url.uri": "Like encodeURI: the delimiters of a URL (: / ? # [ ] @ ! $ & ' ( ) * + , ; =) are kept, as they structure it (RFC 3986 §2.2). Only for a URL whose parts are already encoded.",
    "rule.url.form": "What a form or URLSearchParams sends: a space becomes \"+\" (WHATWG URL, application/x-www-form-urlencoded). So a \"+\" in a query string may mean a space: decode it in this mode.",
    "error.url.malformed": "Invalid escape at position",
    "error.url.malformed.hint": "a \"%\" must be followed by two hexadecimal digits; a literal \"%\" is written %25.",
    "error.url.notutf8": "Not UTF-8 at position",
    "error.url.notutf8.hint": "these bytes are probably Latin-1 (é is %E9 in Latin-1, %C3%A9 in UTF-8).",
    "decoded.text.base64url": "Decoded text is in the Base64URL format",
    "encode.using.base64url": "Encode using Base64URL format",
    // JSONFormatter
    "label.json.textarea": "Type here some JSON Data to pretty-print",
    "button.format.json": "Pretty print JSON Data now!",
    "label.tab.size": "Tab size:",
    // URI Components De/Encoder
    "label.encode.uricomponents":"Text to percent-encode",
    "label.decode.uricomponents":"Percent-encoded text to decode",
    "Tags":"Tags",
    "All":"All",
    "Agile":"Agile",
    "Dev":"Dev",
    "Family":"Family",
    "Gaming":"Gaming",
    "Music":"Music",
    "Sports":"Sports",
    "TTRPG":"TTRPG",
    "None":"None"
  },
  "fr": {
    "title": "Le Blog de David",
    "built with": "construit avec",
    "and": "et",
    "Privacy Policy": "Politique de Confidentialité",
    "article.footer.html": `Ecrit par <strong>David Lacourt</strong>, qui habite à 
  <a href="https://en.wikipedia.org/wiki/Senlis">Senlis <span role="img" aria-label="Stag">🦌</span></a>, 
  travaille à Paris <span role="img" aria-label="France">🇫🇷</span>, 
  <span role="img" aria-label="Love">🧡</span>&nbsp;construire des choses avec du code.`,
    // Base64Tool
    "label.encode.base64": "Texte à encoder en Base64 (en UTF-8)",
    "label.decode.base64": "Base64 ou base64url à décoder",
    "rule.base64": "Les octets UTF-8 du texte, 6 bits par caractère : alphabet standard avec remplissage « = » (RFC 4648 §4), ou base64url, avec « - » et « _ » et en général sans remplissage (§5), comme dans les JWT. Les espaces sont ignorés au décodage.",
    "error.base64": "Base64 invalide :",
    "error.base64.utf8": "Ces octets ne sont pas du texte UTF-8 (données binaires, ou un autre encodage).",
    "button.copy": "Copier",
    "copied": "Copié",
    "url.mode": "Encodage :",
    "url.mode.component": "une partie d'URL (valeur de paramètre, segment de chemin)",
    "url.mode.uri": "une URL complète",
    "url.mode.form": "un formulaire HTML (application/x-www-form-urlencoded)",
    "rule.url.component": "Tout caractère sauf A-Z a-z 0-9 - . _ ~ devient %XX, l'hexadécimal de ses octets UTF-8 (RFC 3986 §2.1, §2.3). Plus strict qu'encodeURIComponent, qui garde ! ' ( ) *.",
    "rule.url.uri": "Comme encodeURI : les délimiteurs d'une URL (: / ? # [ ] @ ! $ & ' ( ) * + , ; =) sont gardés, ils la structurent (RFC 3986 §2.2). Seulement pour une URL dont les parties sont déjà encodées.",
    "rule.url.form": "Ce qu'envoient un formulaire ou URLSearchParams : une espace devient « + » (WHATWG URL, application/x-www-form-urlencoded). Un « + » dans une query string peut donc être une espace : décodez-la dans ce mode.",
    "error.url.malformed": "Séquence invalide à la position",
    "error.url.malformed.hint": "un « % » doit être suivi de deux chiffres hexadécimaux ; un « % » littéral s'écrit %25.",
    "error.url.notutf8": "Pas de l'UTF-8 à la position",
    "error.url.notutf8.hint": "ces octets sont sans doute du Latin-1 (é s'écrit %E9 en Latin-1, %C3%A9 en UTF-8).",
    "decoded.text.base64url": "Le texte décodé est au format Base64URL",
    "encode.using.base64url": "Encoder avec le format Base64URL",
    // JSONFormatter
    "label.json.textarea": "Ici, mettez des données JSON à formatter",
    "button.format.json": "Formatter le JSON maintenant",
    "label.tab.size": "Taille des tabulations :",
    // URI Components De/Encoder
    "label.encode.uricomponents": "Texte à encoder en %XX",
    "label.decode.uricomponents": "Texte encodé en %XX à décoder",
    "Tags":"Etiquettes",
    "All":"Tous",
    "Agile":"Agilité",
    "Dev":"Code",
    "Family":"Famille",
    "Gaming":"Jeux",
    "Music":"Musique",
    "Sports":"Sport",
    "TTRPG":"JDR",
    "None":"Aucune",
    "sadly, no results": "Aucun contenu; quelle tristesse"
  }
};

/**
 * Use it in some Svelte component to add more labels locally.
 * Or in another JS file, whatever, as long as it is not above.
 */
export function registerMoreLabels(labelsByLangToAdd) {
  let newLabels = {};
  for(let l of langs) {
    newLabels[l] = {
      ...labelsByLang[l],
      ...labelsByLangToAdd[l]
    };
  }
  labelsByLang = newLabels;
}

export function switchLang(newLang) {
  if (langs.indexOf(newLang) < 0) {
    return;
  }
  lang.set(newLang);
  i18n.set(i18nTemplateLiteralCurried(newLang));
}

const i18nTemplateLiteralCurried = (lang) => (literals, ...expressions) => {
  let safeXP = [...expressions, ''];
  const originalString = literals.map((literal, i) => literal + safeXP[i]).join('');
  const res = labelsByLang[lang][originalString];
  if (!res) {
    console.warn('i18n missing for '+ lang, originalString);
  }
  return res ? res : originalString;
}

export const lang = storable('lang', null);

lang.subscribe(newLang => {
  currentLang = ''+newLang;
});
const DEFAULT_LANG = 'en';
export const i18n = writable(i18nTemplateLiteralCurried(DEFAULT_LANG));
