# Hidden-chars report — text read only, no code run


## data/models.db

- unreadable — line 0 — 'utf-8' codec can't decode byte 0x95 in position 98: invalid start byte

## document/zombiebd-docs/AUDIT-APIJS-2026-11-23.md

- variation-selector — line 244 — U+FE0F
- variation-selector — line 246 — U+FE0F
- variation-selector — line 253 — U+FE0F
- variation-selector — line 258 — U+FE0F
- variation-selector — line 264 — U+FE0F
- variation-selector — line 269 — U+FE0F

## document/zombiebd-docs/AUDIT-PROVIDERS-2026-11-19.md

- homoglyph? — line 122 — е = Cyrillic e
- homoglyph? — line 122 — с = Cyrillic c

## document/zombiebd-docs/RUNBOOK-OPTIMIZATION-2026-11-19.md

- variation-selector — line 1046 — U+FE0F

## skills/skills.db

- unreadable — line 0 — 'utf-8' codec can't decode byte 0xdc in position 31: invalid continuation byte

## tools/check-hidden-chars.py

- homoglyph? — line 10 — а = Cyrillic a (looks like Latin a)
- homoglyph? — line 10 — е = Cyrillic e
- homoglyph? — line 10 — о = Cyrillic o
- homoglyph? — line 10 — р = Cyrillic p
- homoglyph? — line 10 — с = Cyrillic c
- homoglyph? — line 27 — а = Cyrillic a (looks like Latin a)
- homoglyph? — line 27 — е = Cyrillic e
- homoglyph? — line 27 — о = Cyrillic o
- homoglyph? — line 28 — р = Cyrillic p
- homoglyph? — line 28 — с = Cyrillic c
- homoglyph? — line 28 — х = Cyrillic x
- homoglyph? — line 28 — у = Cyrillic y
- homoglyph? — line 29 — Α = Greek A
- homoglyph? — line 29 — Β = Greek B
- homoglyph? — line 29 — Ε = Greek E
- homoglyph? — line 29 — Η = Greek H
- homoglyph? — line 30 — Ι = Greek I
- homoglyph? — line 30 — Κ = Greek K
- homoglyph? — line 30 — Μ = Greek M
- homoglyph? — line 30 — Ν = Greek N
- homoglyph? — line 31 — Ο = Greek O
- homoglyph? — line 31 — Ρ = Greek P
- homoglyph? — line 31 — Τ = Greek T
- homoglyph? — line 31 — Χ = Greek X

## Result
- files: 392
- suspects: 35

- Decide each line above by reading it yourself — do not auto-delete.
