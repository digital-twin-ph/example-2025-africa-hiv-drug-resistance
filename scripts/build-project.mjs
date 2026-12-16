#!/usr/bin/env node
/** Build and headlessly verify fieldwork-project.json.gz for the Africa HIV Drug Resistance
 *  (HIVDR) genomic epidemiology worked example and Story Map against Fieldwork 0.228.0.
 */
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {gunzipSync, gzipSync} from 'node:zlib';
import {join} from 'node:path';
import {runInThisContext} from 'node:vm';

const REPO = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const FW = process.env.FIELDWORK || '/Users/hermantolentino/workspace/digitaltwin-ph/fieldwork-spike-genomic-b1';

const {executeWorkflow, validateWorkflow} = await import(join(FW, 'build/core.js'));
const {parseFasta} = await import(join(FW, 'build/sequence-set.js'));
const {WHO_2009_SDRM_TOKENS} = await import(join(FW, 'build/genomic-references.js'));
const {dataTable, wideDataTable} = await import(join(FW, 'build/data-table.js'));
const {tidyLayout, crossings} = await import(join(FW, 'build/layout.js'));
const {projectDocument, readProjectDocument, workflowOfProject} = await import(join(FW, 'build/project-document.js'));
const {assignPayloadRefs, validateProject} = await import(join(FW, 'build/project.js'));
const {readNotes} = await import(join(FW, 'build/notes.js'));
const {readNoteImage, readNoteImagePayload, noteImageDigest} = await import(join(FW, 'build/note-image.js'));
const {WRITTEN_IN_WORKFLOW} = await import(join(FW, 'build/rulesets.js'));
const {defaultSpatialReference} = await import(join(FW, 'build/spatial-reference.js'));
const {boundaryFingerprint} = await import(join(FW, 'build/study-area.js'));
const {readStory} = await import(join(FW, 'build/story-map.js'));

globalThis.self = globalThis;
runInThisContext(readFileSync(join(FW, 'vendor/eye-21.1.24.js'), 'utf8'), {filename: 'eye.js'});
const reason = async input => (await eyereasoner.n3reasoner(input, undefined, {outputType: 'quads'}))
  .map(q => ({subject: q.subject.value, predicate: q.predicate.value, object: q.object.value}));

const sha256 = buf => createHash('sha256').update(buf).digest('hex');

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some(c => c !== '')) rows.push(row);
      row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return {headers: rows[0], rows: rows.slice(1)};
}

function loadCsv(relPath) {
  const full = join(REPO, relPath);
  const raw = readFileSync(full);
  const parsed = parseCsv(raw.toString('utf8'));
  return {filename: relPath, bytes: raw.length, sha256: sha256(raw), ...parsed};
}

function makeLongTableNode(id, label, file, {keys, valueField, unit, numericKeys}) {
  const base = dataTable({headers: file.headers, rows: file.rows}, {keys, valueField, unit});
  const table = numericKeys ? {...base, numericKeys} : base;
  return {
    id, type: 'table_input', x: 0, y: 0,
    params: {
      label, keys: table.keys, valueField: table.valueField, unit,
      ...(numericKeys ? {numericKeys} : {}),
      source: {filename: file.filename, bytes: file.bytes, sha256: file.sha256, rows: file.rows.length},
      data: table,
    },
  };
}

function makeWideTableNode(id, label, file, {subjectKeys, valueColumns, unit, measureKey = 'measure'}) {
  const base = wideDataTable({headers: file.headers, rows: file.rows}, {
    keys: subjectKeys, valueFields: valueColumns, measureKey, valueField: 'value', unit,
  });
  const table = {...base, wide: {measureKey, subjectKeys}};
  return {
    id, type: 'table_input', x: 0, y: 0,
    params: {
      label, keys: table.keys, valueField: table.valueField, unit,
      source: {filename: file.filename, bytes: file.bytes, sha256: file.sha256, rows: file.rows.length},
      data: table,
    },
  };
}

function makeAreaNodeFromGeo(id, label, relPath, meta) {
  const geo = JSON.parse(readFileSync(join(REPO, relPath), 'utf8'));
  const unitList = geo.features.map(f => ({
    id: f.properties.shapeID, name: f.properties.shapeName, geometry: f.geometry,
  }));
  const allRings = [];
  const unitParts = [];
  for (const u of unitList) {
    const polys = u.geometry.type === 'Polygon' ? [u.geometry.coordinates] : u.geometry.coordinates;
    for (const poly of polys) {
      allRings.push(poly);
      unitParts.push({id: u.id, name: u.name});
    }
  }
  const geometry = {type: 'MultiPolygon', coordinates: allRings};
  const vertexCount = allRings.reduce((n, poly) => n + poly.reduce((m, r) => m + r.length, 0), 0);
  return {
    id, type: 'study_area', x: 0, y: 0,
    params: {
      source: 'drawn',
      label,
      selectionMode: 'polygon',
      spatialReference: defaultSpatialReference(),
      geometry,
      boundary: {
        boundaryID: meta.boundaryID,
        unitID: unitList.map(u => u.id).join(' '),
        unitName: unitList.map(u => u.name).join(', '),
        source: meta.source,
        licence: meta.licence,
        licenceSource: meta.licenceSource,
        yearRepresented: meta.yearRepresented,
        canonical: meta.canonical,
        retrievedFrom: relPath,
        retrievedAt: '2026-12-13T16:30:00.000Z',
        units: unitParts,
        vertices: vertexCount,
        publishedHash: boundaryFingerprint(geometry),
      },
    },
  };
}

const zafMeta = {
  boundaryID: 'ZAF-ADM1-76434192',
  source: 'OCHA ROSEA, South African Municipal Demarcation Board via geoBoundaries gbOpen',
  licence: 'Creative Commons Attribution 3.0 Intergovernmental Organisations (CC BY 3.0 IGO)',
  licenceSource: 'https://data.humdata.org/dataset/south-africa-admin-level-1-boundaries',
  yearRepresented: '2020',
  canonical: 'Province',
};
const tzaMeta = {
  boundaryID: 'TZA-ADM1-24199039',
  source: 'Tanzania National Bureau of Statistics via geoBoundaries gbOpen',
  licence: 'Creative Commons Attribution 4.0 (CC BY 4.0)',
  licenceSource: 'https://www.nbs.go.tz/nbs/takwimu/references/Licence-Agreement-NBS.pdf',
  yearRepresented: '2019',
  canonical: 'Region',
};

const writtenPin = (kind = 'table') => ({
  id: WRITTEN_IN_WORKFLOW, version: '1.0.0',
  title: 'Rules written in this workflow',
  inputs: [['subjects', kind]], output: kind,
});

const U_PCT = 'http://qudt.org/vocab/unit/PERCENT';
const edge = (id, from, to, port) => ({id, from, to, port});

function layoutWorkflow(wf) {
  const pos = tidyLayout(wf);
  return {...wf, nodes: wf.nodes.map(n => ({...n, x: pos.get(n.id)?.x ?? 0, y: pos.get(n.id)?.y ?? 0}))};
}

// Load clean CSV tables
const zaIsolatesCsv = loadCsv('data/south-africa-277-isolates.csv');
const zaProvCsv = loadCsv('data/south-africa-pdr-provinces.csv');
const zaClassCsv = loadCsv('data/south-africa-pdr-by-class.csv');
const tzCohortsCsv = loadCsv('data/tanzania-adr-cohorts.csv');
const tzClassCsv = loadCsv('data/tanzania-adr-by-class.csv');
const tzRegSubCsv = loadCsv('data/tanzania-regional-subtypes.csv');

// =========================================================================
// WORKFLOW 1: South Africa 9-Province Pretreatment HIVDR & WHO 10% Policy Trigger
// =========================================================================
const wf1 = layoutWorkflow({
  schema: 'fieldwork/workflow/1',
  name: 'Where did pretreatment HIVDR cross WHO’s 10% action threshold in South Africa?',
  nodes: [
    makeAreaNodeFromGeo('zaf_area', 'South Africa (9 provinces)', 'geo/south-africa-9-provinces.geojson', zafMeta),
    makeWideTableNode('prov_wide', 'South Africa PDR by province (Steegen 2016)', zaProvCsv, {
      subjectKeys: ['province', 'province_code'],
      valueColumns: ['assigned_samples', 'available_sequences', 'any_sdrm', 'nnrti_sdrm', 'nrti_sdrm', 'pi_sdrm'],
      unit: 'patients',
    }),
    {
      id: 'seq_comp', type: 'rate', x: 0, y: 0,
      params: {
        label: 'Provincial sequencing completion (%)',
        source: 'table', tableForm: 'long', measureKey: 'measure',
        numeratorField: 'available_sequences', denominatorField: 'assigned_samples',
        groupBy: 'province', denominatorUnit: 'people', rateKind: 'proportion',
        multiplier: 100, minimumDenominator: 1,
        numeratorPeriod: '2013–2014 (available pol sequences)',
        denominatorVintage: '2013–2014 (assigned survey samples, Steegen et al. 2016)',
      },
    },
    {
      id: 'nnrti_rate', type: 'rate', x: 0, y: 0,
      params: {
        label: 'Provincial NNRTI PDR (%)',
        source: 'table', tableForm: 'long', measureKey: 'measure',
        numeratorField: 'nnrti_sdrm', denominatorField: 'available_sequences',
        groupBy: 'province', denominatorUnit: 'people', rateKind: 'proportion',
        multiplier: 100, minimumDenominator: 1,
        numeratorPeriod: '2013–2014 (NNRTI SDRM patients)',
        denominatorVintage: '2013–2014 (sequenced initiating patients, n = 277)',
      },
    },
    {
      id: 'nnrti_ci', type: 'rate', x: 0, y: 0,
      params: {
        label: 'Provincial NNRTI PDR with 95% exact intervals',
        source: 'table', tableForm: 'long', measureKey: 'measure',
        numeratorField: 'nnrti_sdrm', denominatorField: 'available_sequences',
        groupBy: 'province', denominatorUnit: 'people', rateKind: 'proportion',
        multiplier: 100, minimumDenominator: 1, interval: true,
        numeratorPeriod: '2013–2014 (NNRTI SDRM patients)',
        denominatorVintage: '2013–2014 (sequenced initiating patients, n = 277)',
      },
    },
    {
      id: 'who_rule', type: 'apply_ruleset', x: 0, y: 0,
      params: {
        label: 'WHO 10% NNRTI PDR policy classification',
        ruleset: writtenPin('table'),
        parameters: {},
        authored: {
          title: 'WHO 2017 pretreatment NNRTI drug resistance action threshold',
          description: 'Classifies provincial pretreatment NNRTI resistance against the WHO 10% threshold for non-NNRTI first-line regimen switch (>= 10% action, 5% to < 10% moderate, < 5% low).',
          mustNotBeReadAs: 'Provinces with tiny sample denominators (Western Cape n = 5, Northern Cape n = 1) have upper 95% confidence bounds of 48.9% and 83.3%; 0% observed in a small sample is not proof of low risk.',
          parameters: [],
          fields: [{attribute: 'per 100 people', predicate: 'fwa:nnrtiPct', kind: 'number', unit: U_PCT}],
          rules: [
            {any: [{all: [{field: 'fwa:nnrtiPct', comparator: 'notLessThan', value: 10}]}],
              then: [{predicate: 'fwa:whoBand', column: 'who_policy_band', value: 'fwa:Action_ge_10pct'}]},
            {any: [{all: [{field: 'fwa:nnrtiPct', comparator: 'notLessThan', value: 5}, {field: 'fwa:nnrtiPct', comparator: 'lessThan', value: 10}]}],
              then: [{predicate: 'fwa:whoBand', column: 'who_policy_band', value: 'fwa:Moderate_5_to_10pct'}]},
            {any: [{all: [{field: 'fwa:nnrtiPct', comparator: 'lessThan', value: 5}]}],
              then: [{predicate: 'fwa:whoBand', column: 'who_policy_band', value: 'fwa:Below_5pct_check_n'}]},
          ],
        },
      },
    },
    {
      id: 'join_comp', type: 'join_table_to_area', x: 0, y: 0,
      params: {label: 'Sequencing completion on 9 provinces', keyField: 'province', normalisation: 'fuzzy'},
    },
    {
      id: 'join_nnrti', type: 'join_table_to_area', x: 0, y: 0,
      params: {label: 'NNRTI PDR on 9 provinces', keyField: 'province', normalisation: 'fuzzy'},
    },
    {
      id: 'moran_nnrti', type: 'spatial_autocorrelation', x: 0, y: 0,
      params: {label: 'Spatial clustering of provincial NNRTI PDR (Moran’s I)', measure: 'value', valueField: 'per 100 people', shuffles: 999, seed: 20161213},
    },
    {
      id: 'map_comp', type: 'map_output', x: 0, y: 0,
      params: {
        label: 'Sequencing completion across South Africa',
        mapTitle: 'Percentage of assigned survey samples successfully sequenced across 9 provinces',
        sourceNote: 'Steegen et al., PLOS ONE 2016 (PMC5132262, CC BY 4.0); boundaries via geoBoundaries ZAF/ADM1 (CC BY 3.0 IGO).',
      },
    },
    {
      id: 'map_nnrti', type: 'map_output', x: 0, y: 0,
      params: {
        label: 'Provincial NNRTI PDR and spatial clustering',
        mapTitle: 'Pretreatment NNRTI drug resistance (%) across 9 South African provinces',
        sourceNote: '23 NNRTI SDRMs among 277 sequenced ART-initiating patients (Eastern Cape 16.0%, Free State 12.0%). Steegen et al. 2016 (CC BY 4.0).',
      },
    },
    {
      id: 'chart_nnrti_ci', type: 'chart_output', x: 0, y: 0,
      params: {
        label: 'NNRTI PDR with exact 95% confidence intervals',
        chartTitle: 'Provincial NNRTI pretreatment drug resistance with exact Clopper-Pearson 95% CIs',
        subtitle: 'Wide intervals in Western Cape (0/5, upper 48.9%) and Northern Cape (0/1, upper 83.3%) warn against over-interpreting 0%.',
        sourceNote: 'Steegen et al., PLOS ONE 2016 (PMC5132262, CC BY 4.0).',
      },
    },
    {
      id: 'tbl_who', type: 'table_output', x: 0, y: 0,
      params: {label: 'WHO 10% policy classification by province', inputMode: 'table'},
    },
  ],
  edges: [
    edge('e1', 'prov_wide', 'seq_comp', 'records'),
    edge('e2', 'prov_wide', 'nnrti_rate', 'records'),
    edge('e3', 'prov_wide', 'nnrti_ci', 'records'),
    edge('e4', 'nnrti_rate', 'who_rule', 'subjects'),
    edge('e5', 'who_rule', 'tbl_who', 'table'),
    edge('e6', 'nnrti_ci', 'chart_nnrti_ci', 'records'),
    edge('e7', 'seq_comp', 'join_comp', 'records'),
    edge('e8', 'zaf_area', 'join_comp', 'area'),
    edge('e9', 'join_comp', 'map_comp', 'polygons'),
    edge('e10', 'zaf_area', 'map_comp', 'area'),
    edge('e11', 'nnrti_rate', 'join_nnrti', 'records'),
    edge('e12', 'zaf_area', 'join_nnrti', 'area'),
    edge('e13', 'join_nnrti', 'moran_nnrti', 'polygons'),
    edge('e14', 'moran_nnrti', 'map_nnrti', 'polygons'),
    edge('e15', 'zaf_area', 'map_nnrti', 'area'),
  ],
});

// =========================================================================
// WORKFLOW 2: South Africa 277 GenBank Isolates — Collection Curve, K103N & 2x2
// =========================================================================
const wf2 = layoutWorkflow({
  schema: 'fieldwork/workflow/1',
  name: 'Which mutations drive pretreatment resistance across the 277 GenBank isolates?',
  nodes: [
    makeLongTableNode('isolates', '277 South Africa HIV-1 pol isolates (GenBank KT892975–3251)', zaIsolatesCsv, {
      keys: ['accession', 'sample_id', 'province', 'collection_date', 'subtype', 'any_sdrm', 'nnrti_mutations', 'nrti_mutations', 'pi_mutations'],
      valueField: 'isolates',
      unit: 'isolates',
    }),
    {
      id: 'iso_series', type: 'case_series', x: 0, y: 0,
      params: {label: 'Monthly sequenced isolates by SDRM status', source: 'table', dateField: 'collection_date', dateKind: 'other', period: 'month', splitBy: 'any_sdrm', rowAsCase: true},
    },
    {
      id: 'res_only', type: 'select_rows', x: 0, y: 0,
      params: {label: '25 isolates carrying at least one SDRM', keyColumn: 'any_sdrm', values: ['Yes']},
    },
    {
      id: 'k103n_rule', type: 'apply_ruleset', x: 0, y: 0,
      params: {
        label: 'Flag K103N mutation among resistant isolates',
        ruleset: writtenPin('table'),
        parameters: {},
        authored: {
          title: 'K103N dominance classifier',
          description: 'Identifies resistant pretreatment isolates carrying the classic efavirenz/nevirapine mutation K103N versus other SDRM profiles.',
          mustNotBeReadAs: 'Shared K103N mutations across patients reflect convergent antiretroviral selection as well as transmission and must be masked before molecular clustering.',
          parameters: [],
          fields: [{attribute: 'nnrti_mutations', predicate: 'fwa:nnrtiMut', kind: 'term'}],
          otherwise: [{predicate: 'fwa:k103nFlag', value: 'fwa:Other_SDRM_profile'}],
          rules: [
            {any: [{all: [{field: 'fwa:nnrtiMut', comparator: 'contains', value: 'k103n'}]}],
              then: [{predicate: 'fwa:k103nFlag', column: 'k103n_status', value: 'fwa:K103N_present'}]},
          ],
        },
      },
    },
    {
      id: 'k103n_totals', type: 'group_table', x: 0, y: 0,
      params: {label: 'Count resistant isolates by K103N presence', by: ['k103n_status']},
    },
    {
      id: 'kzn_rule', type: 'apply_ruleset', x: 0, y: 0,
      params: {
        label: 'Group KwaZulu-Natal vs. other 8 provinces',
        ruleset: writtenPin('table'),
        parameters: {},
        authored: {
          title: 'KwaZulu-Natal vs. other provinces grouping',
          description: 'Separates KwaZulu-Natal (38.3% of South Africa’s ART patients, 121 of 277 sequences) from the other 8 provinces combined.',
          mustNotBeReadAs: 'Observational comparison of survey strata, not a causal test of provincial program performance.',
          parameters: [],
          fields: [{attribute: 'province', predicate: 'fwa:prov', kind: 'term'}],
          otherwise: [{predicate: 'fwa:kznGroup', value: 'fwa:Other_8_provinces'}],
          rules: [
            {any: [{all: [{field: 'fwa:prov', comparator: 'contains', value: 'kwazulu'}]}],
              then: [{predicate: 'fwa:kznGroup', column: 'province_group', value: 'fwa:KwaZulu-Natal'}]},
          ],
        },
      },
    },
    {
      id: 'kzn_2x2', type: 'two_by_two', x: 0, y: 0,
      params: {
        label: 'Any SDRM in KwaZulu-Natal vs. other 8 provinces',
        exposureColumn: 'province_group',
        exposed: 'KwaZulu-Natal',
        unexposed: 'Other 8 provinces',
        outcomeColumn: 'any_sdrm',
        caseValue: 'Yes',
        nonCaseValue: 'No',
        rowsAreSubjects: true,
        level: 95,
      },
    },
    {
      id: 'chart_iso_time', type: 'chart_output', x: 0, y: 0,
      params: {
        label: 'Monthly collection timeline of 277 GenBank isolates',
        chartTitle: 'South Africa pretreatment HIV-1 pol sequences by collection month (2013–2014)',
        subtitle: 'Exact daily collection dates from NCBI GenBank KT892975–KT893251, split by SDRM status.',
        sourceNote: 'NCBI GenBank KT892975–KT893251 (INSDC) joined 25/25 to Steegen et al. 2016 Table 2 (CC BY 4.0).',
      },
    },
    {
      id: 'chart_k103n', type: 'chart_output', x: 0, y: 0,
      params: {
        label: 'K103N dominance among 25 resistant isolates',
        chartTitle: 'K103N accounts for 16 of 25 (64%) pretreatment drug-resistant isolates',
        subtitle: 'Six isolates also carried dual NNRTI + NRTI mutations (including K65R and M184V).',
        sourceNote: 'Steegen et al., PLOS ONE 2016 Table 2 (PMC5132262, CC BY 4.0).',
      },
    },
    {
      id: 'tbl_kzn_2x2', type: 'table_output', x: 0, y: 0,
      params: {label: 'Two-by-two: Any SDRM in KwaZulu-Natal vs. other provinces', inputMode: 'table'},
    },
  ],
  edges: [
    edge('e1', 'isolates', 'iso_series', 'cases'),
    edge('e2', 'iso_series', 'chart_iso_time', 'records'),
    edge('e3', 'isolates', 'res_only', 'records'),
    edge('e4', 'res_only', 'k103n_rule', 'subjects'),
    edge('e5', 'k103n_rule', 'k103n_totals', 'records'),
    edge('e6', 'k103n_totals', 'chart_k103n', 'records'),
    edge('e7', 'isolates', 'kzn_rule', 'subjects'),
    edge('e8', 'kzn_rule', 'kzn_2x2', 'records'),
    edge('e9', 'kzn_2x2', 'tbl_kzn_2x2', 'table'),
  ],
});

// =========================================================================
// WORKFLOW 3: Why Zero-Event Strata Break Naive Pooling (Binomial-Normal vs Logit)
// =========================================================================
const wf3 = layoutWorkflow({
  schema: 'fieldwork/workflow/1',
  name: 'Why do zero-event strata break naive pooling (Binomial-Normal vs. Logit)?',
  nodes: [
    makeWideTableNode('za_class', 'South Africa 9 provinces × 3 drug classes', zaClassCsv, {
      subjectKeys: ['province', 'drug_class'],
      valueColumns: ['events', 'total'],
      unit: 'patients',
    }),
    {
      id: 'pool_bn', type: 'pool_estimates', x: 0, y: 0,
      params: {
        label: 'Pool PDR by drug class (Binomial-Normal GLMM)',
        studyField: 'province',
        eventsField: 'events',
        totalField: 'total',
        groupBy: 'drug_class',
        estimator: 'paule-mandel',
        hartungKnapp: true,
        model: 'binomial-normal',
      },
    },
    {
      id: 'pool_logit', type: 'pool_estimates', x: 0, y: 0,
      params: {
        label: 'Pool PDR by drug class (Logit + 0.5 correction)',
        studyField: 'province',
        eventsField: 'events',
        totalField: 'total',
        groupBy: 'drug_class',
        estimator: 'paule-mandel',
        hartungKnapp: true,
        model: 'logit',
      },
    },
    {
      id: 'tbl_pool_bn', type: 'table_output', x: 0, y: 0,
      params: {label: 'Binomial-Normal GLMM pooled PDR (no +0.5 distortion)', inputMode: 'table'},
    },
    {
      id: 'tbl_pool_logit', type: 'table_output', x: 0, y: 0,
      params: {label: 'Logit (+0.5) pooled PDR (inflates rare PI 3.8×)', inputMode: 'table'},
    },
    {
      id: 'bn_pooled', type: 'select_rows', x: 0, y: 0,
      params: {label: 'Pooled estimates (Binomial-Normal)', keyColumn: 'province', values: ['Pooled, random effects']},
    },
    {
      id: 'logit_pooled', type: 'select_rows', x: 0, y: 0,
      params: {label: 'Pooled estimates (Logit +0.5)', keyColumn: 'province', values: ['Pooled, random effects']},
    },
    {
      id: 'stack_models', type: 'append_rows', x: 0, y: 0,
      params: {
        label: 'Stack Binomial-Normal vs. Logit (+0.5) pooled rows',
        nameSource: true,
        sourceColumn: 'model',
        labels: ['Binomial-Normal (exact)', 'Logit (+0.5)'],
      },
    },
    {
      id: 'chart_compare_models', type: 'chart_output', x: 0, y: 0,
      params: {
        label: 'Binomial-Normal vs. Logit (+0.5) pooled PDR',
        keyColumn: 'drug_class',
        chartTitle: 'South Africa pooled PDR: Binomial-Normal (exact) vs. Logit (+0.5)',
        subtitle: 'Adding +0.5 across 7 zero-event PI provinces inflates pooled PI PDR 3.8× (0.72% → 2.73%); Binomial-Normal recovers 0.72%.',
        sourceNote: 'Steegen et al., PLOS ONE 2016 (PMC5132262, CC BY 4.0); Fieldwork pool_estimates (lab checks 62 & 65).',
      },
    },
  ],
  edges: [
    edge('e1', 'za_class', 'pool_bn', 'studies'),
    edge('e2', 'za_class', 'pool_logit', 'studies'),
    edge('e3', 'pool_bn', 'tbl_pool_bn', 'table'),
    edge('e4', 'pool_logit', 'tbl_pool_logit', 'table'),
    edge('e5', 'pool_bn', 'bn_pooled', 'records'),
    edge('e6', 'pool_logit', 'logit_pooled', 'records'),
    edge('e7', 'bn_pooled', 'stack_models', 'records'),
    edge('e8', 'logit_pooled', 'stack_models', 'records_2'),
    edge('e9', 'stack_models', 'chart_compare_models', 'records'),
  ],
});

// =========================================================================
// WORKFLOW 4: Tanzania Acquired HIVDR (2004–2021) — Drug Classes & Adults vs Children
// =========================================================================
const wf4 = layoutWorkflow({
  schema: 'fieldwork/workflow/1',
  name: 'How high is acquired HIVDR in Tanzania across drug classes, age, and the dolutegravir era?',
  nodes: [
    makeWideTableNode('tz_class', 'Tanzania 25 ADR cohorts × drug class (Henerico 2025)', tzClassCsv, {
      subjectKeys: ['cohort_id', 'region', 'age_group', 'drug_class'],
      valueColumns: ['events', 'total'],
      unit: 'patients',
    }),
    {
      id: 'pool_tz_class', type: 'pool_estimates', x: 0, y: 0,
      params: {
        label: 'Pool Tanzania ADR by drug class (Binomial-Normal)',
        studyField: 'cohort_id',
        eventsField: 'events',
        totalField: 'total',
        groupBy: 'drug_class',
        estimator: 'paule-mandel',
        hartungKnapp: true,
        model: 'binomial-normal',
      },
    },
    {
      id: 'nnrti_only', type: 'select_rows', x: 0, y: 0,
      params: {label: 'Keep NNRTI ADR cohorts only', keyColumn: 'drug_class', values: ['NNRTI']},
    },
    {
      id: 'pool_tz_age', type: 'pool_estimates', x: 0, y: 0,
      params: {
        label: 'Pool Tanzania NNRTI ADR by age group (Adults vs. Children)',
        studyField: 'cohort_id',
        eventsField: 'events',
        totalField: 'total',
        groupBy: 'age_group',
        estimator: 'paule-mandel',
        hartungKnapp: true,
        model: 'binomial-normal',
      },
    },
    {
      id: 'tz_class_pooled', type: 'select_rows', x: 0, y: 0,
      params: {label: 'Pooled Tanzania ADR rows by drug class', keyColumn: 'cohort_id', values: ['Pooled, random effects']},
    },
    {
      id: 'tz_age_pooled', type: 'select_rows', x: 0, y: 0,
      params: {label: 'Pooled Tanzania NNRTI ADR rows by age group', keyColumn: 'cohort_id', values: ['Pooled, random effects']},
    },
    {
      id: 'tbl_tz_class', type: 'table_output', x: 0, y: 0,
      params: {label: 'Pooled Tanzania ADR by drug class (NNRTI, NRTI, PI, INSTI)', inputMode: 'table'},
    },
    {
      id: 'chart_tz_class', type: 'chart_output', x: 0, y: 0,
      params: {
        label: 'Tanzania acquired HIVDR by drug class',
        keyColumn: 'drug_class',
        chartTitle: 'Pooled acquired HIVDR in Tanzania: NNRTI 87.1%, NRTI 75.8%, INSTI 5.5%, PI 5.1%',
        subtitle: 'Binomial-Normal GLMM pooled estimates with 95% CIs (between-class Q = 301.3, p < 0.0001).',
        sourceNote: 'Henerico et al., Viruses 2025 (PMC12390731, CC BY 4.0); back-calculated from Table 1.',
      },
    },
    {
      id: 'tbl_tz_age', type: 'table_output', x: 0, y: 0,
      params: {label: 'Tanzania NNRTI ADR: Adults (91.3%) vs. Children (77.8%)', inputMode: 'table'},
    },
    {
      id: 'chart_tz_age', type: 'chart_output', x: 0, y: 0,
      params: {
        label: 'Tanzania NNRTI ADR: Adults vs. Children (95% CIs)',
        keyColumn: 'age_group',
        chartTitle: 'Pooled NNRTI acquired HIVDR in Tanzania: Adults (91.3%) vs. Children (77.8%)',
        subtitle: 'Binomial-Normal GLMM pooled proportions with 95% CIs across 23 cohorts (between-group Q = 6.32, p = 0.0119).',
        sourceNote: 'Henerico et al., Viruses 2025 (PMC12390731, CC BY 4.0).',
      },
    },
  ],
  edges: [
    edge('e1', 'tz_class', 'pool_tz_class', 'studies'),
    edge('e2', 'pool_tz_class', 'tbl_tz_class', 'table'),
    edge('e3', 'pool_tz_class', 'tz_class_pooled', 'records'),
    edge('e4', 'tz_class_pooled', 'chart_tz_class', 'records'),
    edge('e5', 'tz_class', 'nnrti_only', 'records'),
    edge('e6', 'nnrti_only', 'pool_tz_age', 'studies'),
    edge('e7', 'pool_tz_age', 'tbl_tz_age', 'table'),
    edge('e8', 'pool_tz_age', 'tz_age_pooled', 'records'),
    edge('e9', 'tz_age_pooled', 'chart_tz_age', 'records'),
  ],
});

// =========================================================================
// WORKFLOW 5: Subnational HIV-1 Subtype Geography Across Tanzania (31 regions)
// =========================================================================
const wf5 = layoutWorkflow({
  schema: 'fieldwork/workflow/1',
  name: 'How does HIV-1 Subtype C vary across Tanzania’s 31 regions?',
  nodes: [
    makeAreaNodeFromGeo('tza_area', 'Tanzania (31 regions)', 'geo/tanzania-31-regions.geojson', tzaMeta),
    makeWideTableNode('tz_coh_sub', 'Tanzania cohort Subtype C counts (Henerico 2025)', tzCohortsCsv, {
      subjectKeys: ['cohort_id', 'region'],
      valueColumns: ['events_subtype_c', 'genotyped'],
      unit: 'patients',
    }),
    {
      id: 'named_reg', type: 'select_rows', x: 0, y: 0,
      params: {
        label: 'Keep cohorts assigned to a named region',
        keyColumn: 'region',
        values: ['Dar es Salaam', 'Kilimanjaro', 'Manyara', 'Mbeya', 'Morogoro', 'Mwanza'],
      },
    },
    {
      id: 'pool_sub_c', type: 'pool_estimates', x: 0, y: 0,
      params: {
        label: 'Pool HIV-1 Subtype C share by Tanzanian region',
        studyField: 'cohort_id',
        eventsField: 'events_subtype_c',
        totalField: 'genotyped',
        groupBy: 'region',
        estimator: 'paule-mandel',
        hartungKnapp: true,
        model: 'logit',
      },
    },
    makeWideTableNode('tz_reg_sub', 'Tanzania regional subtype totals (6 surveyed regions)', tzRegSubCsv, {
      subjectKeys: ['region'],
      valueColumns: ['subtype_c_events', 'subtype_a1_events', 'subtype_d_events', 'crf_urf_events', 'genotyped'],
      unit: 'patients',
    }),
    {
      id: 'rate_sub_c', type: 'rate', x: 0, y: 0,
      params: {
        label: 'Regional HIV-1 Subtype C share (%)',
        source: 'table', tableForm: 'long', measureKey: 'measure',
        numeratorField: 'subtype_c_events', denominatorField: 'genotyped',
        groupBy: 'region', denominatorUnit: 'people', rateKind: 'proportion',
        multiplier: 100, minimumDenominator: 1,
        numeratorPeriod: '2004–2021 (back-calculated Subtype C isolates)',
        denominatorVintage: '2004–2021 (genotyped patients across 6 surveyed regions, Henerico et al. 2025)',
      },
    },
    {
      id: 'join_sub_c', type: 'join_table_to_area', x: 0, y: 0,
      params: {label: 'Subtype C share on Tanzania’s 31 regions', keyField: 'region', normalisation: 'fuzzy'},
    },
    {
      id: 'map_sub_c', type: 'map_output', x: 0, y: 0,
      params: {
        label: 'HIV-1 Subtype C across Tanzania’s 31 regions',
        mapTitle: 'HIV-1 Subtype C share (%) across surveyed Tanzanian regions (25 regions unsampled)',
        sourceNote: 'Henerico et al., Viruses 2025 (PMC12390731, CC BY 4.0); boundaries via geoBoundaries TZA/ADM1 (CC BY 4.0).',
      },
    },
    {
      id: 'sub_c_pooled', type: 'select_rows', x: 0, y: 0,
      params: {label: 'Pooled Subtype C rows by region', keyColumn: 'cohort_id', values: ['Pooled, random effects']},
    },
    {
      id: 'chart_sub_c', type: 'chart_output', x: 0, y: 0,
      params: {
        label: 'Pooled Subtype C share across 5 Tanzanian regions',
        keyColumn: 'region',
        chartTitle: 'HIV-1 Subtype C gradient across Tanzania: Mbeya 53.6% down to Kilimanjaro 24.2%',
        subtitle: 'Random-effects pooled Subtype C proportions with 95% CIs (between-region Q = 31.57, p < 0.0001; Mwanza k = 1 not pooled).',
        sourceNote: 'Henerico et al., Viruses 2025 (PMC12390731, CC BY 4.0).',
      },
    },
    {
      id: 'tbl_sub_c', type: 'table_output', x: 0, y: 0,
      params: {label: 'Pooled Subtype C share by region (Q = 31.6, p < 0.0001)', inputMode: 'table'},
    },
  ],
  edges: [
    edge('e1', 'tz_coh_sub', 'named_reg', 'records'),
    edge('e2', 'named_reg', 'pool_sub_c', 'studies'),
    edge('e3', 'pool_sub_c', 'tbl_sub_c', 'table'),
    edge('e4', 'pool_sub_c', 'sub_c_pooled', 'records'),
    edge('e5', 'sub_c_pooled', 'chart_sub_c', 'records'),
    edge('e6', 'tz_reg_sub', 'rate_sub_c', 'records'),
    edge('e7', 'rate_sub_c', 'join_sub_c', 'records'),
    edge('e8', 'tza_area', 'join_sub_c', 'area'),
    edge('e9', 'join_sub_c', 'map_sub_c', 'polygons'),
    edge('e10', 'tza_area', 'map_sub_c', 'area'),
  ],
});

// =========================================================================
// WORKFLOW 6 (PHASE B): RAW GENBANK SEQUENCES -> CALL MUTATIONS -> WHO SDRM + TN93 CLUSTERS
// =========================================================================
const fastaRaw = readFileSync(join(REPO, 'data/steegen-2016-277-pol.fasta'));
const fastaSha = sha256(fastaRaw);
const polSequenceSet = parseFasta(fastaRaw.toString('utf8'), {
  alphabet: 'dna',
  source: {filename: 'data/steegen-2016-277-pol.fasta', bytes: fastaRaw.length, sha256: fastaSha},
});

const wf6 = layoutWorkflow({
  schema: 'fieldwork/workflow/1',
  name: 'Can we call WHO 2009 SDRMs and HIV-1 molecular clusters directly from 277 raw GenBank pol sequences?',
  nodes: [
    {
      id: 'seq_pol', type: 'sequence_input', x: 0, y: 0,
      params: {
        label: '277 GenBank HIV-1 pol sequences (Steegen 2016)',
        alphabet: 'dna',
        sourceInfo: {fileName: 'data/steegen-2016-277-pol.fasta', format: 'fasta'},
        data: polSequenceSet,
      },
    },
    {
      id: 'call_pol', type: 'call_mutations', x: 0, y: 0,
      params: {
        label: 'Align to HXB2 and call PR/RT mutations',
        referenceId: 'hxb2-pol',
        ambiguousCodonPolicy: 'strict-phased',
        band: 64,
      },
    },
    {
      id: 'rules_sdrm', type: 'apply_ruleset', x: 0, y: 0,
      params: {
        label: 'Classify WHO 2009 SDRM resistance classes',
        ruleset: {id: WRITTEN_IN_WORKFLOW, version: '0.1.0', title: 'WHO 2009 SDRM surveillance', inputs: [['subjects', 'table']], output: 'table'},
        parameters: {},
        authored: {
          title: 'WHO 2009 SDRM surveillance (Bennett et al. 2009)',
          mustNotBeReadAs: 'Individual clinical treatment recommendation; population drug-resistance surveillance screen only.',
          fields: [
            {attribute: 'pr_mutations', predicate: 'fwa:prMut', kind: 'term'},
            {attribute: 'rt_mutations', predicate: 'fwa:rtMut', kind: 'term'},
          ],
          rules: [
            {any: [{all: [{field: 'fwa:rtMut', comparator: 'containsToken', value: WHO_2009_SDRM_TOKENS.NNRTI}]}], then: [{predicate: 'fwa:nnrti_sdrm', value: 'fwa:NNRTI_SDRM'}]},
            {any: [{all: [{field: 'fwa:rtMut', comparator: 'containsToken', value: WHO_2009_SDRM_TOKENS.NRTI}]}], then: [{predicate: 'fwa:nrti_sdrm', value: 'fwa:NRTI_SDRM'}]},
            {any: [{all: [{field: 'fwa:prMut', comparator: 'containsToken', value: WHO_2009_SDRM_TOKENS.PI}]}], then: [{predicate: 'fwa:pi_sdrm', value: 'fwa:PI_SDRM'}]},
          ],
          otherwise: [
            {predicate: 'fwa:nnrti_sdrm', value: 'fwa:None'},
            {predicate: 'fwa:nrti_sdrm', value: 'fwa:None'},
            {predicate: 'fwa:pi_sdrm', value: 'fwa:None'},
          ],
        },
      },
    },
    {
      id: 'grp_nnrti', type: 'group_table', x: 0, y: 0,
      params: {label: 'Count isolates by NNRTI SDRM status', by: ['nnrti_sdrm'], aggregate: 'count'},
    },
    {
      id: 'chart_raw_nnrti', type: 'chart_output', x: 0, y: 0,
      params: {
        label: 'Sequence-called NNRTI SDRM status (277 GenBank pol isolates)',
        keyColumn: 'nnrti_sdrm',
        chartTitle: '23 of 277 GenBank HIV-1 pol sequences carry WHO 2009 NNRTI SDRMs (8.3%)',
        subtitle: 'Called directly in-browser from raw Sanger FASTA aligned to HXB2 (K03455.1) under strict-phased IUPAC codon rules.',
        sourceNote: 'NCBI GenBank KT892975–KT893251 (Steegen et al., PLOS ONE 2016, CC BY 4.0).',
      },
    },
    {
      id: 'tbl_sdrm_raw', type: 'table_output', x: 0, y: 0,
      params: {label: 'Per-isolate mutation calls and WHO 2009 SDRM flags', inputMode: 'table'},
    },
    {
      id: 'dist_tn93', type: 'genetic_distance', x: 0, y: 0,
      params: {
        label: 'Pairwise TN93 genetic links (WHO SDRM-masked)',
        metric: 'tn93',
        ambiguityMode: 'resolve',
        maxDistance: 0.015,
        minOverlap: 500,
        maskPreset: 'hxb2-who-sdrm-2009',
      },
    },
    {
      id: 'net_nodes', type: 'shape_table_as_network', x: 0, y: 0,
      params: {label: 'Clustered isolates (nodes)', shape: 'links', gives: 'nodes', from: 'sequence_a', to: 'sequence_b'},
    },
    {
      id: 'net_links', type: 'shape_table_as_network', x: 0, y: 0,
      params: {label: 'Molecular links (edges)', shape: 'links', gives: 'links', from: 'sequence_a', to: 'sequence_b'},
    },
    {
      id: 'net_clusters', type: 'network_output', x: 0, y: 0,
      params: {
        label: 'HIV-1 pol molecular cluster network (TN93 <= 0.015, SDRM-masked)',
        chartTitle: 'Three HIV-1 pol molecular pairs across 277 South African pretreatment isolates (TN93 <= 0.015)',
      },
    },
  ],
  edges: [
    edge('e1', 'seq_pol', 'call_pol', 'sequences'),
    edge('e2', 'call_pol', 'rules_sdrm', 'subjects'),
    edge('e3', 'rules_sdrm', 'grp_nnrti', 'records'),
    edge('e4', 'grp_nnrti', 'chart_raw_nnrti', 'records'),
    edge('e5', 'rules_sdrm', 'tbl_sdrm_raw', 'table'),
    edge('e6', 'call_pol', 'dist_tn93', 'calls'),
    edge('e7', 'dist_tn93', 'net_nodes', 'records'),
    edge('e8', 'dist_tn93', 'net_links', 'records'),
    edge('e9', 'net_nodes', 'net_clusters', 'nodes'),
    edge('e10', 'net_links', 'net_clusters', 'links'),
  ],
});

// =========================================================================
// EXECUTE AND VERIFY EVERY SINGLE WORKFLOW HEADLESSLY IN FIELDWORK
// =========================================================================
const workflows = [
  {key: 'africa-hiv-drug-resistance-2025/w1', wf: wf1},
  {key: 'africa-hiv-drug-resistance-2025/w2', wf: wf2},
  {key: 'africa-hiv-drug-resistance-2025/w3', wf: wf3},
  {key: 'africa-hiv-drug-resistance-2025/w4', wf: wf4},
  {key: 'africa-hiv-drug-resistance-2025/w5', wf: wf5},
  {key: 'africa-hiv-drug-resistance-2025/w6', wf: wf6},
];

for (const {key, wf} of workflows) {
  const validated = validateWorkflow(JSON.parse(JSON.stringify(wf)));
  const posMap = new Map(validated.nodes.map(n => [n.id, {x: n.x, y: n.y}]));
  const cross = crossings(validated, posMap);
  const run = await executeWorkflow(validated, reason);
  console.log(`\n=== ${key}: ${wf.name} ===`);
  console.log(`  nodes: ${validated.nodes.length}, edges: ${validated.edges.length}, crossings: ${cross}, outputs: ${run.outputs.length}`);
  if (run.unfinished?.length || run.errors?.length) {
    console.error('  FAILED:', JSON.stringify(run.unfinished || run.errors, null, 2));
    process.exit(1);
  }
  for (const r of run.receipts) {
    if (['who_rule', 'moran_nnrti', 'k103n_rule', 'kzn_rule', 'kzn_2x2', 'pool_bn', 'pool_logit', 'pool_tz_class', 'pool_tz_age', 'pool_sub_c', 'seq_pol', 'call_pol', 'dist_tn93'].includes(r.nodeId)) {
      console.log(`  receipt [${r.nodeId}]: ${r.method}`);
    }
  }
}

// =========================================================================
// EMBEDDED PORTRAIT MENTAL-MODEL DIAGRAMS (notes/*.png -> doc.images)
// =========================================================================
const images = {};
async function loadDiagram(filename, alt, caption) {
  const buf = readFileSync(join(REPO, 'notes', filename));
  const digest = sha256(buf);
  const payload = {kind: 'note-image', mime: 'image/png', data: `data:image/png;base64,${buf.toString('base64')}`};
  const checkedPayload = readNoteImagePayload(payload);
  if (!checkedPayload) throw new Error(`Image payload invalid for ${filename}`);
  const verifiedDigest = await noteImageDigest(checkedPayload);
  if (verifiedDigest !== digest) throw new Error(`Image digest mismatch for ${filename}`);
  images[digest] = checkedPayload;
  const meta = {sha256: digest, mime: 'image/png', bytes: buf.length, filename, alt, caption};
  if (!readNoteImage(meta)) throw new Error(`NoteImage metadata invalid for ${filename}`);
  return meta;
}

const imgMentalModel = await loadDiagram(
  '01-hivdr-mental-model-five-parts.png',
  'Problem decomposition card showing three open evidence inputs (277 South Africa isolates from Steegen 2016 plus GenBank KT892975-KT893251, 25 Tanzania ADR cohorts from Henerico 2025, and 40 ADM1 boundaries from geoBoundaries) branching into five focused workflows where every data graph is generated live by Fieldwork.',
  'Breaking one HIV drug resistance synthesis into five smaller, auditable workflows that strictly separate pretreatment from acquired resistance.'
);
const imgPdrAdr = await loadDiagram(
  '02-pdr-vs-adr-clinical-framework.png',
  'Conceptual clinical and surveillance comparison contrasting Pretreatment Drug Resistance (people initiating or re-initiating ART, measuring transmitted resistance and prior exposure, guiding WHO 10% national first-line switch rules, Workflows 1-3) against Acquired Drug Resistance (people already on ART with virological failure, measuring in-host evolutionary selection under drug pressure, guiding second-line switches and dolutegravir surveillance, Workflows 4-5), separated by a red barrier warning never to pool PDR and ADR into one combined estimate.',
  'Pretreatment and acquired HIV drug resistance sample two distinct clinical populations and must stay in separate workflows.'
);
const imgGuardrails = await loadDiagram(
  '03-four-hivdr-guardrails.png',
  'Four-card checklist of epistemic guardrails for HIV drug resistance genomics: 1. Never pool Pretreatment (PDR) with Acquired (ADR); 2. Audit denominators before reading 0% or blank regions; 3. Never infer transmission clusters from shared drug-resistance mutation sites (K103N, M184V, K65R) because convergent drug selection mimics clustering, and genetic closeness never proves transmission direction; 4. Flag back-calculated counts, viral-load failure cutoffs (50 to 1,000 copies/mL), and upstream table typos explicitly in provenance.',
  'Four plain-language guardrails for reading any HIV drug resistance map, sequence table, or pooled meta-analysis.'
);

// =========================================================================
// STORY MAP WRITTEN PARTS (project.publication)
// =========================================================================
const publication = {
  'role:storySubtitle': 'How to separate pretreatment from acquired HIV drug resistance, apply WHO policy thresholds beside sample size, and pool zero-event cohorts across South Africa and Tanzania.',
  'role:storyIntroduction': [
    'When an HIV program scientist asks **"What is the burden of HIV drug resistance, how does it vary by geography, age, and viral subtype, and what does it mean for treatment policy?"**, no single chart or pooled average can answer honestly.',
    'HIV drug resistance is actually **two different epidemiologic worlds**. People *starting* antiretroviral therapy (pretreatment drug resistance, **PDR**) carry transmitted or prior-exposure mutations at single-digit to low-double-digit rates — where **WHO’s 10% NNRTI threshold** triggers a national switch in first-line regimens. People *failing* antiretroviral therapy (acquired drug resistance, **ADR**) carry mutations selected inside the body under drug pressure — often exceeding **80%** for older NNRTIs.',
    '**Our mental model: break one complex HIVDR synthesis into five smaller, auditable workflows** built from three completely open, redistributable datasets (**277** South African HIV-1 *pol* sequences in NCBI GenBank `KT892975–KT893251` reconciled 1-to-1 with Steegen et al. 2016 across all 9 provinces; **25** Tanzanian ADR and subtype cohorts from Henerico et al. 2025 spanning 2004–2021; and clean **geoBoundaries** polygons):',
    '1. **Where did pretreatment resistance cross WHO’s 10% action line?** Map provincial NNRTI PDR and sequencing completion across South Africa’s 9 provinces with exact 95% confidence intervals.\n2. **Which specific mutations drive pretreatment resistance?** Trace the 277 GenBank isolates over time and inspect the 25 resistant mutation profiles (`K103N`, `K65R`, `M184V`).\n3. **Why do zero-event provinces break naive pooling?** Compare Fieldwork’s **binomial-normal GLMM** directly against continuity-corrected **logit (+0.5)** across rare drug classes.\n4. **How high is acquired resistance — and what changed in the dolutegravir era?** Pool 25 Tanzanian ADR cohorts by drug class (`NNRTI`, `NRTI`, `PI`, `INSTI`) and age (`Adults` vs. `Children`).\n5. **Does viral subtype vary inside one country?** Map regional HIV-1 Subtype C across Tanzania’s 31 regions and contrast it with South Africa’s 98.2% Subtype C dominance.',
    'Scroll through the ten live chapters below — every single data graph and map is computed directly from the bundled open datasets by the five Fieldwork workflows — then continue into **Explore** for three plain-language conceptual mental-model diagrams (click any diagram or press **View larger** to inspect full width).',
  ].join('\n\n'),
  'role:conclusion': [
    'Answering all four HIV program questions from Experiment 245 through five separate workflows yields a picture that is both clinically actionable and statistically honest:',
    '- **Pretreatment NNRTI resistance already crossed WHO’s 10% line in pockets of South Africa (2013–2014).** Eastern Cape (**16.0%**, 4/25) and Free State (**12.0%**, 3/25) triggered WHO’s action threshold, while KwaZulu-Natal sat at **8.3%** (10/121). Yet **0%** in Western Cape (`0/5`, 21.7% sequencing completion) and Northern Cape (`0/1`) carried upper 95% bounds of **48.9%** and **83.3%**.\n- **One mutation (`K103N`) explained 64% of resistant pretreatment isolates (16/25)**, while six isolates already carried dual NNRTI + NRTI mutations (including `K65R` and `M184V`) threatening the tenofovir/lamivudine backbone.\n- **Pooling rare resistance demands exact binomial likelihoods.** Across South Africa’s 9 provinces, **7 of 9** had zero protease-inhibitor mutations (`2/277 = 0.72%`). Adding `+0.5` in a standard logit meta-analysis inflated pooled PI PDR nearly fourfold to **2.73%**, whereas Fieldwork’s **binomial-normal** model recovered **0.72%** cleanly.\n- **Acquired resistance among failing patients operates on a 10× higher scale — and shifted with dolutegravir.** Across 25 Tanzanian cohorts (2004–2021), pooled NNRTI ADR reached **87.1%** (Adults **91.3%** vs. Children **77.8%**, *Q* = 6.32, *p* = 0.012) and NRTI ADR **75.8%**, while post-2019 dolutegravir-era cohorts revealed **5.5%** emerging INSTI ADR (*k* = 4).\n- **Viral subtype geography shifts sharply across borders and regions.** South Africa’s 277 GenBank sequences were **98.2% Subtype C** (272/277), whereas Tanzania’s Subtype C share ranged from **53.6%** in southern Mbeya down to **24.2%** in northern Kilimanjaro (*Q* = 31.57, *p* < 0.0001) — with 25 of 31 Tanzanian regions completely unsampled.',
    '**Keep four guardrails beside every HIVDR synthesis:** never pool PDR with ADR; never read `0/5` or `0/1` as zero risk; audit virological-failure cutoffs, back-calculated percentages, and upstream table typos; and protect participant privacy by keeping open data at ADM1 level and masking DRM sites before any future sequence clustering.',
  ].join('\n\n'),
  'role:storyAbout': [
    '**Zero controlled-access or proprietary data.** All six tables in this project are generated deterministically by `scripts/prepare.py` from three fully open sources: Steegen et al. (*PLOS ONE* 2016, `PMC5132262`, **CC BY 4.0**), public NCBI GenBank metadata for accessions `KT892975–KT893251` (**INSDC public sequence archive**), and Henerico et al. (*Viruses* 2025, `PMC12390731`, **CC BY 4.0**). Controlled-access datasets (PHIA, PANGEA-HIV), All-Rights-Reserved flat files (Stanford HIVdb), and non-commercial GADM polygons are **never** bundled.',
    '**Exact 277-of-277 sequence reconciliation (South Africa).** Every single accession in `KT892975–KT893251` carries an isolate code (`13ZAGF<PROV>A<NUM>`) that maps 1-to-1 to Steegen et al. Table 1’s 9 provincial denominators (`25, 25, 47, 121, 13, 27, 13, 1, 5 = 277`) and matches all **25 of 25** Table 2 mutation profiles without a single unmatched record. All 277 collection dates are exact daily dates from GenBank.',
    '**Transparent back-calculation & upstream audit (Tanzania).** Henerico et al. Table 1 prints rounded percentages beside `Genotyped` rather than raw integer numerators. `scripts/prepare.py` back-calculates integer events as `round(pct × genotyped / 100)`, tags every row with `back_calculated = yes`, and logs three upstream Table 1 anomalies in `data_quality_note` (including Crowell et al. printing `participants = 31` alongside `genotyped = 185`, Bircher Adults leaving NNRTI blank, and two studies omitting sampling years).',
    '**Clean open boundaries.** `geo/south-africa-9-provinces.geojson` (`ZAF/ADM1`, CC BY 3.0 IGO) and `geo/tanzania-31-regions.geojson` (`TZA/ADM1`, CC BY 4.0) come from geoBoundaries `gbOpen` snapshot `1c423398`, with two spelling reconciliations logged in `geo/boundary-name-map.csv`: `Nothern Cape` → `Northern Cape` and `Dar-es-salaam` → `Dar es Salaam`.',
  ].join('\n\n'),
  'role:storyCredits': [
    '**South Africa PDR survey:** Steegen K, Carmona S, Bronze M, Papathanasopoulos MA, van Zyl G, Goedhals D, MacLeod W, Sanne I, Stevens WS. *Moderate Levels of Pre-Treatment HIV-1 Antiretroviral Drug Resistance Detected in the First South African National Survey.* **PLOS ONE** 2016;11(12):e0166305. doi:10.1371/journal.pone.0166305 ([PMC5132262](https://pmc.ncbi.nlm.nih.gov/articles/PMC5132262/), **CC BY 4.0**). Underlying HIV-1 *pol* sequences: **NCBI GenBank `KT892975`–`KT893251`** (INSDC public sequence archive).',
    '**Tanzania ADR & Subtypes systematic review:** Henerico S, Lyimo E, Makubi AN, Mshana SE, Kasang C, Mueller A, Kidenya BR, Kalluvya SE. *The Magnitude and Patterns of Acquired Drug Resistance Mutations and Circulating HIV-1 Subtypes in HIV Patients in Tanzania, a Systematic Review and Meta-Analysis.* **Viruses** 2025;17(8):1068. doi:10.3390/v17081068 ([PMC12390731](https://pmc.ncbi.nlm.nih.gov/articles/PMC12390731/), **CC BY 4.0**).',
    '**WHO Policy Reference:** World Health Organization. *Guidelines on the Public Health Response to Pretreatment HIV Drug Resistance* (July 2017, 10% NNRTI PDR threshold).',
    '**Administrative boundaries:** geoBoundaries `gbOpen` (`ZAF/ADM1` OCHA ROSEA / South African Municipal Demarcation Board, **CC BY 3.0 IGO**; `TZA/ADM1` Tanzania National Bureau of Statistics, **CC BY 4.0**).',
    '**Worked example licence:** Released under **CC BY 4.0** (see `LICENSE` and `NOTICE.txt`).',
  ].join('\n\n'),
};

// =========================================================================
// AUTHORED NOTES (8 CHAPTERS + 5 DIAGRAM-BACKED EXPLORE STOPS)
// =========================================================================
const notes = [
  {
    kind: 'authored', id: 'ch1-comp', section: 'Results', fn: 'verification',
    text: [
      '**Start with the denominator funnel (Part 1a):** Before asking where HIV drug resistance is high or low, check how much of each province’s assigned survey actually produced usable viral sequences.',
      'Across South Africa’s nine provinces, Steegen et al. assigned **336** ART-initiating patients and obtained **277** usable HIV-1 *pol* sequences (**82.4%** overall — all 277 verified in public NCBI GenBank `KT892975–KT893251`).',
      'Look at the right-hand map: completion was **94–100%** in KwaZulu-Natal (`121/129`), Eastern Cape (`25/26`), Free State (`25/25`), and Mpumalanga (`27/27`), but dropped to **36.1%** in North West (`13/36`) and just **21.7%** in Western Cape (`5/23`). Northern Cape had only **1** assigned patient (`1/1`). Keep those sparse denominators firmly in mind on the next map.',
    ].join('\n\n'),
    about: 'map_comp',
  },
  {
    kind: 'authored', id: 'ch2-nnrti-map', section: 'Results', fn: 'finding',
    text: [
      '**Testing provinces against WHO’s 10% action threshold (Part 1b):** Under WHO’s 2017 guidelines, pretreatment NNRTI resistance of **10% or higher** signals that efavirenz/nevirapine first-line regimens are compromised and countries should transition to non-NNRTI (dolutegravir-based) therapy.',
      'Workflow 1 feeds Fieldwork’s `rate` output directly into an executable `apply_ruleset` implementing that 10% trigger: **Eastern Cape (16.0%, 4/25)** and **Free State (12.0%, 3/25)** exceed WHO’s 10% line, while **KwaZulu-Natal (8.3%, 10/121)**, **Limpopo (7.7%)**, **North West (7.7%)**, and **Gauteng (6.4%)** sit in the moderate 5–10% band.',
      'Spatial autocorrelation across the 9 provinces is indistinguishable from chance (look at the Moran’s I receipt on the map). And critically, **0%** in Western Cape (`0/5`, exact 95% CI **0.0–48.9%**) and Northern Cape (`0/1`, CI **0.0–83.3%**) reflects tiny denominators — never proof of zero resistance.',
    ].join('\n\n'),
    about: 'map_nnrti',
  },
  {
    kind: 'authored', id: 'ch2b-nnrti-ci', section: 'Results', fn: 'verification',
    text: [
      '**Reading WHO’s 10% action line beside exact 95% confidence intervals (Part 1c):** The live interval chart above is computed directly by Workflow 1’s `rate` step (`nnrti_ci`) with exact Clopper-Pearson 95% intervals across all nine provinces.',
      'Eastern Cape (**16.0%**, 4/25) and Free State (**12.0%**, 3/25) sit above WHO’s 10% action line, while KwaZulu-Natal (**8.3%**, 10/121) has the narrowest interval because it contributed 44% of all sequences. Look at the bottom two rows: **0%** in Western Cape (`0/5`, 21.7% completion) stretches up to **48.9%**, and **0%** in Northern Cape (`0/1`) stretches up to **83.3%** — proving visually why tiny denominators can never be read as proof of low risk.',
    ].join('\n\n'),
    about: 'chart_nnrti_ci',
  },
  {
    kind: 'authored', id: 'ch3-timeline', section: 'Results', fn: 'finding',
    text: [
      '**Exact daily collection dates from 277 public GenBank sequences (Part 2a):** Because every accession in `KT892975–KT893251` carries an exact daily collection date (March 2013 through October 2014) and a province-coded isolate ID, Workflow 2 reconstructs the monthly surveillance curve of sequenced isolates split by whether any surveillance drug resistance mutation (SDRM) was detected.',
      'All 277 isolates were also subtyped in GenBank: **272 of 277 (98.2%)** were **HIV-1 Subtype C**, alongside single isolates of Subtype B, Subtype D, CRF02_AG, A1-C, and A2-C recombinants. That near-uniform Subtype C background contrasts sharply with Tanzania’s multi-subtype mosaic in Part 5.',
    ].join('\n\n'),
    about: 'chart_iso_time',
  },
  {
    kind: 'authored', id: 'ch4-k103n', section: 'Results', fn: 'finding',
    text: [
      '**One mutation explains 64% of resistant pretreatment cases (Part 2b):** Joining all 25 resistant profiles from Steegen et al. Table 2 onto the 277 GenBank isolates lets Workflow 2 classify mutation patterns transparently with `apply_ruleset`.',
      '**K103N** — a single-point NNRTI mutation conferring high-level resistance to efavirenz and nevirapine with minimal viral fitness cost — appeared in **16 of the 25 resistant isolates (64%)**. Even more concerning for future regimens, **6 isolates** already carried **dual-class NNRTI + NRTI resistance** (including **4** with tenofovir-compromising `K65R`, **3** with `M184V`, and one Mpumalanga isolate carrying 6 NRTI mutations including `Q151M`).',
      'Workflow 2’s `two_by_two` check confirms that KwaZulu-Natal’s overall SDRM prevalence (**9.1%**, 11/121) closely matched the other 8 provinces combined (**9.0%**, 14/156; prevalence ratio **1.01**, 95% CI 0.48–2.15) — pretreatment resistance was nationwide, not confined to one province.',
    ].join('\n\n'),
    about: 'chart_k103n',
  },
  {
    kind: 'authored', id: 'ch5-zero-events', section: 'Results', fn: 'method',
    text: [
      '**Why zero-event strata break naive meta-analysis (Part 3):** Rare drug classes — like protease inhibitors (PI) in South Africa or integrase inhibitors (dolutegravir) in new rollouts — routinely produce many **zero-event** provinces or studies.',
      'Workflow 3 runs Fieldwork’s `pool_estimates` twice on the exact same 9-province South Africa table, filters each to its pooled rows, and stacks them live with `append_rows` into the side-by-side comparison chart above:\n- **Binomial-Normal GLMM (exact binomial likelihood, no +0.5):** **NNRTI 8.30%** (95% CI 5.20–13.01%), **NRTI 2.53%** (1.06–5.90%), and **PI 0.72%** (0.14–3.60%) — matching the exact 2/277 crude PI rate without distortion.\n- **Logit with +0.5 continuity correction:** Because **7 of 9 provinces** had zero PI events (including `0/1` in Northern Cape and `0/5` in Western Cape), adding `+0.5` turns `0/1` into `25%` and inflates the pooled PI estimate nearly **3.8-fold to 2.73%** (CI 1.01–7.14%).',
      'This live workflow comparison reproduces the exact empirical reason **Experiment 245** added the binomial-normal model (`lab check 65`) to Fieldwork.',
    ].join('\n\n'),
    about: 'chart_compare_models',
  },
  {
    kind: 'authored', id: 'ch6-tz-adr', section: 'Results', fn: 'finding',
    text: [
      '**Entering a different world: Acquired HIVDR in Tanzania (Part 4a):** Now we switch from patients *starting* ART to **25 Tanzanian cohorts (2004–2021)** of patients experiencing **virological failure on ART** (Henerico et al., *Viruses* 2025). Because PDR and ADR measure completely different clinical stages, they sit in separate workflows and are never pooled together.',
      'Using Fieldwork’s binomial-normal model across drug classes (live pooled chart above), acquired resistance splits sharply across a **301.3 between-class Cochran’s Q (p < 0.0001)**:\n- **NNRTI ADR:** **87.1%** (95% CI 80.1–91.9%, I² = 87%, *k* = 23 cohorts) — **10.5× higher** than South Africa’s pretreatment NNRTI rate.\n- **NRTI ADR:** **75.8%** (95% CI 67.1–82.8%, I² = 88%, *k* = 24).\n- **INSTI ADR (2019+ dolutegravir era):** **5.5%** (95% CI 2.4–12.0%, I² = 0%, *k* = 4).\n- **PI ADR:** **5.1%** (95% CI 2.6–9.6%, I² = 54%, *k* = 8).',
      'Look at the policy-era story: sky-high 76–87% acquired NRTI/NNRTI failure drove Tanzania’s 2019 transition to tenofovir/lamivudine/dolutegravir (TLD), shifting genomic surveillance toward early detection of rare **5.5% INSTI resistance**.',
    ].join('\n\n'),
    about: 'chart_tz_class',
  },
  {
    kind: 'authored', id: 'ch7-tz-age', section: 'Results', fn: 'finding',
    text: [
      '**Adults vs. children — and why assay cutoffs & source audits matter (Part 4b):** Stratifying Tanzania’s 23 NNRTI ADR cohorts by age group (live pooled chart above; full cohort rows in `tbl_tz_age`) uncovers a statistically significant gap: **Adults averaged 91.3% NNRTI ADR** (95% CI 82.4–95.9%, *k* = 15) versus **77.8% in Children** (95% CI 67.5–85.5%, *k* = 8; between-group **Q = 6.32, p = 0.0119**).',
      'Yet high heterogeneity within both groups (I² = 89% in adults, 60% in children) reflects real methodological differences recorded in `data/tanzania-adr-cohorts.csv`: cohorts defined virological failure using **four different viral-load cutoffs** (`50`, `200`, `400`, and `1,000` copies/mL), and Table 1 printed rounded percentages alongside an upstream typo in Crowell et al. (`participants = 31` vs. `genotyped = 185`). Auditing source tables before trusting pooled intervals is non-negotiable.',
    ].join('\n\n'),
    about: 'chart_tz_age',
  },
  {
    kind: 'authored', id: 'ch8a-tz-subtypes-chart', section: 'Results', fn: 'finding',
    text: [
      '**Regional HIV-1 Subtype C pooled estimates across Tanzania (Part 5a):** Unlike South Africa — where 98.2% of our 277 GenBank sequences were Subtype C — Tanzania sits at a major East/Southern African HIV-1 subtype crossroads.',
      'Workflow 5 pools Subtype C share across each surveyed region with at least two cohorts (**between-region Q = 31.57 on 4 df, p < 0.0001**, live chart above): **Mbeya** in the Southern Highlands averaged **53.6% Subtype C** (CI 41.0–65.8%), **Morogoro** **42.8%**, **Dar es Salaam** **35.1%**, **Manyara** **27.9%**, and northern **Kilimanjaro** **24.2%** (single-cohort Mwanza is reported transparently without pooling).',
    ].join('\n\n'),
    about: 'chart_sub_c',
  },
  {
    kind: 'authored', id: 'ch8-tz-subtypes', section: 'Results', fn: 'finding',
    text: [
      '**Mapping Tanzania’s subtype gradient — and its 25 unsampled regions (Part 5b):** Putting those regional Subtype C shares onto Tanzania’s **31 administrative regions** makes both geography and surveillance coverage immediately visible.',
      'Southern Mbeya borders Subtype C–dominant Malawi and Zambia, while northern Kilimanjaro mixes Subtype A1, Subtype D, and recombinants. Equally striking is all the unshaded territory on the right-hand map: **25 of Tanzania’s 31 regions** had zero regional cohorts in the 2025 review — reminding us once again that blank polygons reflect **surveillance coverage gaps**, not absence of HIV.',
    ].join('\n\n'),
    about: 'map_sub_c',
  },
  {
    kind: 'authored', id: 'ch9-phase-b-sequences', section: 'Results', fn: 'finding',
    text: [
      '**Closing the loop from raw DNA sequences (Part 6, Phase B):** Instead of starting from pre-tabulated mutations, Workflow 6 begins directly with the **277 raw GenBank HIV-1 *pol* Sanger FASTA sequences** (`KT892975–KT893251`), aligns them in WebAssembly against bundled **HXB2 (`K03455.1`)** under WHO CPR **strict-phased** IUPAC rules, and reproduces **277/277** Table 2 WHO 2009 SDRM classifications (**23 NNRTI, 7 NRTI, 2 PI**) directly through `Apply ruleset`.',
      'In parallel, `Genetic distance` computes all **38,226** pairwise **TN93** distances after **masking all 43 WHO 2009 SDRM codons (129 nt)** so convergent drug selection cannot fabricate links, revealing **3 molecular pairs (6 isolates)** at TN93 ≤ 0.015 (`KT892997.1–KT893005.1`, `KT893046.1–KT893047.1`, and `KT893088.1–KT893155.1`). As the receipt states: *genetic closeness is not proven transmission; identical sequences can reflect duplicate sampling*.',
    ].join('\n\n'),
    about: 'net_clusters',
  },

  // --- 3 CONCEPTUAL EXPLORE STOPS (pure mental-model diagrams; all data charts are live above) ---
  {
    kind: 'authored', id: 'explore-mental-model', section: 'Methods', fn: 'rationale',
    text: [
      '**1. The Mental Model: Breaking One HIVDR Synthesis into Five Parts**',
      'Multi-country HIV drug resistance reviews easily become overwhelming when drug classes, treatment stages, mutation names, and meta-analysis models collide in a single table. The conceptual map below shows how this Story Map decomposes three open inputs into five clean, auditable Fieldwork workflows — with every data graph computed live from the bundled datasets.',
    ].join('\n\n'),
    image: imgMentalModel,
  },
  {
    kind: 'authored', id: 'explore-pdr-adr', section: 'Discussion', fn: 'finding',
    text: [
      '**2. Clinical & Surveillance Framework: Pretreatment (PDR) vs. Acquired (ADR)**',
      'The map zooms to **Dar es Salaam and Morogoro** (9 combined ADR cohorts in Henerico et al. 2025). Keep this conceptual boundary beside every resistance review: ART-initiating patients (Workflows 1–3) and ART-failing patients (Workflows 4–5) measure different biological processes and answer different policy decisions, so they must never be pooled into one average.',
    ].join('\n\n'),
    image: imgPdrAdr,
  },
  {
    kind: 'authored', id: 'explore-guardrails', section: 'Discussion', fn: 'limitation',
    text: [
      '**3. Four Guardrails — Plus Tanzania’s 25 Unsampled Regions**',
      'Pulling back across **all 31 regions of Tanzania** keeps the 25 unshaded surveillance gaps in view. Keep these four conceptual guardrails as a pocket checklist for any HIV drug resistance investigation: separate PDR from ADR, respect small-sample uncertainty and blank polygons, mask convergent DRM sites before any molecular clustering, and flag back-calculated counts, assay cutoffs, and upstream table typos explicitly.',
    ].join('\n\n'),
    image: imgGuardrails,
  },
];

// Verify readNotes drops nothing
const checkedNotes = readNotes(notes);
if (checkedNotes.notes.length !== notes.length) {
  throw new Error(`readNotes dropped ${notes.length - checkedNotes.notes.length} note(s)!`);
}

// Chronologically ordered timeline strip dates (Part 1a -> Part 2a -> Part 4a -> Part 5b)
const story = {
  marks: [
    {id: 'ch1-comp', workflow: 'africa-hiv-drug-resistance-2025/w1', node: 'map_comp', title: 'Part 1a · Denominator funnel: sequencing completion across South Africa', note: 'ch1-comp', date: '2013-03-01', dateEnd: '2014-10-31', view: {lat: -29.0, lng: 24.5, zoom: 5}},
    {id: 'ch2-nnrti-map', workflow: 'africa-hiv-drug-resistance-2025/w1', node: 'map_nnrti', title: 'Part 1b · Where pretreatment NNRTI resistance crossed WHO’s 10% line', note: 'ch2-nnrti-map', view: {lat: -29.0, lng: 24.5, zoom: 5}},
    {id: 'ch2b-nnrti-ci', workflow: 'africa-hiv-drug-resistance-2025/w1', node: 'chart_nnrti_ci', title: 'Part 1c · Small denominators: exact 95% confidence intervals across 9 provinces', note: 'ch2b-nnrti-ci'},
    {id: 'ch3-timeline', workflow: 'africa-hiv-drug-resistance-2025/w2', node: 'chart_iso_time', title: 'Part 2a · Monthly collection timeline of 277 GenBank HIV-1 pol isolates', note: 'ch3-timeline', date: '2013-06-01', dateEnd: '2014-07-31'},
    {id: 'ch4-k103n', workflow: 'africa-hiv-drug-resistance-2025/w2', node: 'chart_k103n', title: 'Part 2b · K103N dominance and dual-class resistance profiles', note: 'ch4-k103n'},
    {id: 'ch5-zero-events', workflow: 'africa-hiv-drug-resistance-2025/w3', node: 'chart_compare_models', title: 'Part 3 · Live comparison: Binomial-Normal vs. Logit (+0.5) on zero-event strata', note: 'ch5-zero-events'},
    {id: 'ch6-tz-adr', workflow: 'africa-hiv-drug-resistance-2025/w4', node: 'chart_tz_class', title: 'Part 4a · Acquired HIVDR in Tanzania: NNRTI 87.1% vs. DTG-era INSTI 5.5%', note: 'ch6-tz-adr', date: '2019-01-01', dateEnd: '2021-12-31'},
    {id: 'ch7-tz-age', workflow: 'africa-hiv-drug-resistance-2025/w4', node: 'chart_tz_age', title: 'Part 4b · Adults (91.3%) vs. Children (77.8%) and source-table audits', note: 'ch7-tz-age'},
    {id: 'ch8a-tz-subtypes-chart', workflow: 'africa-hiv-drug-resistance-2025/w5', node: 'chart_sub_c', title: 'Part 5a · Pooled HIV-1 Subtype C share across 5 Tanzanian regions', note: 'ch8a-tz-subtypes-chart'},
    {id: 'ch8-tz-subtypes', workflow: 'africa-hiv-drug-resistance-2025/w5', node: 'map_sub_c', title: 'Part 5b · Mapping Tanzania’s Subtype C gradient and 25 unsampled regions', note: 'ch8-tz-subtypes', date: '2025-08-01', dateEnd: '2025-08-31', view: {lat: -6.3, lng: 35.0, zoom: 6}},
    {id: 'ch9-phase-b-sequences', workflow: 'africa-hiv-drug-resistance-2025/w6', node: 'net_clusters', title: 'Part 6 · Live from 277 raw GenBank pol sequences: WHO SDRM calling and masked TN93 molecular clusters', note: 'ch9-phase-b-sequences'},
  ],
  explore: {
    notes: [
      'explore-mental-model',
      'explore-pdr-adr',
      'explore-guardrails',
    ],
    views: {
      'explore-mental-model': {lat: -6.30, lng: 35.00, zoom: 6},
      'explore-pdr-adr': {lat: -6.82, lng: 38.40, zoom: 7},
      'explore-guardrails': {lat: -6.30, lng: 35.00, zoom: 6},
    },
  },
};

const validStory = readStory(story, workflows.map(w => w.key));
if (!validStory || validStory.marks.length !== 11 || validStory.explore?.notes.length !== 3) {
  throw new Error('Story failed readStory validation!');
}

const now = '2026-12-13T19:15:00.000Z';
const project = {
  schema: 'fieldwork/project/2',
  id: 'africa-hiv-drug-resistance-2025',
  name: 'Africa HIV drug resistance genomic epidemiology, 2013–2025',
  subject: 'South Africa 9-province pretreatment HIVDR (277 GenBank isolates) beside Tanzania 25-cohort acquired HIVDR and HIV-1 subtypes',
  targets: ['story-map'],
  workflows: workflows.map(({key}) => key),
  createdAt: now,
  changedAt: now,
  notes,
  publication,
  story: validStory,
};

const validatedProject = validateProject(project);
if (validatedProject.notes?.length !== notes.length) throw new Error('validateProject dropped notes!');
if (Object.keys(validatedProject.publication ?? {}).length !== Object.keys(publication).length) throw new Error('validateProject dropped publication keys!');
if (validatedProject.story?.marks?.length !== 11 || validatedProject.story?.explore?.notes?.length !== 3) throw new Error('validateProject dropped story items!');

const doc = projectDocument(validatedProject, workflows.map(({key, wf}) => {
  const copy = structuredClone(wf);
  assignPayloadRefs(copy);
  return {key, document: copy};
}), images);

const gz = gzipSync(Buffer.from(JSON.stringify(doc)), {level: 9});
const outPath = join(REPO, 'fieldwork-project.json.gz');
writeFileSync(outPath, gz);
console.log(`\nWrote ${outPath}: ${gz.length.toLocaleString('en')} bytes (sha256: ${sha256(gz)})`);

// =========================================================================
// FULL ROUND-TRIP VERIFICATION OF SAVED fieldwork-project.json.gz
// =========================================================================
const decompressed = JSON.parse(gunzipSync(readFileSync(outPath)).toString('utf8'));
const readBack = readProjectDocument(decompressed);
const projectBack = validateProject(readBack.project);
if (readBack.workflows.length !== 6) throw new Error('Expected 6 workflows on readBack');
if (Object.keys(readBack.images ?? {}).length !== 3) throw new Error('Expected 3 images on readBack');
if (projectBack.notes?.length !== notes.length) throw new Error('Round-trip lost notes!');
for (let i = 0; i < readBack.workflows.length; i++) {
  const hydrated = workflowOfProject(readBack, i);
  const valid = validateWorkflow(hydrated);
  const res = await executeWorkflow(valid, reason);
  if (res.unfinished?.length || res.errors?.length) {
    throw new Error(`Round-trip workflow ${i + 1} failed execution!`);
  }
}
console.log(`Round-trip verified: validateProject OK (${Object.keys(projectBack.publication).length} publication parts, ${projectBack.notes.length} notes, 3 diagrams, ${projectBack.story.marks.length} chapters, ${projectBack.story.explore.notes.length} Explore stops); 6/6 hydrated workflows executed cleanly.`);
