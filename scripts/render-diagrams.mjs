#!/usr/bin/env node
/**
 * Render 3 crisp portrait (580px, 2x HiDPI = 1160px) conceptual mental-model
 * diagrams for the Africa HIV Drug Resistance (HIVDR) Story Map.
 *
 * Principle: ONLY conceptual frameworks (problem decomposition, clinical
 * stratification logic, and epistemic guardrails) live as static diagrams in
 * notes/. Every data graph (provincial 95% CIs, monthly isolate curve, K103N
 * breakdown, Binomial-Normal vs. Logit (+0.5) comparison, Tanzania ADR by drug
 * class and age) is generated LIVE by the Fieldwork workflows themselves.
 */
import {chromium} from '/Users/hermantolentino/workspace/digitaltwin-ph/fieldwork-batch/node_modules/playwright/index.mjs';
import {mkdirSync, statSync} from 'node:fs';
import {join} from 'node:path';

const OUT = '/Users/hermantolentino/workspace/digitaltwin-ph/example-2025-africa-hiv-drug-resistance/notes';
mkdirSync(OUT, {recursive: true});

const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 580px;
    background: #fcfcfb;
    color: #162129;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, Helvetica, Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .card {
    width: 580px;
    padding: 24px 24px 20px 24px;
    background: #fcfcfb;
    border: 1.5px solid #d5dfe3;
    border-radius: 14px;
  }
  .eyebrow {
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #0e5a4f;
    margin-bottom: 6px;
  }
  h1 {
    font-size: 22px;
    line-height: 1.22;
    font-weight: 800;
    color: #10202b;
    margin-bottom: 8px;
  }
  .lead {
    font-size: 14.5px;
    line-height: 1.48;
    color: #364754;
    margin-bottom: 18px;
  }
  .sec-label {
    font-size: 11.5px;
    font-weight: 800;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: #4f6473;
    margin-bottom: 8px;
  }
  .footer {
    margin-top: 16px;
    padding-top: 10px;
    border-top: 1px solid #dfe7ea;
    display: flex;
    justify-content: space-between;
    font-size: 12px;
    color: #5b6d7a;
  }
  .pill {
    display: inline-block;
    font-size: 11.5px;
    font-weight: 700;
    padding: 3px 9px;
    border-radius: 999px;
    white-space: nowrap;
  }
  .pill-teal { background: #e1f3ef; color: #0b5a4e; }
  .pill-blue { background: #e5effc; color: #194d8c; }
  .pill-amber { background: #fdf0d5; color: #8a4b00; }
  .pill-red { background: #fde6e6; color: #9c1f1f; }
  .pill-slate { background: #eaf0f4; color: #364a59; }
  .callout {
    margin-top: 14px;
    padding: 12px 14px;
    border-radius: 10px;
    background: #eef7f5;
    border: 1px solid #9bd1c5;
    font-size: 13.5px;
    line-height: 1.45;
    color: #0e3d36;
  }
  .callout-warn {
    background: #fff4f2;
    border: 1px solid #efb4ac;
    color: #701d16;
  }
  code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 12.5px;
    background: #eef2f5;
    padding: 1px 5px;
    border-radius: 4px;
    color: #162129;
  }
`;

// =========================================================================
// DIAGRAM 1 OF 3: Problem Decomposition — 3 Shared Open Inputs -> 5 Workflows
// =========================================================================
const d1 = `
<div class="card">
  <div class="eyebrow">Diagram 1 of 3 · Problem Decomposition</div>
  <h1>Breaking One HIVDR Question into Five Auditable Parts</h1>
  <p class="lead">Answering a multi-country HIV drug resistance synthesis means separating <strong>pretreatment</strong> from <strong>acquired</strong> resistance and splitting three open inputs into five focused workflows.</p>

  <div class="sec-label">3 Open Evidence Inputs (Zero Controlled-Access Data)</div>
  <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; margin-bottom:10px;">
    <div style="background:#fff; border:1.2px solid #96b0be; border-top:3.5px solid #0e5a4f; border-radius:9px; padding:10px;">
      <div style="font-size:13.5px; font-weight:800; color:#10202b;">277 SA Isolates</div>
      <div style="font-size:12px; color:#425563; line-height:1.35; margin-top:3px;">Steegen 2016 + GenBank KT892975–3251</div>
    </div>
    <div style="background:#fff; border:1.2px solid #96b0be; border-top:3.5px solid #0e5a4f; border-radius:9px; padding:10px;">
      <div style="font-size:13.5px; font-weight:800; color:#10202b;">25 TZ Cohorts</div>
      <div style="font-size:12px; color:#425563; line-height:1.35; margin-top:3px;">Henerico 2025 ADR &amp; subtypes (2004–21)</div>
    </div>
    <div style="background:#fff; border:1.2px solid #96b0be; border-top:3.5px solid #0e5a4f; border-radius:9px; padding:10px;">
      <div style="font-size:13.5px; font-weight:800; color:#10202b;">40 ADM1 Units</div>
      <div style="font-size:12px; color:#425563; line-height:1.35; margin-top:3px;">ZAF 9 provinces · TZA 31 regions</div>
    </div>
  </div>

  <div style="text-align:center; font-size:12.5px; font-weight:700; color:#0e5a4f; margin:6px 0 10px;">
    ▼ &nbsp; Split into 5 focused workflows (every graph built live) &nbsp; ▼
  </div>

  <style>
    .part { display:grid; grid-template-columns:30px 1fr; gap:10px; background:#fff; border:1px solid #cdd9df; border-radius:10px; padding:10px 12px; margin-bottom:8px; align-items:start; }
    .num { width:26px; height:26px; border-radius:50%; background:#0e5a4f; color:#fff; font-weight:800; font-size:13px; display:flex; align-items:center; justify-content:center; margin-top:1px; }
    .ptop { display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:3px; }
    .pq { font-size:13.5px; font-weight:800; color:#10202b; }
    .pans { font-size:12.5px; line-height:1.4; color:#384a57; }
  </style>

  <div class="part">
    <div class="num">1</div>
    <div>
      <div class="ptop"><span class="pq">Where did PDR cross WHO’s 10% line?</span><span class="pill pill-red">WHO Rules · Map · CIs</span></div>
      <div class="pans">Maps sequencing completion &amp; NNRTI PDR across 9 provinces alongside exact 95% Clopper-Pearson confidence intervals.</div>
    </div>
  </div>

  <div class="part">
    <div class="num">2</div>
    <div>
      <div class="ptop"><span class="pq">Which mutations drive pretreatment DR?</span><span class="pill pill-blue">Rules · 2×2 · Series</span></div>
      <div class="pans">Tracks exact daily GenBank dates, classifies <strong>K103N</strong> (16/25 = 64%), and tests KwaZulu-Natal vs. other provinces.</div>
    </div>
  </div>

  <div class="part">
    <div class="num">3</div>
    <div>
      <div class="ptop"><span class="pq">Why do zero-event strata break pooling?</span><span class="pill pill-amber">Binomial-Normal vs Logit</span></div>
      <div class="pans">Stacks live <code>binomial-normal</code> and <code>logit (+0.5)</code> pools side-by-side to expose 3.8× PI inflation directly from the data.</div>
    </div>
  </div>

  <div class="part">
    <div class="num">4</div>
    <div>
      <div class="ptop"><span class="pq">How high is acquired DR in Tanzania?</span><span class="pill pill-teal">Pool by Class &amp; Age</span></div>
      <div class="pans">Pools ADR separately across NNRTI, NRTI, PI, and post-2019 dolutegravir-era INSTI cohorts, plus Adults vs. Children.</div>
    </div>
  </div>

  <div class="part" style="margin-bottom:0;">
    <div class="num">5</div>
    <div>
      <div class="ptop"><span class="pq">Does viral subtype vary within a country?</span><span class="pill pill-slate">Subtypes · Map</span></div>
      <div class="pans">Maps Tanzania’s north-to-south Subtype C gradient across 6 surveyed regions while leaving 25 unsampled regions blank.</div>
    </div>
  </div>

  <div class="callout">
    <strong>Core mental model:</strong> Separate <em>PDR</em> from <em>ADR</em>, read <em>WHO thresholds</em> beside <em>sample size</em>, and use <em>binomial-normal</em> when rare drug classes have zero-event strata.
  </div>

  <div class="footer">
    <span>Steegen 2016 · Henerico 2025 (CC BY 4.0)</span>
    <span>GenBank INSDC · geoBoundaries</span>
  </div>
</div>
`;

// =========================================================================
// DIAGRAM 2 OF 3: Conceptual Clinical & Surveillance Distinction (PDR vs ADR)
// Pure conceptual framework — zero plotted data bars!
// =========================================================================
const d2 = `
<div class="card">
  <div class="eyebrow">Diagram 2 of 3 · Non-Negotiable Stratification</div>
  <h1>Pretreatment (PDR) vs. Acquired (ADR): Two Clinical Worlds</h1>
  <p class="lead">Before pooling a single study, ask <strong>who was sampled</strong>. Patients starting ART and patients failing ART measure completely different biological processes — pooling them yields a meaningless middle number.</p>

  <style>
    .world-card { background:#fff; border:1.3px solid #cdd9df; border-radius:11px; padding:13px 15px; margin-bottom:10px; }
    .world-head { display:flex; justify-content:space-between; align-items:center; margin-bottom:9px; padding-bottom:7px; border-bottom:1px solid #e6edf0; }
    .world-title { font-size:15.5px; font-weight:800; color:#10202b; }
    .meta-grid { display:grid; grid-template-columns:118px 1fr; gap:5px 10px; font-size:13px; line-height:1.4; }
    .mk { font-weight:700; color:#4f6473; }
    .mv { color:#1d2b36; }
    .barrier {
      margin: 10px 0;
      padding: 10px 14px;
      border-radius: 9px;
      background: #fff3f2;
      border: 1.5px dashed #d65147;
      text-align: center;
      font-size: 13px;
      font-weight: 800;
      color: #8f1c14;
    }
  </style>

  <div class="world-card" style="border-top:4px solid #0e5a4f;">
    <div class="world-head">
      <div class="world-title">Pretreatment Drug Resistance (PDR)</div>
      <span class="pill pill-teal">Before starting ART</span>
    </div>
    <div class="meta-grid">
      <div class="mk">Who is sampled</div>
      <div class="mv">People <strong>initiating or re-initiating</strong> first-line antiretroviral therapy (ART-naive or prior short exposure).</div>
      <div class="mk">Biological driver</div>
      <div class="mv"><strong>Transmitted resistant virus</strong> circulating in the community plus unreported prior drug exposure.</div>
      <div class="mk">Policy decision</div>
      <div class="mv">Triggers <strong>WHO’s 10% national regimen-switch rule</strong> (e.g., replacing EFV/NVP first-line with dolutegravir).</div>
      <div class="mk">In this Story Map</div>
      <div class="mv"><strong>Workflows 1–3</strong> (South Africa 9-province survey, 277 GenBank sequences).</div>
    </div>
  </div>

  <div class="barrier">
    ⛔ &nbsp; NEVER POOL PDR AND ADR INTO ONE COMBINED ESTIMATE &nbsp; ⛔<br>
    <span style="font-weight:500; font-size:12px; color:#732018;">Combining initiating and failing patients averages two incompatible denominators (~10× apart).</span>
  </div>

  <div class="world-card" style="border-top:4px solid #b8500b; margin-bottom:0;">
    <div class="world-head">
      <div class="world-title">Acquired Drug Resistance (ADR)</div>
      <span class="pill pill-amber">During virological failure</span>
    </div>
    <div class="meta-grid">
      <div class="mk">Who is sampled</div>
      <div class="mv">People <strong>already on ART with unsuppressed viral load</strong> (defined by each cohort’s failure cutoff: 50–1,000 copies/mL).</div>
      <div class="mk">Biological driver</div>
      <div class="mv"><strong>In-host evolutionary selection</strong> under ongoing drug pressure, adherence interruptions, or stock-outs.</div>
      <div class="mk">Policy decision</div>
      <div class="mv">Guides <strong>second-line/third-line switches</strong>, adherence support, and post-2019 <strong>dolutegravir (INSTI)</strong> surveillance.</div>
      <div class="mk">In this Story Map</div>
      <div class="mv"><strong>Workflows 4–5</strong> (Tanzania 25-cohort synthesis, 2004–2021).</div>
    </div>
  </div>

  <div class="callout">
    <strong>Workflow check:</strong> Compare the live charts in <strong>Workflow 3</strong> (South Africa PDR) and <strong>Workflow 4</strong> (Tanzania ADR) side by side — keeping them in separate workflows makes the clinical boundary impossible to blur.
  </div>

  <div class="footer">
    <span>WHO HIVDR Surveillance Framework</span>
    <span>Experiment 245 · Stratification Guardrail</span>
  </div>
</div>
`;

// =========================================================================
// DIAGRAM 3 OF 3: Four Non-Negotiable Guardrails for HIVDR Genomics
// =========================================================================
const d3 = `
<div class="card">
  <div class="eyebrow">Diagram 3 of 3 · Epistemic Guardrails</div>
  <h1>Four Guardrails for HIV Drug Resistance Genomics</h1>
  <p class="lead">HIV resistance sequences are powerful public-health evidence — but four recurring traps turn routine surveillance tables into wrong policy conclusions.</p>

  <style>
    .gcard { background:#fff; border:1px solid #cdd9df; border-left:4px solid #0e5a4f; border-radius:10px; padding:11px 13px; margin-bottom:10px; }
    .ghead { display:flex; align-items:center; gap:8px; margin-bottom:4px; }
    .gnum { width:22px; height:22px; border-radius:50%; background:#10202b; color:#fff; font-size:12px; font-weight:800; display:flex; align-items:center; justify-content:center; flex:none; }
    .gtitle { font-size:14px; font-weight:800; color:#10202b; }
    .gbody { font-size:12.5px; line-height:1.42; color:#384a57; padding-left:30px; }
    .gwarn { border-left-color: #c22e2e; }
    .gamber { border-left-color: #c7640a; }
    .gblue { border-left-color: #1f5fa6; }
  </style>

  <div class="gcard gwarn">
    <div class="ghead"><div class="gnum">1</div><div class="gtitle">Never pool Pretreatment (PDR) with Acquired (ADR)</div></div>
    <div class="gbody">ART initiators and patients failing therapy occupy different clinical regimes. Fieldwork separates South Africa PDR (Workflows 1–3) from Tanzania ADR (Workflow 4) by design.</div>
  </div>

  <div class="gcard gamber">
    <div class="ghead"><div class="gnum">2</div><div class="gtitle">Audit denominators before reading 0% or blank regions</div></div>
    <div class="gbody">Small denominators create huge uncertainty intervals, and unsampled regions are surveillance gaps — never proof of zero resistance. Always read counts, completion %, and exact intervals first.</div>
  </div>

  <div class="gcard gblue">
    <div class="ghead"><div class="gnum">3</div><div class="gtitle">Never infer transmission clusters from shared DRM sites</div></div>
    <div class="gbody">Patients on the same drugs independently evolve identical mutations (<code>K103N</code>, <code>M184V</code>, <code>K65R</code>). Drug-resistance codons must be masked before molecular clustering, and genetic closeness never proves direction of transmission.</div>
  </div>

  <div class="gcard" style="margin-bottom:0;">
    <div class="ghead"><div class="gnum">4</div><div class="gtitle">Flag back-calculated counts, cutoffs, and source typos</div></div>
    <div class="gbody">Published reviews mix viral-load failure cutoffs (<code>50</code>–<code>1,000</code> copies/mL), print rounded percentages, and occasionally contain upstream table typos (e.g., Crowell et al. <code>31 &lt; 185</code>). Log every anomaly explicitly in provenance.</div>
  </div>

  <div class="callout">
    <strong>De-identification &amp; open licences:</strong> Every dataset here is aggregated or public INSDC GenBank metadata (CC BY 4.0 / CC BY 3.0 IGO) — zero controlled-access cohorts and zero individual identifiers.
  </div>

  <div class="footer">
    <span>Fieldwork 0.228.0 · HIVDR Story Map</span>
    <span>Experiments 245 &amp; 249</span>
  </div>
</div>
`;

const diagrams = [
  ['01-hivdr-mental-model-five-parts.png', d1],
  ['02-pdr-vs-adr-clinical-framework.png', d2],
  ['03-four-hivdr-guardrails.png', d3],
];

const browser = await chromium.launch();
const context = await browser.newContext({viewport: {width: 580, height: 1400}, deviceScaleFactor: 2});
const page = await context.newPage();

for (const [filename, body] of diagrams) {
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}</style></head><body>${body}</body></html>`, {waitUntil: 'load'});
  const card = page.locator('.card');
  const box = await card.boundingBox();
  const outPath = join(OUT, filename);
  await card.screenshot({path: outPath});
  const bytes = statSync(outPath).size;
  console.log(`Rendered ${filename}: ${Math.round(box.width)}×${Math.round(box.height)}px (${bytes.toLocaleString()} bytes)`);
}

await browser.close();
