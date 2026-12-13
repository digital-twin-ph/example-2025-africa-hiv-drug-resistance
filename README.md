# HIV Drug Resistance Genomic Epidemiology in Southern and Eastern Africa

A Fieldwork `0.228.0` worked example and interactive **Story Map** pairing **South Africa’s first national pretreatment HIV-1 drug resistance (PDR) survey** (9 provinces, **277** public NCBI GenBank `pol` sequences `KT892975–KT893251`, Steegen et al. *PLOS ONE* 2016) with **Tanzania’s 25-cohort acquired HIV-1 drug resistance (ADR) and subtype synthesis** (2004–2021, **31** ADM1 regions, Henerico et al. *Viruses* 2025).

Built exclusively with **existing Fieldwork `0.228.0` widgets** (no FASTA parser or phylogeny engine required) and **100% open, republishable public data** (CC BY 4.0, CC BY 3.0 IGO, and INSDC GenBank metadata — zero controlled-access PHIA/PANGEA, zero Stanford All-Rights-Reserved flat files, zero GADM polygons). It shows how to decompose a multi-country HIVDR genomic-epidemiology question into five auditable workflows, answer all four HIV program-scientist questions, and expose why exact **binomial-normal** pooling matters when rare drug classes have zero-event strata.

![Breaking one HIVDR question into five auditable parts](notes/01-hivdr-mental-model-five-parts.png)

---

## Story Map Structure (`fieldwork-project.json.gz`)

The project targets `story-map` and ships with complete plain-language narrative across all Fieldwork Story Map sections:

- **Cover & Introduction (`role:storySubtitle`, `role:storyIntroduction`):** Explains why pretreatment (PDR) and acquired (ADR) resistance must never be pooled together and lays out the five-part mental model before showing a single map.
- **8 Narrative Chapters (`story.marks`) spanning all 5 workflows:**
  1. **Part 1a · Start with the denominator:** Provincial sequencing completion across South Africa’s 9 provinces (`w1 / map_comp`, `2013-03-01` to `2014-10-31`).
  2. **Part 1b · Where did pretreatment HIVDR cross WHO’s 10% line?** Provincial NNRTI PDR choropleth + queen-contiguity Moran’s *I* (`w1 / map_nnrti`).
  3. **Part 2a · Following 277 GenBank HIV-1 pol sequences through time:** Monthly collection curve using exact daily NCBI GenBank collection dates (`w2 / chart_iso_time`, `2013-06-01` to `2014-08-31`).
  4. **Part 2b · One mutation (K103N) dominates — and KwaZulu-Natal is not an outlier:** Mutation breakdown (`16/25 = 64%` K103N) and KZN vs. other 8 provinces 2×2 contrast (`w2 / chart_k103n`).
  5. **Part 3 · Why zero-event strata break naive meta-analysis:** Binomial-Normal GLMM vs. Logit (`+0.5`) on South Africa’s 9-province PDR by drug class (`w3 / chart_pool_bn`).
  6. **Part 4a · Inside failing regimens: Tanzania’s acquired HIVDR (2004–2021):** Binomial-Normal pooled ADR across NNRTI, NRTI, PI, and post-2019 dolutegravir-era INSTI (`w4 / chart_tz_class`, `2019-01-01` to `2021-12-31`).
  7. **Part 4b · Adults vs. children — and why heterogeneity demands source-table audits:** NNRTI ADR subgroup contrast and audit of viral-load failure cutoffs (`w4 / tbl_tz_age`).
  8. **Part 5 · Viral subtype geography: South Africa’s 98.2% C vs. Tanzania’s mosaic:** Subtype C north-to-south gradient across 6 surveyed regions with 25 regions visibly unsampled (`w5 / map_sub_c`, `2025-08-01` to `2025-08-31`).
- **Conclusion (`role:conclusion`):** Synthesizes all five parts and highlights the four non-negotiable HIVDR guardrails.
- **5 Explore Stops (`story.explore`) with Portrait Mental-Model Diagrams & Targeted Map Views:**
  1. **The Five-Part Mental Model** — [`notes/01-hivdr-mental-model-five-parts.png`](notes/01-hivdr-mental-model-five-parts.png) (South Africa national overview)
  2. **PDR vs. ADR: Two Distinct Clinical Worlds** — [`notes/02-pdr-vs-adr-two-worlds.png`](notes/02-pdr-vs-adr-two-worlds.png) (Southern & Eastern Africa overview)
  3. **WHO’s 10% Line & Small-Denominator Uncertainty** — [`notes/03-who-threshold-and-small-denominators.png`](notes/03-who-threshold-and-small-denominators.png) (Zoomed to Eastern Cape, Free State & Western Cape)
  4. **Why Zero-Event Strata Break Standard Logit Pooling** — [`notes/04-zero-events-logit-vs-binomial-normal.png`](notes/04-zero-events-logit-vs-binomial-normal.png) (Zoomed to KwaZulu-Natal)
  5. **Four Guardrails for HIV Drug Resistance Genomics** — [`notes/05-four-hivdr-guardrails.png`](notes/05-four-hivdr-guardrails.png) (Zoomed to Tanzania’s 31 regions)
- **About the Data & Methods (`role:storyAbout`)** and **Sources & Credits (`role:storyCredits`)**.

---

## Five Workflows Included in `fieldwork-project.json.gz`

| # | Workflow Question | Widgets Used | Key Verified Findings |
| --- | --- | --- | --- |
| **1** | **Where did pretreatment HIVDR cross WHO’s 10% action threshold? (South Africa)** | `study_area`, `table_input`, `rate`, `apply_ruleset`, `join_table_to_area`, `spatial_autocorrelation`, `map_output`, `chart_output`, `table_output` | **Eastern Cape (16.0%, 4/25)** and **Free State (12.0%, 3/25)** crossed WHO’s 10% threshold; KwaZulu-Natal stood at **8.3%** (10/121). **0%** in Western Cape (`0/5`, `21.7%` completion) and Northern Cape (`0/1`) carried exact Clopper-Pearson upper 95% bounds of **48.9%** and **83.3%**. Moran’s *I* = **−0.181** (*z* = −0.31, *p* = 0.759; 0 local clusters). |
| **2** | **Which mutations drive pretreatment resistance across the 277 GenBank isolates?** | `table_input`, `case_series`, `select_rows`, `apply_ruleset`, `group_table`, `two_by_two`, `chart_output`, `table_output` | All 277 NCBI GenBank sequences (`KT892975–KT893251`) carry exact daily collection dates and **98.2% Subtype C** (`272/277`). **`K103N`** appeared in **16 of 25 (64%)** resistant isolates; **6 isolates** carried dual NNRTI + NRTI mutations (`4` `K65R`, `3` `M184V`). KwaZulu-Natal (`9.09%`, 11/121) vs. other 8 provinces (`8.97%`, 14/156) showed proportion ratio **1.01** (95% CI 0.48–2.15, Katz log). |
| **3** | **Why zero-event strata break naive pooling: Binomial-Normal vs. Logit** | `table_input`, `pool_estimates`, `table_output`, `chart_output` | Across 9 South African provinces × 3 classes (`13/27` zero-event strata, including **7/9** for PI): **Binomial-Normal GLMM** recovered **NNRTI 8.3%**, **NRTI 2.5%**, and **PI 0.7%** (matching crude `2/277 = 0.72%`; between-class *Q* = 17.17, *p* = 0.0002). **Logit (+0.5)** inflated rare PI PDR **3.8× to 2.7%** (1.0–7.1%). |
| **4** | **Acquired HIVDR in Tanzania (2004–2021): drug classes, age, and the dolutegravir era** | `table_input`, `select_rows`, `pool_estimates`, `table_output`, `chart_output` | Binomial-Normal pooled ADR across 25 cohorts: **NNRTI 87.1%** (*k* = 23, *I²* = 87%), **NRTI 75.8%** (*k* = 24, *I²* = 88%), **PI 5.1%** (*k* = 8), and post-2019 dolutegravir-era **INSTI 5.5%** (*k* = 4; between-class *Q* = 301.31, *p* < 0.0001). NNRTI ADR was higher in **Adults (91.3%)** than **Children (77.8%)** (*Q* = 6.32, *p* = 0.0119). |
| **5** | **Subnational HIV-1 subtype geography across Tanzania (31 regions)** | `study_area`, `table_input`, `select_rows`, `pool_estimates`, `rate`, `join_table_to_area`, `map_output`, `table_output` | Subtype C followed a sharp north-to-south gradient: **Mbeya 53.6%** (*k* = 3), **Morogoro 42.8%** (*k* = 3), **Dar es Salaam 35.1%** (*k* = 6), **Manyara 27.9%** (*k* = 2), and **Kilimanjaro 24.2%** (*k* = 5; between-region *Q* = 31.57, *p* < 0.0001), while **25 of 31** regions remain visibly unsampled. |

---

## Four Non-Negotiable HIVDR Guardrails

1. **Never pool pretreatment (PDR) with acquired (ADR) resistance.** PDR measures resistance among ART initiators (~8.3% NNRTI in South Africa) and triggers WHO’s 10% regimen-switch policy; ADR measures resistance among patients already failing therapy (~87.1% NNRTI in Tanzania). Mixing them averages two incompatible clinical populations.
2. **Audit denominators before reading 0% or blank regions.** Western Cape (`0/5`, `21.7%` sequencing completion) and Northern Cape (`0/1`) are compatible with true rates up to `48.9%` and `83.3%`, and 25 of Tanzania’s 31 regions have zero published subtype cohorts in Henerico et al. 2025.
3. **Never infer HIV transmission clusters from shared drug-resistance mutations.** Shared `K103N`, `M184V`, or `K65R` mutations frequently arise independently under identical antiretroviral selection (convergent evolution) and must be masked before phylogenetic clustering.
4. **Preserve provenance on derived counts and source-table anomalies.** Tanzania event counts are back-calculated from rounded Table 1 percentages (`back_calculated = yes`), and source anomalies (such as Crowell et al. printing `participants = 31 < genotyped = 185`, missing sampling years on two cohorts, and four distinct viral-load failure cutoffs from `50` to `1,000` copies/mL) are logged explicitly in `data/tanzania-adr-cohorts.csv`.

---

## Licensing & Provenance

- **Data (`data/*.csv`) & Story Map diagrams (`notes/*.png`):** Derived from Steegen et al. (*PLOS ONE* 2016, `PMC5132262`, **CC BY 4.0**), Henerico et al. (*Viruses* 2025, `PMC12390731`, **CC BY 4.0**), and public NCBI GenBank metadata (`KT892975–KT893251`, **INSDC public archive**) — **CC BY 4.0** (full text in [`LICENSE`](LICENSE)).
- **Boundaries (`geo/`):** geoBoundaries `gbOpen` snapshot `1c423398` — South Africa `ZAF/ADM1` (**CC BY 3.0 IGO**) and Tanzania `TZA/ADM1` (**CC BY 4.0**). Zero GADM non-commercial polygons are redistributed.
- **Scripts (`scripts/`):** Apache-2.0.
- Full SHA-256 digests, source URLs, spelling reconciliations (`Nothern Cape → Northern Cape`, `Dar-es-salaam → Dar es Salaam`), and data-quality notes are recorded in [`provenance.json`](provenance.json) and [`NOTICE.txt`](NOTICE.txt).

---

## Reproducing Locally

```bash
# 1. Regenerate data/ and geo/ from the pinned public source archives
python3 scripts/prepare.py --source-dir /path/to/pinned/raw/files

# 2. Re-render the five 580 px portrait mental-model diagrams in notes/
node scripts/render-diagrams.mjs

# 3. Rebuild and headlessly verify fieldwork-project.json.gz (5 workflows + Story Map + round-trip)
node scripts/build-project.mjs
```
