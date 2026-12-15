// Analyse du contenu d'un QR code : reconnaît les formats courants (lien, Wi-Fi, contact,
// e-mail, téléphone, SMS, position) pour afficher une action adaptée.
// Aucun lien n'est ouvert sans action de l'utilisateur, et seuls les schémas sûrs sont proposés.

/** Schémas que l'on accepte d'ouvrir d'un clic (jamais javascript:, data:, file:...). */
const OPENABLE = ['http:', 'https:', 'mailto:', 'tel:', 'sms:', 'smsto:', 'geo:'];

/** Découpe `WIFI:T:WPA;S:mon réseau;P:secret;H:false;;` (les caractères \ ; , : " sont échappés par \). */
export function parseWifi(text) {
  if (!/^WIFI:/i.test(text)) return null;
  const fields = {};
  const re = /([A-Z]+):((?:\\.|[^;])*);/gi;
  let m;
  while ((m = re.exec(text.slice(5)))) {
    fields[m[1].toUpperCase()] = m[2].replace(/\\(.)/g, '$1');
  }
  if (!fields.S) return null;
  return {
    ssid: fields.S,
    security: fields.T && fields.T.toLowerCase() !== 'nopass' ? fields.T : 'aucune',
    password: fields.P ?? '',
    hidden: fields.H === 'true',
  };
}

/** Nom affiché d'une vCard ou d'un MECARD. */
export function parseContactName(text) {
  if (/^BEGIN:VCARD/i.test(text)) {
    const fn = text.match(/^FN[^:]*:(.+)$/im);
    if (fn) return fn[1].trim();
    const n = text.match(/^N[^:]*:(.+)$/im);
    return n ? n[1].split(';').filter(Boolean).reverse().join(' ').trim() : 'Contact';
  }
  if (/^MECARD:/i.test(text)) {
    const n = text.match(/N:((?:\\.|[^;])*)/i);
    return n ? n[1].replace(/\\(.)/g, '$1').split(',').reverse().join(' ').trim() : 'Contact';
  }
  return null;
}

/**
 * @param {string} text contenu brut du QR code
 * @returns {{ type: string, label: string, href?: string, host?: string, insecure?: boolean, wifi?: object, name?: string }}
 */
export function analyze(text) {
  const raw = text.trim();

  const wifi = parseWifi(raw);
  if (wifi) return { type: 'wifi', label: 'Réseau Wi-Fi', wifi };

  const name = parseContactName(raw);
  if (name) return { type: 'contact', label: 'Contact', name };

  // MATMSG:TO:a@b.fr;SUB:...;BODY:...;; → mailto:
  const matmsg = raw.match(/^MATMSG:TO:([^;]*);(?:SUB:([^;]*);)?(?:BODY:([^;]*);)?/i);
  if (matmsg) {
    const params = new URLSearchParams();
    if (matmsg[2]) params.set('subject', matmsg[2]);
    if (matmsg[3]) params.set('body', matmsg[3]);
    const query = params.toString().replace(/\+/g, '%20');
    return { type: 'email', label: 'E-mail', href: `mailto:${matmsg[1]}${query ? '?' + query : ''}` };
  }

  let url;
  try {
    url = new URL(raw);
  } catch {
    // « www.exemple.fr » sans schéma : on propose https
    if (/^www\.[^\s]+\.[a-z]{2,}(\/\S*)?$/i.test(raw)) {
      return analyze(`https://${raw}`);
    }
    return { type: 'text', label: 'Texte' };
  }

  if (!OPENABLE.includes(url.protocol)) return { type: 'text', label: 'Texte' };

  switch (url.protocol) {
    case 'http:':
    case 'https:':
      return {
        type: 'url',
        label: 'Lien',
        href: url.href,
        host: url.hostname,
        insecure: url.protocol === 'http:',
      };
    case 'mailto:':
      return { type: 'email', label: 'E-mail', href: url.href };
    case 'tel:':
      return { type: 'tel', label: 'Téléphone', href: url.href };
    case 'geo:': {
      const [lat, lon] = url.pathname.split(';')[0].split(',').map(Number);
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        return {
          type: 'geo',
          label: 'Position',
          href: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`,
        };
      }
      return { type: 'text', label: 'Texte' };
    }
    default: {
      // sms:0612345678?body=... ou SMSTO:0612345678:message
      if (url.protocol === 'smsto:') {
        const [number, ...message] = raw.slice(6).split(':');
        const body = message.join(':');
        return { type: 'sms', label: 'SMS', href: `sms:${number}${body ? '?body=' + encodeURIComponent(body) : ''}` };
      }
      return { type: 'sms', label: 'SMS', href: url.href };
    }
  }
}
