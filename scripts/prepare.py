#!/usr/bin/env python3
"""
Deterministic data and boundary builder for the Africa HIV Drug Resistance (HIVDR)
genomic epidemiology worked example and Story Map.

Sources (all open, redistributable, zero controlled-access or non-commercial data):
  1. Steegen et al., PLOS ONE 2016 (PMC5132262, CC BY 4.0) — South Africa 9-province PDR survey
  2. NCBI GenBank KT892975-KT893251 (INSDC public sequence archive) — 277 HIV-1 pol isolate metadata
  3. Henerico et al., Viruses 2025 (PMC12390731, CC BY 4.0) — Tanzania 25-cohort ADR & HIV-1 subtypes
  4. geoBoundaries gbOpen snapshot 1c423398: ZAF/ADM1 (CC BY 3.0 IGO), TZA/ADM1 (CC BY 4.0)
"""
import argparse
import csv
import datetime
import json
import os
import re
import xml.etree.ElementTree as ET
from collections import Counter

PROV_MAP = {
    'EC': 'Eastern Cape',
    'FS': 'Free State',
    'GP': 'Gauteng',
    'KZ': 'KwaZulu-Natal',
    'LP': 'Limpopo',
    'MP': 'Mpumalanga',
    'NC': 'Northern Cape',
    'NW': 'North West',
    'WC': 'Western Cape',
}


def cell_text(el):
    return ' '.join(''.join(el.itertext()).split())


def round_coords(coords, ndigits=5):
    if isinstance(coords, (int, float)):
        return round(coords, ndigits)
    return [round_coords(c, ndigits) for c in coords]


def parse_gb_date(s):
    s = s.strip()
    for fmt in ('%d-%b-%Y', '%b-%Y', '%Y'):
        try:
            dt = datetime.datetime.strptime(s, fmt)
            if fmt == '%b-%Y':
                dt = dt.replace(day=15)
            elif fmt == '%Y':
                dt = dt.replace(month=7, day=1)
            return dt.strftime('%Y-%m-%d'), ('exact' if fmt == '%d-%b-%Y' else 'imputed')
        except ValueError:
            pass
    raise ValueError(f'Unparseable GenBank date: {s!r}')


def parse_num(s):
    s = s.strip().replace('–', '-').replace('—', '-')
    if not s or s in ('-', 'NA', 'NR'):
        return None
    return float(s)


def parse_int(s):
    v = parse_num(s)
    return int(round(v)) if v is not None else None


def parse_year_mid(s):
    s = s.strip().replace('–', '-').replace('—', '-')
    m = re.findall(r'(20\d{2})', s)
    if not m:
        return None
    ys = [int(x) for x in m]
    return int(round(sum(ys) / len(ys)))


def write_csv(path, fieldnames, rows):
    with open(path, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        w.writerows(rows)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--source-dir', required=True)
    args = ap.parse_args()
    src = args.source_dir
    repo = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

    # -------------------------------------------------------------------------
    # 1. STEEGEN ET AL. 2016 (PMC5132262) + GENBANK KT892975-KT893251 (277 isolates)
    # -------------------------------------------------------------------------
    r_za = ET.parse(os.path.join(src, 'PMC5132262.xml')).getroot()
    t1_trs = r_za.findall('.//table-wrap')[0].findall('.//tr')[1:]
    t2_trs = r_za.findall('.//table-wrap')[1].findall('.//tr')[1:]

    provinces = []
    prov_expected = {}
    for tr in t1_trs:
        cells = [cell_text(c) for c in tr.findall('./*')]
        prov_raw = cells[0].replace('*', '').strip()
        if prov_raw.upper() == 'TOTAL':
            assert int(cells[2]) == 336
            assert int(cells[3]) == 277
            assert int(cells[4]) == 25
            assert int(cells[7]) == 23
            assert int(cells[10]) == 7
            assert int(cells[13]) == 2
            continue
        code = [k for k, v in PROV_MAP.items() if v == prov_raw][0]
        row = {
            'province': prov_raw,
            'province_code': code,
            'patients_on_art_pct': float(cells[1]),
            'assigned_samples': int(cells[2]),
            'available_sequences': int(cells[3]),
            'any_sdrm': int(cells[4]),
            'nnrti_sdrm': int(cells[7]),
            'nrti_sdrm': int(cells[10]),
            'pi_sdrm': int(cells[13]),
        }
        provinces.append(row)
        prov_expected[prov_raw] = row

    assert len(provinces) == 9
    assert sum(r['assigned_samples'] for r in provinces) == 336
    assert sum(r['available_sequences'] for r in provinces) == 277

    # Parse Table 2 (25 resistant isolates)
    t2_map = {}
    for tr in t2_trs:
        c = [cell_text(td) for td in tr.findall('./*')]
        sid = c[0]
        nnrti_n = 0 if c[1].lower() == 'none' else int(c[1])
        nrti_n = 0 if c[3].lower() == 'none' else int(c[3])
        pi_n = 0 if c[5].lower() == 'none' else int(c[5])
        t2_map[sid] = {
            'nnrti_count': nnrti_n,
            'nnrti_mutations': c[2] if nnrti_n else 'None',
            'nrti_count': nrti_n,
            'nrti_mutations': c[4] if nrti_n else 'None',
            'pi_count': pi_n,
            'pi_mutations': c[6] if pi_n else 'None',
        }
    assert len(t2_map) == 25

    # Parse all 277 GenBank metadata entries and join Table 2 1-to-1
    with open(os.path.join(src, 'KT892975_KT893251_esummary.json'), encoding='utf-8') as f:
        gb = json.load(f)
    assert len(gb) == 277

    isolates = []
    matched_t2 = set()
    prov_counts = Counter()
    prov_any = Counter()
    prov_nnrti = Counter()
    prov_nrti = Counter()
    prov_pi = Counter()

    for acc in sorted(gb.keys()):
        rec = gb[acc]
        st = dict(zip(rec['subtype'].split('|'), rec['subname'].split('|')))
        iso = st['isolate']
        m = re.match(r'^(\d{2})ZAGF([A-Z]{2})([A-Z])(\d+)$', iso)
        assert m, f'Unexpected isolate format: {acc} {iso}'
        _, pc, grp, num = m.groups()
        prov = PROV_MAP[pc]
        sid = f'GF-{pc}-{grp}-{num}'
        iso_date, date_src = parse_gb_date(st['collection_date'])
        mut = t2_map.get(sid)
        any_sdrm = 'Yes' if mut else 'No'
        if mut:
            matched_t2.add(sid)
            prov_any[prov] += 1
            if mut['nnrti_count'] > 0:
                prov_nnrti[prov] += 1
            if mut['nrti_count'] > 0:
                prov_nrti[prov] += 1
            if mut['pi_count'] > 0:
                prov_pi[prov] += 1
        prov_counts[prov] += 1
        isolates.append({
            'accession': rec['accessionversion'],
            'sample_id': sid,
            'genbank_isolate': iso,
            'province': prov,
            'province_code': pc,
            'collection_date': iso_date,
            'date_source': date_src,
            'subtype': st.get('subtype', 'Unknown'),
            'pol_length_bp': int(rec['slen']),
            'any_sdrm': any_sdrm,
            'nnrti_count': mut['nnrti_count'] if mut else 0,
            'nnrti_mutations': mut['nnrti_mutations'] if mut else 'None',
            'nrti_count': mut['nrti_count'] if mut else 0,
            'nrti_mutations': mut['nrti_mutations'] if mut else 'None',
            'pi_count': mut['pi_count'] if mut else 0,
            'pi_mutations': mut['pi_mutations'] if mut else 'None',
            'isolates': 1,
        })

    assert len(matched_t2) == 25, f'Expected 25/25 Table 2 matches, got {len(matched_t2)}'
    for prov, exp in prov_expected.items():
        assert prov_counts[prov] == exp['available_sequences'], f'{prov} count mismatch'
        assert prov_any[prov] == exp['any_sdrm'], f'{prov} any_sdrm mismatch'
        assert prov_nnrti[prov] == exp['nnrti_sdrm'], f'{prov} nnrti mismatch'
        assert prov_nrti[prov] == exp['nrti_sdrm'], f'{prov} nrti mismatch'
        assert prov_pi[prov] == exp['pi_sdrm'], f'{prov} pi mismatch'

    write_csv(
        os.path.join(repo, 'data/south-africa-277-isolates.csv'),
        list(isolates[0].keys()),
        isolates,
    )
    write_csv(
        os.path.join(repo, 'data/south-africa-pdr-provinces.csv'),
        list(provinces[0].keys()),
        provinces,
    )

    za_by_class = []
    for r in provinces:
        for dc, col in (('NNRTI', 'nnrti_sdrm'), ('NRTI', 'nrti_sdrm'), ('PI', 'pi_sdrm')):
            za_by_class.append({
                'province': r['province'],
                'drug_class': dc,
                'events': r[col],
                'total': r['available_sequences'],
            })
    write_csv(
        os.path.join(repo, 'data/south-africa-pdr-by-class.csv'),
        ['province', 'drug_class', 'events', 'total'],
        za_by_class,
    )

    # -------------------------------------------------------------------------
    # 2. HENERICO ET AL. 2025 (PMC12390731) — TANZANIA 25 ADR & SUBTYPE COHORTS
    # -------------------------------------------------------------------------
    r_tz = ET.parse(os.path.join(src, 'PMC12390731.xml')).getroot()
    tz_trs = r_tz.findall('.//table-wrap')[0].findall('.//tr')[2:]

    tz_cohorts = []
    tz_by_class = []
    last_meta = {}
    for idx, tr in enumerate(tz_trs):
        cells = [cell_text(c) for c in tr.findall('./*')]
        # Two studies (Bircher et al. and Kamori et al.) split Adults and Children across two rows
        # using rowspan on the first 4 columns (index, Author, Sampling Year, Region).
        if len(cells) == 22:
            num, author, yr_raw, region = cells[0], cells[1], cells[2], cells[3]
            rest = cells[4:]
            last_meta = {'num': num, 'author': author, 'yr_raw': yr_raw, 'region': region}
        elif len(cells) == 18:
            num, author, yr_raw, region = last_meta['num'], last_meta['author'], last_meta['yr_raw'], last_meta['region']
            rest = cells
        else:
            raise AssertionError(f'Unexpected column count ({len(cells)}) on row {idx}: {cells}')

        # Clean author citation marker like "[8]" and lowercase typo "barabona"
        author_clean = re.sub(r'\s*\[\d+\]', '', author).strip()
        if author_clean.startswith('barabona'):
            author_clean = 'Barabona et al.'
        region_clean = 'National' if 'national' in region.lower() else region.strip()
        age_raw = rest[1].strip()
        age_clean = 'Children' if age_raw.lower() == 'children' else 'Adults'

        participants = parse_int(rest[0])
        vf_thresh = parse_int(rest[4])
        genotyped = parse_int(rest[6])
        overall_pct = parse_num(rest[9])
        nrti_pct = parse_num(rest[10])
        nnrti_pct = parse_num(rest[11])
        pi_pct = parse_num(rest[12])
        insti_pct = parse_num(rest[13])
        sub_a1 = parse_num(rest[14])
        sub_c = parse_num(rest[15])
        sub_d = parse_num(rest[16])
        sub_crf = parse_num(rest[17])

        mid_yr = parse_year_mid(yr_raw)
        cohort_id = f'{author_clean} ({age_clean})'
        # Disambiguate authors appearing twice in different years (Ramadhan, Dow)
        if any(r['cohort_id'] == cohort_id for r in tz_cohorts):
            cohort_id = f'{author_clean} {yr_raw} ({age_clean})'

        flags = []
        if participants is not None and genotyped is not None and participants < genotyped:
            flags.append(f'upstream Table 1 typo: participants ({participants}) < genotyped ({genotyped})')
        if mid_yr is None:
            flags.append('sampling year not reported in Table 1')
        if nnrti_pct is None:
            flags.append('NNRTI % blank in Table 1')

        def back_ev(pct):
            if pct is None or genotyped is None:
                return ''
            return int(round(pct * genotyped / 100.0))

        ev_ov = back_ev(overall_pct)
        ev_nrti = back_ev(nrti_pct)
        ev_nnrti = back_ev(nnrti_pct)
        ev_pi = back_ev(pi_pct)
        ev_insti = back_ev(insti_pct)
        ev_a1 = back_ev(sub_a1)
        ev_c = back_ev(sub_c)
        ev_d = back_ev(sub_d)
        ev_crf = back_ev(sub_crf)

        tz_cohorts.append({
            'cohort_id': cohort_id,
            'study_ref': author_clean,
            'sampling_year_raw': yr_raw or 'Not reported',
            'midpoint_year': mid_yr if mid_yr is not None else '',
            'region': region_clean,
            'age_group': age_clean,
            'vf_threshold': vf_thresh if vf_thresh is not None else '',
            'participants': participants if participants is not None else '',
            'genotyped': genotyped if genotyped is not None else '',
            'overall_drm_pct': overall_pct if overall_pct is not None else '',
            'nrti_pct': nrti_pct if nrti_pct is not None else '',
            'nnrti_pct': nnrti_pct if nnrti_pct is not None else '',
            'pi_pct': pi_pct if pi_pct is not None else '',
            'insti_pct': insti_pct if insti_pct is not None else '',
            'events_overall': ev_ov,
            'events_nrti': ev_nrti,
            'events_nnrti': ev_nnrti,
            'events_pi': ev_pi,
            'events_insti': ev_insti,
            'subtype_a1_pct': sub_a1 if sub_a1 is not None else '',
            'subtype_c_pct': sub_c if sub_c is not None else '',
            'subtype_d_pct': sub_d if sub_d is not None else '',
            'crf_urf_pct': sub_crf if sub_crf is not None else '',
            'events_subtype_a1': ev_a1,
            'events_subtype_c': ev_c,
            'events_subtype_d': ev_d,
            'events_crf_urf': ev_crf,
            'back_calculated': 'yes',
            'data_quality_note': '; '.join(flags) if flags else 'ok',
        })

        for dc, ev in (('NNRTI', ev_nnrti), ('NRTI', ev_nrti), ('PI', ev_pi), ('INSTI', ev_insti)):
            if ev != '' and genotyped:
                tz_by_class.append({
                    'cohort_id': cohort_id,
                    'region': region_clean,
                    'age_group': age_clean,
                    'midpoint_year': mid_yr if mid_yr is not None else '',
                    'drug_class': dc,
                    'events': ev,
                    'total': genotyped,
                    'back_calculated': 'yes',
                })

    assert len(tz_cohorts) == 25, f'Expected 25 Tanzania cohorts, got {len(tz_cohorts)}'
    write_csv(
        os.path.join(repo, 'data/tanzania-adr-cohorts.csv'),
        list(tz_cohorts[0].keys()),
        tz_cohorts,
    )
    write_csv(
        os.path.join(repo, 'data/tanzania-adr-by-class.csv'),
        ['cohort_id', 'region', 'age_group', 'midpoint_year', 'drug_class', 'events', 'total', 'back_calculated'],
        tz_by_class,
    )

    # Regional Subtype C aggregation table for Tanzania choropleth (6 named regions)
    tz_reg_sub = []
    named_regions = sorted({r['region'] for r in tz_cohorts if r['region'] != 'National' and r['events_subtype_c'] != ''})
    for reg in named_regions:
        sub = [r for r in tz_cohorts if r['region'] == reg and r['events_subtype_c'] != '']
        gen = sum(r['genotyped'] for r in sub)
        c_ev = sum(r['events_subtype_c'] for r in sub)
        a1_ev = sum(r['events_subtype_a1'] for r in sub if r['events_subtype_a1'] != '')
        d_ev = sum(r['events_subtype_d'] for r in sub if r['events_subtype_d'] != '')
        crf_ev = sum(r['events_crf_urf'] for r in sub if r['events_crf_urf'] != '')
        tz_reg_sub.append({
            'region': reg,
            'cohorts': len(sub),
            'genotyped': gen,
            'subtype_c_events': c_ev,
            'subtype_a1_events': a1_ev,
            'subtype_d_events': d_ev,
            'crf_urf_events': crf_ev,
        })
    write_csv(
        os.path.join(repo, 'data/tanzania-regional-subtypes.csv'),
        list(tz_reg_sub[0].keys()),
        tz_reg_sub,
    )

    # -------------------------------------------------------------------------
    # 3. BOUNDARIES: ZAF/ADM1 (9 provinces) + TZA/ADM1 (31 regions)
    # -------------------------------------------------------------------------
    name_map_rows = []

    def clean_geojson(in_file, out_file, country_iso, renames):
        g = json.load(open(os.path.join(src, in_file), encoding='utf-8'))
        feats = []
        for feat in g['features']:
            p = feat['properties']
            raw_name = p['shapeName']
            clean_name = renames.get(raw_name, raw_name)
            name_map_rows.append({
                'country_iso': country_iso,
                'shapeID': p['shapeID'],
                'geoboundaries_name': raw_name,
                'reconciled_name': clean_name,
                'note': 'spelling reconciled' if clean_name != raw_name else 'exact match',
            })
            geom = dict(feat['geometry'])
            geom['coordinates'] = round_coords(geom['coordinates'], 5)
            feats.append({
                'type': 'Feature',
                'properties': {
                    'shapeID': p['shapeID'],
                    'shapeName': clean_name,
                    'shapeISO': p.get('shapeISO', ''),
                    'shapeGroup': country_iso,
                },
                'geometry': geom,
            })
        out = {'type': 'FeatureCollection', 'features': feats}
        with open(os.path.join(repo, out_file), 'w', encoding='utf-8') as f:
            json.dump(out, f, separators=(',', ':'))
        return feats

    zaf_feats = clean_geojson('ZAF-ADM1.geojson', 'geo/south-africa-9-provinces.geojson', 'ZAF', {'Nothern Cape': 'Northern Cape'})
    tza_feats = clean_geojson('TZA-ADM1.geojson', 'geo/tanzania-31-regions.geojson', 'TZA', {'Dar-es-salaam': 'Dar es Salaam'})
    assert len(zaf_feats) == 9
    assert len(tza_feats) == 31
    zaf_names = {f['properties']['shapeName'] for f in zaf_feats}
    tza_names = {f['properties']['shapeName'] for f in tza_feats}
    assert zaf_names == set(PROV_MAP.values()), f'ZAF mismatch: {zaf_names ^ set(PROV_MAP.values())}'
    assert set(named_regions).issubset(tza_names), f'TZA missing: {set(named_regions) - tza_names}'

    write_csv(
        os.path.join(repo, 'geo/boundary-name-map.csv'),
        ['country_iso', 'shapeID', 'geoboundaries_name', 'reconciled_name', 'note'],
        name_map_rows,
    )

    print('Prepared cleanly:')
    print(f'  South Africa isolates: {len(isolates)} (25/25 resistant matched to GenBank KT892975-KT893251)')
    print(f'  South Africa provinces: {len(provinces)} (336 assigned -> 277 sequenced)')
    print(f'  Tanzania ADR cohorts: {len(tz_cohorts)} ({len(tz_by_class)} cohort-by-class rows across {len(named_regions)} named regions + National)')
    print(f'  Boundaries: ZAF {len(zaf_feats)} provinces, TZA {len(tza_feats)} regions (2 spelling reconciliations logged)')


if __name__ == '__main__':
    main()
