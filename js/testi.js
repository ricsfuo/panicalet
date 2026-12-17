// La tipografia dei testi che vanno sullo schermo. Qui niente pagina: schermi.js la applica a ogni testo che compare.
/** L'apostrofo curvo (d’acqua, po’) e il trattino lungo tra due numeri (32–42). I testi si scrivono come vengono. */
export const tipografia = (s) => (typeof s === 'string' ? s.replace(/(\p{L})'/gu, '$1’').replace(/(\d)-(\d)/g, '$1–$2') : s);
