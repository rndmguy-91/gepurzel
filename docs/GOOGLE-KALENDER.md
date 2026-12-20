# Google Kalender anbinden

Ziel: **einmal anmelden, danach dauerhaft verbunden.** Keine erneute Anmeldung im Browser,
auch nicht nach Wochen.

## So funktioniert es

1. In den Einstellungen tippst du auf **„Mit Google verbinden“** und stimmst bei Google einmal zu.
2. Google gibt der App ein **Refresh-Token** (dauerhafter Zugang, `access_type=offline`).
3. Die App speichert es **verschlüsselt** (AES-256-GCM mit `TOKEN_ENCRYPTION_KEY`) in der Datenbank.
4. Der Server holt sich damit selbst kurzlebige Zugangstokens und gleicht **alle 15 Minuten**
   ab: 60 Tage zurück und 365 Tage voraus. „Jetzt abgleichen“ in den Einstellungen geht sofort.
5. Neue Termine in der App lassen sich zusätzlich im eigenen Google Kalender speichern.
   Änderungen und Löschungen an verbundenen Terminen gehen an Google zurück.

Jede Person verbindet ihren **eigenen** Google Kalender. Importierte Termine erscheinen in
ihrer Spalte.

## Warum andere Lösungen „nie lange halten“ und was hier anders ist

Meist sind es zwei Ursachen:

- **Die Anmeldung lebt nur im Browser** (Cookie, Access-Token für 1 Stunde). Hier liegt der
  Zugang dagegen auf dem Server und erneuert sich selbst.
- **Die Google-App steht auf „Testing“.** Dann verfallen Refresh-Tokens nach **7 Tagen**.
  Deshalb unbedingt Schritt 4 unten machen: Veröffentlichungsstatus **„In production“**.

## Einmalige Einrichtung (ca. 15 Minuten)

### 1. Google-Cloud-Projekt

1. <https://console.cloud.google.com/> öffnen, oben **Neues Projekt** anlegen, z. B. `gepurzel`.
2. **APIs & Dienste → Bibliothek →** „Google Calendar API“ suchen und **aktivieren**.

### 2. OAuth-Zustimmungsbildschirm

1. **APIs & Dienste → OAuth-Zustimmungsbildschirm** (bzw. „Google Auth Platform“).
2. Nutzertyp **Extern**, App-Name `gepurzel`, Support-E-Mail eintragen.
3. **Bereiche (Scopes)** hinzufügen:
   - `openid`
   - `.../auth/userinfo.email`
   - `.../auth/calendar.events`
4. **Testnutzer:** eure Google-Konten eintragen (nur nötig, solange der Status „Testing“ ist).

### 3. OAuth-Client

1. **APIs & Dienste → Anmeldedaten → Anmeldedaten erstellen → OAuth-Client-ID**.
2. Anwendungstyp **Webanwendung**.
3. **Autorisierte Weiterleitungs-URIs**:
   - Produktion: `https://gepurzel.app/api/integrations/google/callback`
   - Lokal (optional): `http://localhost:5173/api/integrations/google/callback`
4. **Client-ID** und **Clientschlüssel** notieren.

### 4. Veröffentlichen (wichtig für die dauerhafte Verbindung)

**OAuth-Zustimmungsbildschirm → App veröffentlichen → „In production“.**

- Google prüft private Apps mit wenigen Nutzern nicht. Beim Verbinden erscheint einmalig
  der Hinweis „Google hat diese App nicht überprüft“. Dann **Erweitert → Weiter zu gepurzel**.
- Das ist für eine private App mit euch als einzigen Nutzern in Ordnung. Ohne diesen
  Schritt läuft die Verbindung nach 7 Tagen ab.

### 5. Server-Variablen setzen

In Coolify (als Secret markiert) bzw. lokal in `.env`:

| Variable               | Wert                                                             |
| ---------------------- | ---------------------------------------------------------------- |
| `GOOGLE_CLIENT_ID`     | aus Schritt 3                                                    |
| `GOOGLE_CLIENT_SECRET` | aus Schritt 3                                                    |
| `GOOGLE_REDIRECT_URL`  | `https://gepurzel.app/api/integrations/google/callback`          |
| `TOKEN_ENCRYPTION_KEY` | `openssl rand -base64 32`, zusätzlich im Passwortmanager sichern |
| `APP_TIMEZONE`         | optional, Standard `Europe/Berlin`                               |

Danach neu deployen. In den Einstellungen erscheint **„Mit Google verbinden“**.

> **Den Schlüssel nicht verlieren:** Ohne `TOKEN_ENCRYPTION_KEY` lassen sich gespeicherte
> Verbindungen nicht mehr entschlüsseln. Dann muss sich jede Person einmal neu verbinden.
> Termine gehen dabei nicht verloren.

## Lokal testen

Google erlaubt als Weiterleitung nur `localhost` oder HTTPS-Adressen, keine IP wie
`192.168.…`. Lokal also am PC unter `http://localhost:5173` verbinden, nicht auf dem Handy.

## Trennen

**Einstellungen → Google Kalender → Trennen**: Der Zugang wird bei Google widerrufen und
gelöscht. Aus Google importierte Termine verschwinden aus der App; in der App angelegte
Termine bleiben.

## Technik

- Code: `apps/api/src/google/` (OAuth und Calendar API per `fetch`, ohne Google-SDK)
- Tabelle `google_connections`, Termine mit `googleConnectionId` + `googleEventId`
- Serientermine werden von Google in Einzeltermine aufgelöst (`singleEvents=true`)
- Fehler beim Abgleich stehen in den Einstellungen; bei abgelaufener Verbindung
  erscheint „Neu verbinden“.
