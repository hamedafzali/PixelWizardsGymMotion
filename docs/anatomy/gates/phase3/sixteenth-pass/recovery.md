# Sixteenth pass: scratch tooling recovery and reproducibility gate

Status: **tooling recovered; reproducibility gate met.** No geometry experiment has been run. Phase 3 remains NOT PASSED, and no anatomy candidate is approved.

## Why a recovery was needed

The session scratchpad was emptied twice: files deleted, directories left. That removed:
- the prototype tree;
- the matrix runner, the classifier and the summariser;
- every run JSON.

The fifteenth-pass docs, tables and screenshots in this folder's sibling `fifteenth-pass/` survived, and they are the comparison targets below.

To stop a third loss, the rebuilt tooling lives in a durable folder outside both the repository and the system temp directory: `pw-scratch16/` in the user's home directory. It is scratch only and is not part of the repository.

## Reconstructed scratch tree

```
pw-scratch16/
  build-pk.sh        rebuilds pk/ from the repository sources and re-applies the scratch hooks
  pk/                scratch copy: the repository's src, scripts, tsconfig and assets; dist built with tsc;
                     node_modules linked read-only; package.json copied (the repository's is never edited)
  patches/           the original hook patches, extracted verbatim from the session transcript
  tools/             the recovered scripts as extracted (see below)
  amatrix.mjs, pk-alt.mjs, vsum.mjs, hitcls15.mjs, hash.mjs   working copies of the tools
  orig-hashes.json   every original run hash still on record in the transcript
  c15b/              matrix run 1: base and enS, 4 bodies × 5 seeds
  c15b-r2/           matrix run 2: the same 40 runs again
```

## Recreated scripts

| Script | Purpose | How recovered |
|---|---|---|
| `scripts/anatomy/phase3/report.mjs` | Single-run harness: one body, one seed, one builder; per-muscle validators at the raw, laid and final stages; geometry hash | It survived in the repository (untracked) and was copied into pk/ unchanged |
| `pk/scripts/anatomy/phase3/diag.mjs` | report.mjs plus diagnostics: the self-intersection classes (`cls`) and the raw hit lists (`hitsRaw`) the classifier reads | report.mjs plus 6 verbatim patch scripts from the transcript, applied in their original order |
| `pk/dist` hooks | Scratch hooks: `__ct*` in collide.js, `dShort`/`dNearest`/`dFreeze` and logging in sheet.js, `__diagSkip` in mesh.js. All are inert unless an override or ALT sets them | 7 verbatim patch scripts plus 3 verbatim `sed` edits |
| `amatrix.mjs` | Runs the 4 × 5 matrix for a list of variants, 8 at a time; `enS` = `{endNearest, only: [latissimus], dShort}` | Verbatim heredoc |
| `pk-alt.mjs` | Preload selecting the scratch alternatives by ALT (the latissimus diagnostics, keepEnds, trapGap, thinAvg, thinNormals, thinBoth) | Verbatim: the original heredoc, the keepEnds edit, then two appended heredocs in order |
| `vsum.mjs` | Whole-body and per-muscle summary tables; new and fixed failures against a reference variant (the noise floor) | Verbatim Write; no later edits (recovered by a subagent, checked by me) |
| `hitcls15.mjs` | Self-intersection classifier: cap > tendonEnd > endRow > thinBelly > belly | Verbatim heredoc; no later edits (recovered by a subagent; matches the `sed -n 1,45p` view the session printed) |
| `hash.mjs` | Production field hash over the 57 reference-body fields | Recovered earlier in the fifteenth pass |

Nothing in these scripts was inferred or rewritten.

## Baseline hash comparison

Original full hashes still on record (the transcript was searched for every run name):

| Run | Original | Recovered |
|---|---|---|
| base ref-0 | `1a628b78697bbcdb6207b9f7a261719c941d099778d7f83fb285dc9231cb244a` | identical, all 64 hex digits |
| base female-3 | `d896ebe9c9807241f9e1b98a3167496af213bd06344ee768bb33112e83330681` | identical, all 64 hex digits |
| base female-0 | `e1f7ed05988dbe4c835b72a8f812a6c540fe74be68934b0f4e19cc4accce473f` | identical, all 64 hex digits |
| base ref-1 | `4c889936fd3f` (12-digit prefix in a fourteenth-pass log) | prefix identical |
| enS ref-0 | `a56e475270bb` (12-digit prefix in a fourteenth-pass log) | prefix identical |

- **Reproduced from the bare repository too:** before any hook was applied, `report.mjs` on a plain scratch build gave the same ref-0 and female-3 hashes. So the hooks are inert, as intended.
- **Production field hash:** `ebb471543e7c…77cd3ce9` (57 fields). It is the same for the repository's `dist` and the scratch `pk/dist`.
- **Limitation:** for the other 35 runs, no original hash survives anywhere. They are checked through the tables below instead.

## Noise-floor comparison

`vsum.mjs c15b base:- enS:-` against the surviving [c15b-vsum.md](../fifteenth-pass/tables/c15b-vsum.md):

- **Whole body:** the base:- and enS:- rows are identical in every column. Fails total 186 / 191 / 193; body selfX 74 610 / 77 674 / 81 099; body worst overlap 5.47 / 6.75 / 7.55 mm.
- **Noise floor:** enS against base gives **39 new / 42 fixed**, the same as the original.
- **Per muscle:** the latissimus and trapezius rows are identical.
- **Fifteenth-pass tables:** with the fifteenth pass's four focus muscles, the base:- rows of [s15-thin.md](../fifteenth-pass/tables/s15-thin.md), [s15-rows.md](../fifteenth-pass/tables/s15-rows.md), [s15-pec.md](../fifteenth-pass/tables/s15-pec.md) and [s15-gap.md](../fifteenth-pass/tables/s15-gap.md) are identical (5 of 5 rows in each).

## Classifier comparison

`hitcls15.mjs c15b base--,enS-- <stage>` against the surviving tables:

| Table | Muscles | Cells compared (base and enS) | Differences |
|---|---|---|---|
| [c15b-hitcls-laid.md](../fifteenth-pass/tables/c15b-hitcls-laid.md) | 61 | all | 0 |
| [c15b-hitcls-final.md](../fifteenth-pass/tables/c15b-hitcls-final.md) | 61 | all | 0 |

The base totals match [thin-ends.md](../fifteenth-pass/thin-ends.md):

| Stage | cap | tendonEnd | endRow | thinBelly | belly |
|---|---|---|---|---|---|
| laid | 330 | 14 700 | 58 | 758 | 21 457 |
| final | 516 | 25 576 | 94 | 2 819 | 46 044 |

## Matrix repeatability

- **Determinism:** the full 40-run matrix (base and enS, 4 bodies × 5 seeds) was run twice into separate folders. All 40 runs are identical: the hash and every per-muscle metric at every stage. CPU time is the only field excluded.
- **Classifier:** its laid and final tables from the two runs are byte-identical.
- **Bodies, seeds and metrics:** body definitions, seeds, perturbations, collide gap and rounds, and the metric definitions all come from the repository's `report.mjs` and validators, unchanged. ref-0 records gap 0.6 mm, 16 rounds, σ 0. Seeds above 0 use the eleventh-pass smooth field.

## Differences from the fifteenth-pass tooling (all documented, none affecting the baseline)

1. **The fifteenth pass's prototype tree is not rebuilt.** That tree carried TypeScript-level prototype hooks: `boneRows`, `rowOff`, `rowStep`, `nuFor`, `heldOut`, the `__trapGap` attachment hook and the `__ctPostRefit` collide hook. Those were rejected or proposal-only candidates, and the experiments still to come need new code anyway.
   - **Risk:** `pk-alt.mjs` still contains the selectors for trapGap and thinNormals. In pk/ they would be **silent no-ops**, because the hooks they call are absent there.
   - **Rule from here on:** only base, enS and the latissimus diagnostics are valid in pk/. Any new prototype will add its hook and prove it ran, by a changed hash, before its numbers are used.
2. **keepEnds columns not re-run.** The tooling supports them; they are not part of the baseline.
3. **One diagnostic patch not applied.** It is a latissimus per-node log (`plog`) whose anchor text belonged to a later variant of diag.mjs. It is diagnostic output only and enters no metric or hash.
4. **Tracing preload not yet restored.** `ct15.mjs` / `cls15.mjs` (per collide sub-step classes) is extracted in `patches/` but not installed. It is needed for the thin-end trace and will be restored and checked against the fifteenth-pass ref-0 trace before use.
5. **Screenshot tooling not rebuilt.** The scratch server and sheets are not running. The fifteenth-pass screenshots survive in the repository.

## Untouched

- **Repository:** HEAD 0142c45. Working-tree status is the same 43 entries as at session start; this report's folder is the only addition. No commit, push, publish or merge.
- **`package.json`:** only your existing edit (3 insertions, 2 deletions); not edited by me.
- **Production:** production code, Phase 2 data, records, landmarks, skeleton, template and thresholds are unchanged. The production field hash is unchanged (`ebb47154…cd3ce9`).
- **Port 4180:** still served by the original process; not used.
