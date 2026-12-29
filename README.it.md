<img src="assets/icon.png" alt="Icona dell'app: cane con la testa inclinata" width="112">

# Lassie

[Deutsch](README.md) · **Italiano** · [English](README.en.md)

Un'app Android per chi ha disturbi ma non ha ancora una diagnosi. Registra pasti, benessere, sintomi, evacuazioni e altri fattori, per poter cercare in seguito eventuali correlazioni.

**Raccogliere sul telefono, analizzare al computer.** Lassie non cerca correlazioni da sola. L'app serve a raccogliere quanti più dati possibile, e di buona qualità, perché strumenti potenti possano poi ricavarne qualcosa.

**Perché funzioni nella vita di tutti i giorni:** registrare una voce richiede al massimo 10 secondi. Basta un solo dato, i dettagli si possono aggiungere dopo.

> Lassie è un progetto privato e non è un dispositivo medico. L'app non fa diagnosi e non sostituisce una visita medica. In caso di emergenza chiama il 112.

| Pagina iniziale | Pasto | Sintomo | Esportazione |
|---|---|---|---|
| <img src="docs/screenshots/startseite.png" alt="Pagina iniziale con un sintomo in corso, pulsanti grandi e le voci del giorno" width="200"> | <img src="docs/screenshots/mahlzeit.png" alt="Modulo per un pasto con foto, prodotto, porzione e ingredienti" width="200"> | <img src="docs/screenshots/symptom.png" alt="Modulo per un sintomo con intensità da 1 a 10 e la scelta «In corso»" width="200"> | <img src="docs/screenshots/export.png" alt="Impostazioni con esportazione e importazione" width="200"> |

Le schermate mostrano l'app in tedesco. Tutti i dati nelle immagini sono inventati e i piatti sono disegnati.

## Perché l'app non analizza nulla

Molte app di diario mostrano grafici e possibili cause. Lassie vi rinuncia di proposito:

- **Al computer si può fare di più.** Un modello di IA potente, Python o R possono considerare insieme tutte le voci, le foto e le note, e rispondere anche a domande a cui nessuno aveva pensato al momento di registrare.
- **I dati restano, gli strumenti migliorano.** Ciò che si registra oggi si potrà analizzare di nuovo tra un anno con un modello migliore. Ciò che non si registra è perso per sempre.
- **L'app resta semplice.** Tutto ruota attorno a una registrazione rapida, completa e precisa: con l'ora reale, le foto e gli ingredienti, e con una chiara differenza tra «non registrato» e «nessun disturbo».

Per questo l'[esportazione](#esportazione) contiene tutte le voci e le foto, con una descrizione di tutti i campi e una versione testuale per i modelli di IA. Dove vanno i dati lo decidi tu: chi li carica su un servizio di IA in rete affida ad altri dati sulla salute. E ciò che emerge da un'analisi è uno spunto per parlarne con il medico, non un referto.

## Funzioni

- **Registrare:** cibo, benessere, sintomi, evacuazioni (scala di Bristol), farmaci, sonno, stress, ciclo, sport, ambiente e note, sempre con la possibilità di aggiungere foto
- **Fare più in fretta:** riprendere con un tocco pasti o farmaci recenti e frequenti, aggiungere sintomi personali
- **Sintomi in corso:** restano in evidenza in alto finché non si segnano come terminati; se l'intensità cambia bastano due tocchi, e il nuovo valore viene salvato con l'ora
- **Scansionare prodotti:** leggere il codice a barre e riprendere nome e ingredienti da Open Food Facts; senza connessione la ricerca avviene più tardi
- **Cronologia:** scorrere i giorni, aggiungere voci a posteriori, modificarle ed eliminarle
- **Giornata completa:** confermare con un tocco che non manca nulla; così in seguito si distingue «non ha mangiato nulla» da «non registrato»
- **Promemoria:** la sera e qualche ora dopo i pasti
- **Personalizzare:** tedesco, italiano o inglese, pagina iniziale con le categorie che preferisci
- **Esportazione e importazione:** tutti i dati, foto comprese, in un file ZIP che serve anche come backup

## Privacy

- Nessun account, nessun server, nessun tracciamento. Tutte le voci restano sul telefono e il backup di Android nel cloud è disattivato.
- L'unica richiesta in rete va a Open Food Facts e contiene solo il numero del prodotto.
- Le foto vengono salvate in formato ridotto e senza metadati, quindi anche senza posizione.
- Il file ZIP esportato **non è cifrato** e contiene dati sulla salute.

## Esportazione

| File | Scopo |
|---|---|
| `lassie.xlsx` | Excel, un foglio per ogni tipo di voce |
| `csv/*.csv` | Python e R, tabelle collegate tramite `entry_id` |
| `timeline.md` | testo cronologico, ad esempio per un modello di IA |
| `lassie.json` | dati completi per una nuova importazione |
| `photos/` | immagini |
| `SCHEMA.md` | significato, unità e scale di tutti i campi |

I campi vuoti significano «non registrato», mai 0 e mai «nessun disturbo».

I nomi delle colonne e le chiavi sono in inglese. `timeline.md` e `SCHEMA.md` sono sempre in tedesco, qualunque sia la lingua dell'app.

`npm run beispiel-export` crea un esempio con dati inventati nella cartella `dist/`.

## Installazione

Qui non c'è un APK già pronto: l'app va compilata in proprio. Lo script di compilazione è predisposto per un Mac con chip Apple e compila per telefoni ARM a 64 bit. L'app è stata provata su un Motorola moto g85 con Android 16 e nell'emulatore con Android 15. Una versione per iOS è prevista, ma non è ancora stata provata.

**Requisiti**

- Node.js (sviluppata con la versione 26)
- JDK 17: `brew install openjdk@17`
- Android SDK in `~/Library/Android/sdk`, ad esempio tramite Android Studio

**Una sola volta: creare la propria chiave di firma**

```bash
mkdir -m 700 ~/.lassie
(umask 077; openssl rand -hex 24 > ~/.lassie/password.txt)
/opt/homebrew/opt/openjdk@17/bin/keytool -genkeypair -alias lassie -dname "CN=Lassie" \
  -keyalg RSA -keysize 4096 -validity 18250 \
  -keystore ~/.lassie/lassie.keystore -storepass:file ~/.lassie/password.txt
```

Conserva una copia sicura della cartella `~/.lassie` e non metterla mai nel repository. Senza questa chiave un'app già installata non si può più aggiornare: si può solo disinstallare e configurare da capo, perdendo tutte le voci.

**Compilare e installare**

```bash
npm install
npm run apk     # crea dist/lassie.apk
~/Library/Android/sdk/platform-tools/adb install -r dist/lassie.apk
```

Per usare `adb`, sul telefono deve essere attivo il debug USB. In alternativa copia l'APK sul telefono e aprilo da lì.

## Sviluppo

```bash
npm test            # test, senza emulatore
npm run typecheck
```

L'app è realizzata con React Native, Expo, TypeScript e SQLite.

Questi documenti sono in tedesco:

- [PLAN.md](PLAN.md): obiettivi, decisioni, campi dei dati e tappe
- [AGENTS.md](AGENTS.md): struttura del codice, regole e indicazioni sull'emulatore

## Note

- I dati sui prodotti provengono da [Open Food Facts](https://world.openfoodfacts.org) e sono disponibili con la [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). Sono curati da volontari e possono essere incompleti o errati.
- Il nome è un titolo di lavoro privato. Il progetto non ha alcun legame con Lassie, il personaggio del cinema e della televisione, né con chi ne detiene i diritti.
- Non è ancora stata scelta una licenza per il codice.
