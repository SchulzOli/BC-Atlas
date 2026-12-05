# Design concept

The redesign that `ROADMAP.md` implements, as it was agreed. It is a
reference for the work, not part of the package.

## What is here

- `boards/` holds one HTML file per board and `canvas.json`, which places
  them on the canvas. The text on the boards is German.
- `tools/` holds the Python scripts that wrote the boards. They are a record
  of how the boards came about, not a build: they were run by hand, in an
  order that is not written down, and several change a board only once.
  Edit a board directly instead.

Three boards (`Graph`, `KarteDiagramm`, `Karte3D`) show a picture rendered by
BC Atlas 0.29. The pictures live with the canvas and are not in this folder,
so those boards show their alternative text here.

## Where to start

| Board | What it settles |
| --- | --- |
| `Uebersicht` | Four tasks, four surfaces, one core |
| `Inventar` | Every command, tool and lens of today and what becomes of it |
| `Gesamtbild` | The three areas and the switches of the map |
| `Standards`, `Ebenen` | ArchiMate as the vocabulary; layer, aspect and level |
| `Konfig`, `Einrichten`, `Quellen` | `.bca.json`, the setup page, sources and who uses them |
| `Main`, `Graph`, `KarteDiagramm`, `Karte3D`, `KarteListe`, `KarteGruppen` | The map in its four forms, groups and metrics |
| `FilterBereich`, `Inspector`, `Aenderungen` | Scope window, inspector and inside view, comparing with git |
| `Startseite`, `Pruefen`, `Dokumentieren` | Start, check, documentation |
| `Oberflaechen`, `Zustaende` | What works on which surface; empty and broken states |
| `Design4`, `Dunkel` | The look, from today's to the chosen one, light and dark |

## Decisions the boards do not show

- Permission sets are business roles, codeunits are application components
  whose procedures are application functions, and `extends` is a
  specialization.
- The mapping to ArchiMate was checked by name against the Open Group
  exchange format schema. Its definitions and the table of allowed
  relationships are read at step 12 of the roadmap.
