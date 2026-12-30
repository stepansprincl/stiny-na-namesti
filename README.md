# Stíny na náměstí (v2.0)

Online multiplayerová špionážní hra na schovávanou v davu (2–8 hráčů) zasazená do velkého **2.5D nočního města ze 40. let** (`3400 × 2200`, 6 čtvrtí, projíždějící tramvaj, 95–125 civilistů). Postavená bez externích knihoven na **Node.js (WebSockety)** + **HTML5 Canvas 2D** + **Web Audio API**.

## Spuštění lokálně

Vyžaduje pouze **Node.js 18+**.

```bash
node server/index.js
```

Poté otevři v prohlížeči:

```
http://localhost:3000
```

Pro rychlé vyzkoušení ve 2 hráčích na jednom počítači stačí otevřít dvě karty prohlížeče (v první vytvořit místnost, ve druhé se připojit pomocí 4místného kódu nebo zkopírovaného odkazu `?room=XXXX`).

## Ovládání

### Tajný agent
- **Hybridní 360° myš:**
  - *Krátký klik na zem* – postava přirozeně dojde na cílový bod (se stejnou setrvačností jako civilisté)
  - *Držení levého tlačítka* – plynulé 360° vedení za kurzorem (vzdálenost určuje rychlost kroku)
- **Gamepad / Joystick:** levá analogová páčka (360° pohyb i plynulá rychlost), `A` interakce, `X` schopnost, `Y` noviny / lavička, `B` převlek (po Dossieru), `LB/RB` zrychlený krok
- **Klávesnice:** `WASD` / šipky (záložně), `Shift` zrychlený krok, `E` mise / událost / lavička, `C` (nebo pravé tlačítko myši) splynutí — vytáhnout noviny nebo si sednout na lavičku, `Q` / `Mezerník` schopnost, `F` + `1–6` převlek po Dossieru, `M` ztlumit zvuk

### Odstřelovač
- `WASD` / šipky nebo *prostřední tlačítko myši* – volný posun kamery po městě
- *Kliknutí na taktickou minimapu* – rychlý přesun pohledu do jiné čtvrti (nikdy nevystřelí)
- *Kolečko myši* – plynulý zoom (přehled nad městem vs. přiblížená optika)
- *Levé tlačítko* – výstřel (3 náboje, každý se doplní za 15 s; zásah civilisty = 3 s přebití a panika davu)
- *Pravé tlačítko* – tiché označení podezřelého špendlíkem (max. 4, vidíš jen ty)
- `Q` / `Mezerník` – aktivní schopnost (`Zátaras` se umístí na kurzoru)
- `M` – ztlumit zvuk

## 6 městských čtvrtí a 3 typy misí
- **Čtvrti:** Starý park, Radniční náměstí, Tržnice a uličky, Kavárenská čtvrť, Nádražní třída, Nábřeží a kanál.
- **Živé město:** Po hlavní třídě pravidelně projíždí dobová tramvaj (se zvonkem a dočasným krytím výhledu), civilisté sedají na lavičky s novinami, povídají si ve skupinkách a procházejí vchody budov.
- **Mise agentů (střídají se):**
  1. **Kurýrní zásilka** – vyzvednutí a doručení kufříku do jiné čtvrti
  2. **Předání šifry** – nenápadné přiblížení k chodící spojce v davu (`E`)
  3. **Fotodokumentace** – vyfocení/odposlech cílového místa (`E`)
- **Taktická stopa pro odstřelovače:** Pár vteřin po vyzvednutí kufříku nebo splnění úkolu zabliká na minimapě odstřelovače širší okruh dané čtvrti.

## 6 živých událostí v davu
1. **Průtrž mračen** – civilisté vytáhnou deštníky (`E`)
2. **Hlášení z rozhlasu** – dav se zastaví a otočí k amplionu (`E`)
3. **Kontrola hlídky** – všichni ztuhnou a ukážou doklady (`E`)
4. **Zatemnění** – okna a lampy zhasnou, optika se zúží a dav spěchá
5. **Hustá mlha** – mlha od kanálu sníží dohled mimo střed optiky a zpomalí dav
6. **Zvonění zvonů** – dav se stahuje do hloučků k hlavním dominantám čtvrtí

## Online hraní s kamarády
- **Nasazení na Render.com jedním kliknutím (24/7 zdarma):**
  [Nasadit na Render](https://render.com/deploy?repo=https://github.com/stepansprincl/stiny-na-namesti)
- **LAN / Wi-Fi:** kamarádi na stejné síti otevřou `http://<TVOJE_IP>:3000`.
- **Přes internet (tunel):** např. `cloudflared tunnel --url http://localhost:3000`.
- **Hosting zdarma (Render / Railway):** start příkaz `node server/index.js`, respektuje `PORT`, má endpoint `/health`.
