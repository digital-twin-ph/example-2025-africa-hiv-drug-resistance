#!/usr/bin/env node
/**
 * Deterministically renders five plain-language mental-model diagrams to notes/*.png
 * for the Africa HIV Drug Resistance (HIVDR) genomic epidemiology Story Map.
 *
 * Designed as 580px single-column portrait cards (rendered at 2x HiDPI = 1160px)
 * so every label is legible both inline in Fieldwork's ~340px Story Map narrative rail
 * and full-width inside the click-to-enlarge modal dialog.
 */
import {mkdirSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from '/Users/hermantolentino/workspace/digitaltwin-ph/fieldwork-batch/node_modules/playwright/index.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = dirname(__dirname);
const NOTES_DIR = join(REPO, 'notes');
mkdirSync(NOTES_DIR, {recursive: true});

const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 580px;
    background: #fafaf7;
    color: #0f172a;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .canvas {
    width: 580px;
    padding: 22px 24px 20px;
    background: #fafaf7;
    border: 1.5px solid #cbd5e1;
  }
  .kicker {
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    color: #0f5c52;
    margin-bottom: 5px;
  }
  h1 {
    font-size: 22px;
    line-height: 1.2;
    font-weight: 800;
    color: #0f172a;
    margin-bottom: 8px;
  }
  .lead {
    font-size: 14.5px;
    line-height: 1.45;
    color: #334155;
    margin-bottom: 16px;
  }
  .sec-label {
    font-size: 12px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #475569;
    margin-bottom: 8px;
  }
  .footer-note {
    margin-top: 15px;
    padding-top: 10px;
    border-top: 1px solid #cbd5e1;
    font-size: 12px;
    line-height: 1.38;
    color: #475569;
    display: flex;
    justify-content: space-between;
    gap: 10px;
  }
  .pill {
    display: inline-block;
    padding: 2px 9px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 700;
    white-space: nowrap;
  }
  .pill-teal { background: #ccfbf1; color: #115e59; }
  .pill-amber { background: #fef3c7; color: #92400e; }
  .pill-red { background: #fee2e2; color: #991b1b; }
  .pill-blue { background: #dbeafe; color: #1e40af; }
  .pill-slate { background: #e2e8f0; color: #334155; }
`;

function pageHtml(body, extraCss = '') {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><style>${BASE_CSS}\n${extraCss}</style></head>
<body><div class="canvas" id="root">${body}</div></body>
</html>`;
}

// ---------------------------------------------------------------------------
// DIAGRAM 1: Breaking One HIVDR Question into Five Auditable Parts
// ---------------------------------------------------------------------------
const diagram1 = pageHtml(`
  <div class="kicker">Diagram 1 of 5 · Problem Decomposition</div>
  <h1>Breaking One HIVDR Question into Five Auditable Parts</h1>
  <p class="lead">
    Answering a multi-country HIV drug resistance synthesis means separating <strong>pretreatment</strong> from <strong>acquired</strong> resistance and splitting three open inputs into five focused workflows.
  </p>

  <div class="sec-label">3 Open Evidence Inputs (Zero Controlled-Access Data)</div>
  <div class="inputs-row">
    <div class="in-chip">
      <strong>277 SA Isolates</strong>
      <span>Steegen 2016 + GenBank KT892975–3251</span>
    </div>
    <div class="in-chip">
      <strong>25 TZ Cohorts</strong>
      <span>Henerico 2025 ADR &amp; subtypes (2004–21)</span>
    </div>
    <div class="in-chip">
      <strong>40 ADM1 Units</strong>
      <span>ZAF 9 provinces · TZA 31 regions</span>
    </div>
  </div>

  <div class="down-arrow">▼ &nbsp; Split into 5 focused workflows &nbsp; ▼</div>

  <div class="parts">
    <div class="part">
      <div class="num">1</div>
      <div class="pbody">
        <div class="phead"><strong>Where did PDR cross WHO’s 10% line?</strong> <span class="pill pill-red">WHO Rules · Map</span></div>
        <div class="pans">Eastern Cape (16.0%) &amp; Free State (12.0%) exceed 10%; Western Cape (0/5) &amp; Northern Cape (0/1) have sparse denominators.</div>
      </div>
    </div>

    <div class="part">
      <div class="num">2</div>
      <div class="pbody">
        <div class="phead"><strong>Which mutations drive pretreatment DR?</strong> <span class="pill pill-blue">Rules · 2×2 · Series</span></div>
        <div class="pans"><strong>K103N</strong> appears in 16/25 resistant isolates (64%); 6 carry dual NNRTI+NRTI mutations (incl. K65R, M184V).</div>
      </div>
    </div>

    <div class="part">
      <div class="num">3</div>
      <div class="pbody">
        <div class="phead"><strong>Why do zero-event strata break pooling?</strong> <span class="pill pill-amber">Binomial-Normal</span></div>
        <div class="pans">On South Africa PI PDR (7/9 provinces at 0), <code>logit + 0.5</code> inflates <strong>0.72% → 2.73%</strong> (3.8×).</div>
      </div>
    </div>

    <div class="part">
      <div class="num">4</div>
      <div class="pbody">
        <div class="phead"><strong>How high is acquired DR in Tanzania?</strong> <span class="pill pill-teal">Pool by Class &amp; Age</span></div>
        <div class="pans">NNRTI ADR hits <strong>87.1%</strong> (Adults 91.3% vs. Children 77.8%, p = 0.012); post-2019 TLD cohorts show <strong>5.5% INSTI ADR</strong>.</div>
      </div>
    </div>

    <div class="part">
      <div class="num">5</div>
      <div class="pbody">
        <div class="phead"><strong>Does viral subtype vary within a country?</strong> <span class="pill pill-slate">Subtypes · Map</span></div>
        <div class="pans">Tanzania Subtype C spans <strong>53.6%</strong> (Mbeya) to <strong>24.2%</strong> (Kilimanjaro, Q = 31.6) vs. South Africa’s 98.2% C.</div>
      </div>
    </div>
  </div>

  <div class="takeaway">
    <strong>Core mental model:</strong> Separate <em>PDR from ADR</em>, test <em>WHO thresholds beside sample size</em>, and use <em>binomial-normal</em> when rare drug classes have zero-event strata.
  </div>
  <div class="footer-note">
    <span>Steegen 2016 · Henerico 2025 (CC BY 4.0)</span>
    <span>GenBank INSDC · geoBoundaries</span>
  </div>
`, `
  .inputs-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .in-chip { background: #ffffff; border: 1.5px solid #94a3b8; border-top: 4px solid #0f5c52; border-radius: 8px; padding: 10px 10px; }
  .in-chip strong { display: block; font-size: 13.5px; color: #0f172a; margin-bottom: 3px; }
  .in-chip span { display: block; font-size: 12px; line-height: 1.32; color: #334155; }
  .down-arrow { text-align: center; font-size: 12.5px; font-weight: 800; color: #0f5c52; padding: 10px 0; letter-spacing: 0.03em; }
  .parts { display: flex; flex-direction: column; gap: 8px; }
  .part { display: flex; align-items: flex-start; gap: 11px; background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; }
  .num { flex: 0 0 28px; height: 28px; border-radius: 50%; background: #0f5c52; color: #ffffff; font-size: 14px; font-weight: 800; display: flex; align-items: center; justify-content: center; margin-top: 1px; }
  .pbody { flex: 1; }
  .phead { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 14px; color: #0f172a; margin-bottom: 3px; }
  .pans { font-size: 13px; line-height: 1.38; color: #334155; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; background: #f1f5f9; padding: 1px 4px; border-radius: 3px; }
  .takeaway { margin-top: 13px; background: #f0fdfa; border: 1.5px solid #5eead4; border-radius: 8px; padding: 11px 13px; font-size: 13.5px; line-height: 1.42; color: #115e59; }
`);

// ---------------------------------------------------------------------------
// DIAGRAM 2: PDR vs. ADR — Two Different Worlds That Must Never Be Pooled
// ---------------------------------------------------------------------------
const diagram2 = pageHtml(`
  <div class="kicker">Diagram 2 of 5 · Non-Negotiable Stratification</div>
  <h1>Pretreatment (PDR) vs. Acquired (ADR): Two Different Worlds</h1>
  <p class="lead">
    People <strong>starting ART</strong> and people <strong>failing ART</strong> measure completely different biological processes. Pooling them produces a meaningless middle number.
  </p>

  <div class="world-card pdr">
    <div class="whead">
      <div><strong>Pretreatment Drug Resistance (PDR)</strong><span>South Africa · 9 provinces · n = 277 initiating ART</span></div>
      <span class="pill pill-teal">Before treatment</span>
    </div>
    <div class="brow"><div class="blbl">NNRTI (EFV / NVP) <strong>8.3%</strong> <span>CI 5.2–13.0%</span></div><div class="track"><div class="fill teal" style="width:8.3%"></div></div></div>
    <div class="brow"><div class="blbl">NRTI (TDF / 3TC) <strong>2.5%</strong> <span>CI 1.1–5.9%</span></div><div class="track"><div class="fill teal" style="width:2.5%"></div></div></div>
    <div class="brow"><div class="blbl">PI (LPV/r / ATV/r) <strong>0.7%</strong> <span>CI 0.1–3.6%</span></div><div class="track"><div class="fill teal" style="width:1.2%"></div></div></div>
    <div class="wfoot">Policy lens: WHO triggers a national first-line regimen switch once NNRTI PDR reaches <strong>10%</strong>.</div>
  </div>

  <div class="chasm">↕ &nbsp; 10.5× difference in NNRTI resistance — NEVER pool PDR with ADR &nbsp; ↕</div>

  <div class="world-card adr">
    <div class="whead">
      <div><strong>Acquired Drug Resistance (ADR)</strong><span>Tanzania · 25 cohorts · patients with virological failure</span></div>
      <span class="pill pill-amber">During failure</span>
    </div>
    <div class="brow"><div class="blbl">NNRTI (k = 23 cohorts) <strong>87.1%</strong> <span>CI 80.1–91.9%</span></div><div class="track"><div class="fill amber" style="width:87.1%"></div></div></div>
    <div class="brow"><div class="blbl">NRTI (k = 24 cohorts) <strong>75.8%</strong> <span>CI 67.1–82.8%</span></div><div class="track"><div class="fill amber" style="width:75.8%"></div></div></div>
    <div class="brow"><div class="blbl">INSTI / DTG era (k = 4) <strong>5.5%</strong> <span>CI 2.4–12.0%</span></div><div class="track"><div class="fill blue" style="width:5.5%"></div></div></div>
    <div class="brow"><div class="blbl">PI (k = 8 cohorts) <strong>5.1%</strong> <span>CI 2.6–9.6%</span></div><div class="track"><div class="fill slate" style="width:5.1%"></div></div></div>
    <div class="wfoot">Policy lens: High NNRTI/NRTI ADR drove the 2019 move to dolutegravir (TLD); surveillance now watches emerging INSTI mutations (<strong>G118R, R263K</strong>).</div>
  </div>

  <div class="footer-note">
    <span>Fieldwork binomial-normal GLMM</span>
    <span>ADR between-class Q = 301.3 (p &lt; 0.0001)</span>
  </div>
`, `
  .world-card { background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 10px; padding: 14px 15px; }
  .world-card.pdr { border-top: 4px solid #0f5c52; }
  .world-card.adr { border-top: 4px solid #b45309; }
  .whead { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 12px; }
  .whead strong { display: block; font-size: 15.5px; color: #0f172a; }
  .whead span { font-size: 12.5px; color: #475569; }
  .brow { margin-bottom: 9px; }
  .blbl { display: flex; justify-content: space-between; align-items: baseline; font-size: 13.5px; margin-bottom: 4px; color: #1e293b; }
  .blbl strong { color: #0f172a; margin-left: 6px; font-variant-numeric: tabular-nums; }
  .blbl span { margin-left: auto; font-size: 12px; color: #475569; font-variant-numeric: tabular-nums; }
  .track { height: 14px; background: #f1f5f9; border-radius: 999px; overflow: hidden; border: 1px solid #cbd5e1; }
  .fill { height: 100%; border-radius: 999px; }
  .fill.teal { background: #0f5c52; }
  .fill.amber { background: #b45309; }
  .fill.blue { background: #1d4ed8; }
  .fill.slate { background: #475569; }
  .wfoot { margin-top: 10px; padding-top: 8px; border-top: 1px dashed #cbd5e1; font-size: 12.5px; line-height: 1.4; color: #334155; }
  .chasm { text-align: center; font-size: 12.5px; font-weight: 800; color: #991b1b; background: #fef2f2; border: 1.5px solid #fca5a5; border-radius: 8px; padding: 8px 10px; margin: 11px 0; }
`);

// ---------------------------------------------------------------------------
// DIAGRAM 3: WHO 10% Threshold Meets Small Denominators (South Africa)
// ---------------------------------------------------------------------------
const provs = [
  {name: 'Eastern Cape', ev: 4, n: 25, assigned: 26, pct: 16.0, ci: '5.8–35.3%', cls: 'red', tag: '≥ 10% action'},
  {name: 'Free State', ev: 3, n: 25, assigned: 25, pct: 12.0, ci: '3.3–30.8%', cls: 'red', tag: '≥ 10% action'},
  {name: 'KwaZulu-Natal', ev: 10, n: 121, assigned: 129, pct: 8.3, ci: '4.4–14.7%', cls: 'amber', tag: '5–10% moderate'},
  {name: 'Limpopo', ev: 1, n: 13, assigned: 16, pct: 7.7, ci: '0.0–35.4%', cls: 'amber', tag: '5–10% moderate'},
  {name: 'North West', ev: 1, n: 13, assigned: 36, pct: 7.7, ci: '0.0–35.4%', cls: 'amber', tag: '36% sequenced'},
  {name: 'Gauteng', ev: 3, n: 47, assigned: 53, pct: 6.4, ci: '1.6–17.8%', cls: 'amber', tag: '5–10% moderate'},
  {name: 'Mpumalanga', ev: 1, n: 27, assigned: 27, pct: 3.7, ci: '0.0–19.8%', cls: 'teal', tag: '< 5% low'},
  {name: 'Western Cape', ev: 0, n: 5, assigned: 23, pct: 0.0, ci: '0.0–48.9%', cls: 'slate', tag: 'n = 5 (22% seq)'},
  {name: 'Northern Cape', ev: 0, n: 1, assigned: 1, pct: 0.0, ci: '0.0–83.3%', cls: 'slate', tag: 'n = 1 (sparse)'},
];
// Scale bars to max 25% so WHO 10% sits at 40% and Eastern Cape (16%) ends at 64%, leaving wide room for % labels!
const provRows = provs.map(p => `
  <div class="prow">
    <div class="pname"><strong>${p.name}</strong><span>${p.ev}/${p.n} · CI ${p.ci}</span></div>
    <div class="ptrack">
      <div class="who-line"></div>
      <div class="pbar ${p.cls}" style="width:${Math.min(100, (p.pct / 25) * 100)}%"></div>
      <span class="pval">${p.pct.toFixed(1)}%</span>
    </div>
    <div class="ptag"><span class="pill pill-${p.cls}">${p.tag}</span></div>
  </div>
`).join('');

const diagram3 = pageHtml(`
  <div class="kicker">Diagram 3 of 5 · Workflow 1 Policy Trigger</div>
  <h1>WHO’s 10% Action Line Meets Small Denominators</h1>
  <p class="lead">
    South Africa’s first national survey sequenced <strong>277 of 336</strong> assigned samples (82.4%). Two provinces crossed WHO’s 10% NNRTI line — while two “0%” provinces barely had enough sequences to rule out 50–83%.
  </p>

  <div class="chart-card">
    <div class="chead">
      <span>Province (NNRTI events / sequenced)</span>
      <span class="who-key">--- WHO 10% threshold</span>
    </div>
    ${provRows}
  </div>

  <div class="callout-amber">
    <strong>Why the ruleset flags sparse denominators separately:</strong> Western Cape had <strong>23 assigned samples</strong> but only <strong>5 available sequences (21.7%)</strong>, and Northern Cape had <strong>n = 1</strong>. Calling “0/1” low risk without flagging sample size hides an 83.3% upper confidence bound.
  </div>

  <div class="footer-note">
    <span>Steegen et al., PLOS ONE 2016 (PMC5132262, Table 1)</span>
    <span>277/277 GenBank KT892975–3251</span>
  </div>
`, `
  .chart-card { background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 10px; padding: 12px 14px; display: flex; flex-direction: column; gap: 9px; }
  .chead { display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; color: #475569; padding-bottom: 4px; border-bottom: 1px solid #e2e8f0; }
  .who-key { color: #b91c1c; font-weight: 800; }
  .prow { display: grid; grid-template-columns: 158px 1fr 112px; align-items: center; gap: 8px; }
  .pname strong { display: block; font-size: 13px; color: #0f172a; line-height: 1.2; }
  .pname span { display: block; font-size: 11px; color: #475569; font-variant-numeric: tabular-nums; }
  .ptrack { position: relative; height: 22px; background: #f1f5f9; border-radius: 5px; border: 1px solid #cbd5e1; display: flex; align-items: center; overflow: hidden; }
  .who-line { position: absolute; left: 40%; top: 0; bottom: 0; border-left: 2px dashed #b91c1c; z-index: 2; }
  .pbar { height: 100%; }
  .pbar.red { background: #dc2626; }
  .pbar.amber { background: #d97706; }
  .pbar.teal { background: #0f766e; }
  .pbar.slate { background: #94a3b8; }
  .pval { position: absolute; right: 6px; font-size: 11.5px; font-weight: 800; color: #0f172a; z-index: 3; font-variant-numeric: tabular-nums; }
  .ptag { text-align: right; }
  .callout-amber { margin-top: 13px; background: #fffbeb; border: 1.5px solid #fcd34d; border-radius: 8px; padding: 11px 13px; font-size: 13px; line-height: 1.42; color: #78350f; }
`);

// ---------------------------------------------------------------------------
// DIAGRAM 4: Why Zero-Event Strata Break Naive Pooling (Experiment 245)
// ---------------------------------------------------------------------------
const diagram4 = pageHtml(`
  <div class="kicker">Diagram 4 of 5 · Workflow 3 Meta-Analysis Method</div>
  <h1>Why Zero-Event Studies Break Naive Logit Pooling</h1>
  <p class="lead">
    Rare drug resistance (protease inhibitors or dolutegravir) produces many <strong>0-event strata</strong>. Adding <code>+0.5</code> to every zero cell makes rare resistance look nearly <strong>4× more common</strong>.
  </p>

  <div class="comp-card">
    <div class="leg-row">
      <span><i class="sw teal"></i> <strong>Binomial-normal GLMM</strong> (exact, no +0.5)</span>
      <span><i class="sw red"></i> <strong>Logit + 0.5</strong> (inverse-variance)</span>
    </div>

    <div class="grp">
      <div class="gtitle"><strong>NNRTI PDR</strong> <span>23 / 277 crude = 8.30% · 2 zero provinces</span></div>
      <div class="pair">
        <div class="pline"><span class="mlbl">Binomial-normal</span><div class="mtrack"><div class="mbar teal" style="width:55%"></div></div><strong>8.30%</strong></div>
        <div class="pline"><span class="mlbl">Logit (+0.5)</span><div class="mtrack"><div class="mbar red" style="width:61%"></div></div><strong>9.13%</strong></div>
      </div>
    </div>

    <div class="grp">
      <div class="gtitle"><strong>NRTI PDR</strong> <span>7 / 277 crude = 2.53% · 4 zero provinces</span></div>
      <div class="pair">
        <div class="pline"><span class="mlbl">Binomial-normal</span><div class="mtrack"><div class="mbar teal" style="width:17%"></div></div><strong>2.53%</strong></div>
        <div class="pline"><span class="mlbl">Logit (+0.5)</span><div class="mtrack"><div class="mbar red" style="width:23.5%"></div></div><strong>3.52%</strong></div>
      </div>
    </div>

    <div class="grp hl">
      <div class="gtitle"><strong>PI PDR</strong> <span>2 / 277 crude = 0.72% · <strong>7 of 9 provinces at zero!</strong></span></div>
      <div class="pair">
        <div class="pline"><span class="mlbl">Binomial-normal</span><div class="mtrack"><div class="mbar teal" style="width:4.8%"></div></div><strong class="ok">0.72%</strong></div>
        <div class="pline"><span class="mlbl">Logit (+0.5)</span><div class="mtrack"><div class="mbar red" style="width:18.2%"></div></div><strong class="warn">2.73% (3.8×)</strong></div>
      </div>
    </div>
  </div>

  <div class="explain">
    <strong>What went wrong with +0.5?</strong> In Northern Cape (<code>0/1</code>), adding 0.5 turns <code>0%</code> into <code>0.5/2 = 25%</code>; in Western Cape (<code>0/5</code>), it turns <code>0%</code> into <code>8.3%</code>. Across 7 zero provinces, those phantom half-events pull the pooled PI estimate up from <strong>0.72% to 2.73%</strong>. Fieldwork’s <strong>binomial-normal</strong> model (Experiment 245) fits exact binomial likelihoods with zero correction.
  </div>

  <div class="footer-note">
    <span>Computed in Fieldwork pool_estimates (check 62 &amp; 65)</span>
    <span>South Africa 9 provinces (n = 277)</span>
  </div>
`, `
  .comp-card { background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 10px; padding: 14px 15px; display: flex; flex-direction: column; gap: 12px; }
  .leg-row { display: flex; justify-content: space-between; gap: 8px; font-size: 12.5px; color: #334155; padding-bottom: 8px; border-bottom: 1px solid #e2e8f0; }
  .sw { display: inline-block; width: 11px; height: 11px; border-radius: 2px; vertical-align: -1px; margin-right: 4px; }
  .sw.teal { background: #0f5c52; }
  .sw.red { background: #dc2626; }
  .grp { padding: 8px 10px; border-radius: 8px; border: 1px solid #e2e8f0; background: #f8fafc; }
  .grp.hl { background: #fef2f2; border: 1.5px solid #fca5a5; }
  .gtitle { display: flex; justify-content: space-between; align-items: baseline; font-size: 13.5px; margin-bottom: 7px; }
  .gtitle span { font-size: 12px; color: #475569; }
  .pair { display: flex; flex-direction: column; gap: 5px; }
  .pline { display: grid; grid-template-columns: 112px 1fr 94px; align-items: center; gap: 8px; font-size: 12.5px; }
  .mlbl { color: #334155; font-weight: 600; }
  .mtrack { height: 16px; background: #ffffff; border-radius: 4px; border: 1px solid #cbd5e1; overflow: hidden; }
  .mbar { height: 100%; }
  .mbar.teal { background: #0f5c52; }
  .mbar.red { background: #dc2626; }
  .pline strong { text-align: right; font-variant-numeric: tabular-nums; font-size: 13px; }
  .pline strong.ok { color: #0f5c52; }
  .pline strong.warn { color: #b91c1c; }
  .explain { margin-top: 13px; background: #f0fdfa; border: 1.5px solid #5eead4; border-radius: 8px; padding: 11px 13px; font-size: 13px; line-height: 1.44; color: #115e59; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; background: rgba(15,92,82,0.1); padding: 1px 4px; border-radius: 3px; }
`);

// ---------------------------------------------------------------------------
// DIAGRAM 5: Four Guardrails for HIV Drug Resistance Genomic Epidemiology
// ---------------------------------------------------------------------------
const diagram5 = pageHtml(`
  <div class="kicker">Diagram 5 of 5 · Critical Reading</div>
  <h1>Four Guardrails for HIV Drug Resistance Studies</h1>
  <p class="lead">
    HIV evolves rapidly inside each host and carries serious privacy stakes. Keep these four checks beside every HIVDR map or pooled estimate.
  </p>

  <div class="list">
    <div class="gcard">
      <div class="ghead"><span class="gnum">1</span> <strong>Never Pool Pretreatment With Acquired DR</strong></div>
      <div class="grow bad"><span class="pill pill-red">Pitfall</span> Combining ART-naive and failing-ART cohorts into one “national resistance rate.”</div>
      <div class="grow good"><span class="pill pill-teal">Reality</span> South Africa NNRTI PDR was <strong>8.3%</strong> while Tanzania NNRTI ADR was <strong>87.1%</strong> — separate estimands require separate pools.</div>
    </div>

    <div class="gcard">
      <div class="ghead"><span class="gnum">2</span> <strong>Zero Detected in a Small Sample ≠ Zero Risk</strong></div>
      <div class="grow bad"><span class="pill pill-red">Pitfall</span> Declaring Western Cape (0/5) or Northern Cape (0/1) “free of resistance.”</div>
      <div class="grow good"><span class="pill pill-teal">Reality</span> Upper 95% bounds reach <strong>48.9%</strong> and <strong>83.3%</strong>; always show sequencing completion and exact binomial intervals.</div>
    </div>

    <div class="gcard">
      <div class="ghead"><span class="gnum">3</span> <strong>Audit Cutoffs, Back-Calculations &amp; Table Typos</strong></div>
      <div class="grow bad"><span class="pill pill-red">Pitfall</span> Treating published systematic-review summary tables as error-free raw counts.</div>
      <div class="grow good"><span class="pill pill-teal">Reality</span> Tanzania’s 25 cohorts used 4 different VF cutoffs (<code>50</code>–<code>1000</code> copies/mL), printed rounded %, and had an upstream typo (<code>participants 31 &lt; genotyped 185</code>).</div>
    </div>

    <div class="gcard">
      <div class="ghead"><span class="gnum">4</span> <strong>Privacy, Non-Directionality &amp; DRM Masking</strong></div>
      <div class="grow bad"><span class="pill pill-red">Pitfall</span> Clustering unmasked <em>pol</em> sequences or inferring who infected whom from shared mutations.</div>
      <div class="grow good"><span class="pill pill-teal">Reality</span> Convergent mutations (like <code>K103N</code>) create false clusters unless masked; open examples use de-identified ADM1 strata only.</div>
    </div>
  </div>

  <div class="footer-note">
    <span>Grounded in Experiment 245 &amp; Workflows 1–5</span>
    <span>Africa HIV Drug Resistance</span>
  </div>
`, `
  .list { display: flex; flex-direction: column; gap: 10px; }
  .gcard { background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 9px; padding: 11px 13px; display: flex; flex-direction: column; gap: 6px; }
  .ghead { display: flex; align-items: center; gap: 9px; font-size: 14.5px; color: #0f172a; }
  .gnum { flex: 0 0 24px; height: 24px; border-radius: 50%; background: #0f5c52; color: #ffffff; font-size: 13px; font-weight: 800; display: flex; align-items: center; justify-content: center; }
  .grow { font-size: 13px; line-height: 1.4; padding: 7px 10px; border-radius: 6px; }
  .grow .pill { margin-right: 6px; }
  .bad { background: #fef2f2; border: 1px solid #fecaca; color: #7f1d1d; }
  .good { background: #f0fdfa; border: 1px solid #99f6e4; color: #134e4a; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; background: rgba(15,92,82,0.1); padding: 1px 4px; border-radius: 3px; }
`);

const specs = [
  ['01-hivdr-mental-model-five-parts.png', diagram1],
  ['02-pdr-vs-adr-two-worlds.png', diagram2],
  ['03-who-threshold-and-small-denominators.png', diagram3],
  ['04-zero-events-logit-vs-binomial-normal.png', diagram4],
  ['05-four-hivdr-guardrails.png', diagram5],
];

const browser = await chromium.launch({headless: true});
try {
  const context = await browser.newContext({viewport: {width: 580, height: 1200}, deviceScaleFactor: 2});
  const page = await context.newPage();
  for (const [name, html] of specs) {
    await page.setContent(html, {waitUntil: 'load'});
    const root = page.locator('#root');
    const outPath = join(NOTES_DIR, name);
    const buf = await root.screenshot({type: 'png'});
    writeFileSync(outPath, buf);
    const box = await root.boundingBox();
    console.log(`Rendered ${name}: ${Math.round(box.width)}×${Math.round(box.height)}px (${buf.length.toLocaleString('en')} bytes)`);
  }
} finally {
  await browser.close();
}
