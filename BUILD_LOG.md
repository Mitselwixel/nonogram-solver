# BUILD_LOG — nonogram-solver-01-run-20261202

Built 2 Dec 2026 ~19:15–20:05 WIB, fresh post-opening session, all files
written from BUILD_SPEC.md (spec itself is NOT part of the entry).

## Method (`main.ts`, single file, no dependencies, Node 22)

1. **Exact line solver** — forward/backward DP over a line's block placements:
   cells forced in every consistent placement are set; repeated to a fixed
   point with dirty-line tracking.
2. **Full probing** — every unknown cell tried both ways with dirty-start
   propagation; a contradicting value is ruled out (the other trial's grid is
   adopted); cells both trials agree on are set. Repeats until a pass moves
   nothing. Only cells either trial changed are scanned for agreement.
3. **DFS** — branches on the whole line with the fewest consistent placements
   (enumerated left-to-right, deterministic), or on a single cell of the most
   constrained line when a line has >64 placements. A full grid is verified
   against every clue before it is written.
4. **Budgets are work units only** (line solves, placements enumerated, probe
   trials) — never wall time — so two runs are byte-identical. Per-puzzle
   budget: 20,000 + 150/cell, capped at 60,000 for puzzles >2,500 cells;
   global cap 450,000. A puzzle that exhausts its budget is answered with its
   best propagated partial grid in valid format (0 points, still `answered`).

## Bugs found by differential testing (fixed)

Differential-tested the line solver and placement enumerator against the
kit's reference `solveLine` on 5,000 random lines (5,000 cases, 0 mismatches
after fixes):

- Scratch `fw`/`bw` buffers are reused across calls, so the boundary cells
  `fw[j][0]` and `bw[j][L]` must be zeroed explicitly (the kit relies on
  fresh zero arrays). Stale values corrupted line decisions and made DFS
  wander until stack overflow.
- Placement enumeration never checked the **separator cell after a block**:
  a FILLED cell there was silently overwritten with EMPTY, so placements
  contradicting known cells were accepted and the true solution was pruned.
- Placement enumeration read `fp[pos]` with `pos = L+1` when the last block
  ends exactly at the line end; the prefix array then held a stale value
  from a previous longer line and valid placements were discarded.

## Test results (practice set, kit fresh)

- Line solver / enumerator: 5,000 random lines, 0 mismatches vs kit.
- Local run: i001–i006 solved, i007–i010 failed. Total 600,000/1,000,000.
- `grade-local --driver process`: score **600,000** (i001–i006 @1,000,000,
  i007–i010 @0), answered 10/10, passed 1. Executions 7.5 s and 7.2 s of the
  60 s wall budget (13%). L1 regrade reproduced byte for byte (deterministic).
- Per-puzzle work: i001 128, i002 642, i003 265, i004 238, i005 73,820
  (1.1 s), i006 8,453 (0.14 s); i007–i010 capped at 60,000 work each (~1.5 s).

## Known limitation: the four 60–70 puzzles (i007–i010)

After line solving, ~4,020 of ~4,030 cells are still unknown, and a full
probe pass decides ~1 cell (i007) — single-cell probing is nearly useless on
these loose random puzzles. A greedy probe-guided walk contradicts after
3–106 steps on all four. The kit's own reference solver (probe + search)
also fails i007/i008 within a 2,000,000 work budget (76–79 s each). These
puzzles need global reasoning (e.g. SAT/CDCL or marginal-guided placement
ordering) beyond this entry's scope; the entry instead fails them fast
(60k work cap) and banks the six solvable puzzles well inside the wall.
