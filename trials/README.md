# Colab runs, as downloaded

Each folder keeps one Colab run exactly as it was downloaded, so the results can be traced back to the run. Each zip is also extracted into a folder of the same name beside it, for browsing (Colab's `content/ESPA/...` folders flattened). The files the code and Chapter 4 use live in `datasets/results/` (results) and `datasets/results/figures/` (figures); the notebooks that produce them are in `scripts/`.

| Folder | Run | Contents |
|---|---|---|
| `2026-10-27-chapter4-trials/` | Chapter 4 trials (RQ2–RQ5), Tesla T4, code `0c5ab5d` | `colab_trials.ipynb` with its outputs; `espa-trials-results.zip` (results and figures 1–6 and 9, the same as in `datasets/results/`); `fig7_program_coding.png`, drawn from the blind coding before that test was dropped (not used in Chapter 4) |
| `2026-10-29-calibration/` | Trained calibration (SPEC "Trained calibration"), Tesla T4, code `0ee29dd` | `espa-calibration-results.zip`: the 2026 V0 scores, the fitted line and the report, the same as in `datasets/results/` |
| `2026-10-29-chapter4-figures/` | Chapter 4 figures 1–14 from `scripts/ch4_figures.py`, no model | `espa-ch4-figures.zip`: every figure as drawn on Colab; figures 10–14 (trained calibration) are copied to `datasets/results/figures/` |
| `2026-10-30-qlora-smoke/` | Fine-tuned Qwen comparison (SPEC "Fine-tuned Qwen comparison"): fresh base run and the QLoRA smoke run, Tesla T4, code `8f31cb9` | `espa-qlora-smoke.zip`: the base run's results and responses (the same as in `datasets/results/`), its environment, the 9B and 4B smoke logs (both out of GPU memory) and the patched trainer they ran |
| `2026-10-30-calibrated-vs-raw/` | Calibrated score evaluated like the raw score (SPEC, reported only), no model, code `daadf39`, notebook `scripts/colab_calibrated_vs_raw.ipynb` | `espa-calibrated-vs-raw.zip`: the raw and calibrated reports for 2025 and 2026, the comparison numbers and Figures 15–17, the same as in `datasets/results/` (same numbers as the local run) |
