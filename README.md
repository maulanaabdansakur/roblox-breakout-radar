# Roblox Breakout Radar

Ranks the under-25k-visit Roblox games most likely to pass 100,000 visits
within the next 30 days, from one snapshot. Built for the make.fun
competition "Undervisited Radar: Rank the Next Roblox Breakout".

## Run

Node 22, standard library only, no network:

```
node main.ts            # reads the single .in file under /input,
                        # writes /output/<id>.out
node main.ts in.json out.json   # explicit paths (local testing)
```

## How it works

- **Level:** median of the last 3 daily visits.
- **Growth:** conservative slope from medians of three windows
  (days 0–4, 5–9, 10–13) — the slower of the two window-to-window
  steps — so a single spike day cannot fake a trend. Daily growth is
  capped at 0.20.
- **Projection:** level grown at that slope over 30 days, divided by
  the gap to 100k visits. A game is a candidate when the projection
  covers its gap.
- **Ranking:** log(projection/gap) plus 0.3·log(favorites share / 0.05)
  (staying power). A one-day spike (>2.5× the game's median day)
  shrinks the ranking level toward twice the median day.
- **Empty-week gate:** if the best candidate's projection is under
  1.7× its gap (soft gate: 1.3× when at least two candidates cover
  their gap), the answer is an empty list — a no-breakout week scores
  1 only for an empty list.
- **Pick count:** min(10, max(2, #candidates covering their gap)).

## Practice results (kit checker, bar 0.4)

| case | week type | picks | score |
| ---- | --------- | ----: | ----: |
| ex1  | example   |     1 | 1.000 |
| p01  | quiet     |     2 | 0.613 |
| p02  | quiet     |     2 | 0.613 |
| p03  | quiet     |     3 | 0.765 |
| p04  | normal    |     5 | 0.854 |
| p05  | normal    |     7 | 0.448 |
| p06  | normal    |     6 | 0.567 |
| p07  | viral     |    10 | 0.612 |
| p08  | viral     |    10 | 0.782 |
| p09  | viral     |    10 | 0.870 |
| p10  | no-breakout |   0 | 1.000 |
| p11  | no-breakout |   0 | 1.000 |
| p12  | no-breakout |   0 | 1.000 |

12/12 practice snapshots pass at bar 0.4; mean practice score 0.760.
Runtime ≈ 0.15–0.4 s per snapshot; output is deterministic.
