# Ronin of Two Shores 🗡️🌧️

A rain-soaked cyberpunk action platformer set in Istanbul, for PC and Mac. A retired swordsman follows a brass ticket across New Bosphorus to open the city's last ferry gate.

Two chapters, fourteen streets, six bosses. The streets run into each other without a break: a covered passage joins one to the next, and a piece of the story waits inside it. Read it there or later from Pause → Story so far.

**Play:** https://goktugkarpat.github.io/ronin-of-two-shores/

![Title screen](ekran/title.jpg)

## How it moves

Nothing carries you and nothing locks you in. A good runner never has to stop.

- **Light tether.** Throw a line at a lit anchor: a neon arm, a minaret lamp, a drone. It flings you on with all your speed, and anchors chain.
- **Wall runs, slides and domes.** Speed is kept. Leap off the end of a slope to fly further.
- **Cut to keep flying.** Cutting a drone, a paper lantern or a foe in the air renews your jump and dash.
- **Crumbling paths** fall behind you, so keep running.
- **Fights are places, not gates.** Two or three spots on each street close for the length of a fight, with a scan curtain, a shutter or a wall of steam. Everywhere else, fight or run past.

## Stormlights and the wake cut

During a patrol, break the hanging lantern with an aerial sword cut or aim up and shoot. Blue thunder interrupts up to three fighters, scarlet firebirds chase two targets, and a gold sun restores stamina and guards one hit for up to eight seconds during a street fight. Each lantern works once. A downward plunge passes under it.

Release a grapple into a swing and attack while the golden threads still trail behind you. The wake cut flies forward, scattering incoming bolts and cleaving up to two enemies. Pause to check your district ticket for patrols, discoveries and the local trick.

## The streets

Each street has one optional trick worth an extra Ferry Token. The map shows it and marks it once done.

| Chapter I · Rain District | Place | Trick |
| --- | --- | --- |
| Rain Street | Eminönü | Swing three anchors without landing. |
| Lantern Market | Karaköy | Dive from an awning to stun a patrol. |
| Switchyard | Kabataş | Swing three anchors without landing. |
| Tollhouse | Ortaköy, the Collector | Parry a bill back at the Collector. |
| Glass Alley | Beylerbeyi | Drop a glass pane onto a guard. |
| Last Pier | Kuzguncuk | Cut two lanterns or foes in one leap. |
| The Ferry Gate | Üsküdar, the Iron Ferryman | Parry wave one. Up close, stop its echo too. |

| | |
|---|---|
| ![Rain Street, Eminönü](ekran/rain_street.jpg) | ![Lantern Market, Karaköy](ekran/lantern_market.jpg) |
| ![Switchyard, Kabataş](ekran/switchyard.jpg) | ![Tollhouse, Ortaköy](ekran/tollhouse.jpg) |

| Chapter II · The Sunken Empire | Place | Trick |
| --- | --- | --- |
| Ghost Harbour | Sirkeci | Swing three anchors without landing. |
| The Silent Palace | Topkapı, the Ivory Janissary | Dive from an awning to stun a patrol. |
| Beneath the Crown | Sultanahmet, the Crimson Crane | Slide down a slope and leap off its end. |
| The Drowned Cathedral | Basilica Cistern, the Basilisk | Slide down a slope and leap off its end. |
| The Forgotten Line | Yenikapı | Swing three anchors without landing. |
| The Black Arsenal | Samatya | Cut two lanterns or foes in one leap. |
| The Emperor's Tomb | Yedikule, the Immortal Emperor | Parry wave one. Up close, stop its echo too. |

| | |
|---|---|
| ![The Silent Palace, Topkapı](ekran/silent_palace.jpg) | ![Beneath the Crown, Sultanahmet](ekran/beneath_the_crown.jpg) |
| ![The Drowned Cathedral, Basilica Cistern](ekran/drowned_cathedral.jpg) | ![The Emperor's Tomb, Yedikule](ekran/emperors_tomb.jpg) |

The map follows the real city. The drowned tunnels, the arsenal and the imperial machines are fictional.

If you die, quit or reload, you restart the current street at its entrance. Ferry Tokens buy six upgrades at the Night workshop and are kept after death. Blue tulips on the upper paths hold memories, and every street hides a small challenge with a lost name behind it. New game erases everything except settings and controls.

## Controls

| Action | Keyboard and mouse | Xbox |
|---|---|---|
| Move | A / D or arrows | Left stick / D-pad |
| Jump, then somersault in midair | Space, Space | A, A |
| Drop from a thin walkway | S + Space | Down + A |
| Light tether | E | RB / Y |
| Strike, three-cut combo | O or left click | X |
| Rising cut | W or ↑ + strike | Up + X |
| Diving cut | S or ↓ + strike in midair | Down + X in midair |
| Passing cut | Shift, then strike | B, then X |
| Bow, hold for a heavy arrow | I to auto-aim, Mouse 4 toward the cursor | RT, right stick to aim |
| Parry or reflect | P or right click | LB |
| Dash | Shift | B |
| District map | Tab | from Pause |
| Pause | Escape | Menu |
| Controls and all techniques | C | View |

Parry a blow at the last moment and strike back for a deeper cut. Beside a reeling foe, one press finishes the fight. Land three different moves and the tulip opens: dash through a foe to spend it. Chapter II adds the lightning arrow and the blade storm.

**Settings** has three difficulties (Ronin, Passenger, Story), text size, camera shake, the short hit pause, the red flash, bow priority, music level, vibration, reflections and key bindings. Press M to mute or period to show the frame rate.

## Running it

Open **index.html** in a modern desktop browser; no server is needed. When hosted on HTTPS, one visit also stores the game for offline play. Progress stays in this browser profile. To make a single-file copy run `node build.cjs`.

`python tests/hepsi.py` runs every check. `node tests/check.cjs` covers routes and combat, `node tests/boss2.cjs` the second chapter's bosses, and `node tests/gecis.cjs <street>` plays one street from end to end.

The game uses local Three.js r170 under the [MIT license](THREE-LICENSE.txt). Sound effects and music are synthesised in the browser with Web Audio. When a mosque comes into view, a filtered excerpt of [a field recording](https://commons.wikimedia.org/wiki/File:Adhan_in_Istanbul.webm) by Viceskeeni2 joins the music. The recording is available under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

## Credits

Made by Göktuğ Karpat (@goktugkarpat) together with the AI assistants **Claude Code** (Anthropic) and **Codex** (OpenAI).
On GitHub both assistants appear as commit co-authors: [Claude](https://github.com/claude) and [Codex](https://github.com/codex).

New painted art (floors, landmarks, foes and stalls in `rain/art`, 2026) was generated locally with [Z-Image-Turbo](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo) (Apache-2.0), then cut out and retouched for the game.
