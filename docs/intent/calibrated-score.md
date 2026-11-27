# Intent: calibrated score in the app

Confirmed with the developer on 2026-10-29, after the trained calibration (SPEC, "Trained calibration") failed its score rule but predicted pass/fail for 17 of 23 papers (exploratory).

| | |
|---|---|
| **Outcome** | The displayed score is the trained model's calibrated score (panel ≈ 1.53 × Qwen − 25.2), with its verdict and a three-level label: Likely to pass (65% or more chance), Uncertain to pass (35–65%), Unlikely to pass (under 35%). Qwen's raw score is behind a "Show the AI's raw score" tap on the results page |
| **User** | Students and faculty, on the same screens: results page, proposal cards, faculty review. Past evaluations switch too, worked out from their stored raw scores |
| **Why now** | The System Expert asked for a trained model, and the client needs to show it working inside the system at the defense |
| **Success** | Every score on screen is the calibrated one with its label; the raw score is one tap away; the note under the score is honest without figures ("Calibrated using past panel results. Use it as a guide to whether the panel is likely to pass the paper; the exact number is approximate.") |
| **Constraint** | SPEC records that it was adopted after the score rule failed, and that only the 75 cutoff (17 of 23) was tested, not the three-level label. Qwen, its prompt and its feedback are unchanged. Ready before the defense (about 2026-11-03) |
| **Out of scope** | Retraining or changing the model, showing the percentage to students, a separate faculty view, a new validation run (that waits for papers collected after 2026-10-29), rewriting Chapter 4's Qwen results |

## Decisions made in the interview

- The verdict next to the score is the calibrated score's band, so score and verdict agree; the label restates it in plain language.
- The note is honest but not specific: no figures on screen.
- Three levels, not two, with cutoffs taken from the trained model's own chance of passing (proposed before any result existed), so no edge is picked by eye. The "Uncertain to pass" group is Qwen's 68s, the papers the panel split three and three.
- One design for every role; faculty see the raw score the same way, behind the tap.
