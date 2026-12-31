# Test report (2026-12-31, after the full-game review fixes)

## Suites
| Run | Result |
|---|---|
| `npm test` | 1473 passed, 0 failed |
| `node tests/browser/run.mjs --jobs=3` | 98 passed, 1 failed (ch06: a new checkpoint assertion stood one step too early; the test was corrected) |
| ch06 playthrough and ch08 "other ending" again | 2 passed |
| `npm run test:saga` | 1 passed (1481 s) |
| `node tools/build.mjs` | `dist/index.html`, 1580 KiB |

The whole browser suite has not been run a second or third time.

## Frame rate
Headless Chromium, software rendering (no graphics card), 4 cores, nothing else started by this work running. Six seconds standing and six walking right per chapter, after six seconds of settling; the game chooses its own resolution. `q` is that resolution factor, `draw` the time spent issuing drawing.

| Chapter | 1280x720 stand / walk fps (q) | p95 ms | 1920x1080 stand / walk fps (q) | p95 ms |
|---|---|---|---|---|
| 1 | 59 / 57 (1) | 17 / 17 | 58 / 55 (.72) | 17 / 33 |
| 2 | 60 / 60 (.72) | 17 / 17 | 54 / 60 (.5) | 33 / 17 |
| 3 | 58 / 56 (1) | 17 / 33 | 60 / 57 (.6) | 17 / 17 |
| 4 | 60 / 54 (.72) | 17 / 33 | 55 / 56 (.5) | 33 / 33 |
| 5 | 60 / 59 (1) | 17 / 17 | 51 / 54 (.72) | 33 / 33 |
| 6 | 60 / 60 (1) | 17 / 17 | 60 / 60 (.72) | 17 / 17 |
| 7 | 60 / 59 (1) | 17 / 17 | 53 / 51 (.72) | 33 / 33 |
| 8 | 60 / 60 (1) | 17 / 17 | 56 / 54 (.72) | 33 / 33 |

Median frame time was 16.7 ms everywhere. Not met: the review's p95 under 25 ms in every chapter, and 1080p without heavy downscaling. Change made: where the far wall of an interior hides the whole sky, the sky is no longer drawn (chapter 3 draw time about 10 ms to 4 to 6 ms). The largest remaining costs without a graphics card are the parallax sky (7 to 9 ms in a 1080p frame) and the lighting (2 to 6 ms).

## Not tested
A real graphics card, Firefox, Safari, real phones, sound, gamepad, screen readers, human players.
