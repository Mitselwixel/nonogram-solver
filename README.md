# Nonogram solver

Solves 10 nonograms in one run (`node main.ts`, Node 22, no dependencies).

Method: exact line solving (forward/backward DP over block placements) to a
fixed point, full probing (every unknown cell tried both ways; a contradicting
value is ruled out, cells both trials agree on are kept), then depth-first
search branching on the whole line with the fewest placements. All budgets are
counted in work units, never wall time, so two runs produce byte-identical
output. A puzzle that exhausts its budget is answered with its best propagated
partial grid in valid format.

Reads `$MAKEFUN_INPUT_DIR/<id>/puzzle.txt`, writes
`$MAKEFUN_OUTPUT_DIR/<id>/solution.txt` (`#` filled, `.` empty).

Practice score: 600,000/1,000,000 (i001–i006 solved, i007–i010 unsolved),
~7.5 s of the 60 s wall budget. See BUILD_LOG.md for details.
