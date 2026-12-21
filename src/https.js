// Comprobación de HTTPS al arrancar, igual en el modo Discord y en la mesa privada.
// Las cookies llevan el prefijo __Host- (con Secure), que el navegador solo acepta sobre HTTPS
// o en la propia máquina. Por eso solo se admite http si PUBLIC_URL y HOST son ambos locales.

const LOCALES = ["localhost", "127.0.0.1", "[::1]"];

// HOST suele escribirse como ::1 (sin corchetes) y URL.hostname da [::1]: se comparan iguales.
const esLocal = (h) => LOCALES.includes(String(h || "").toLowerCase().replace(/^::1$/, "[::1]"));

export function validarHttps(publicUrl, host, modo) {
  const url = publicUrl instanceof URL ? publicUrl : new URL(publicUrl);
  if (url.protocol === "https:") return;
  if (esLocal(host) && esLocal(url.hostname)) return;
  throw Error(
    `Modo ${modo}: PUBLIC_URL=${url.href} no usa HTTPS. Las cookies __Host- solo funcionan con https://, ` +
    `salvo en la propia máquina (PUBLIC_URL y HOST en localhost, 127.0.0.1 o [::1]; HOST actual: ${host}).`
  );
}
