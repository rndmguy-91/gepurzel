/**
 * Safari schlägt bei manchen Feldern Kontakte zum automatischen Ausfüllen vor (z. B. bei
 * „Titel“ – im Kontakt der akademische Titel – oder „Name“, „E-Mail“, „Ort“). Das verdeckt
 * Felder darunter und ist hier nie gewollt. `autocomplete="off"` beachtet Safari dafür nicht;
 * es erkennt die Felder an ihren Beschriftungen. Ein unsichtbares Wortverbindungszeichen
 * (U+2060) nach dem ersten Buchstaben ändert nichts an der Anzeige, aber die Wörter passen
 * nicht mehr auf Safaris Muster.
 */
export const plainLabel = (text: string) =>
  text.length > 1 ? `${text[0]}\u2060${text.slice(1)}` : text;
