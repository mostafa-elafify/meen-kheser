# Reads the PDF and image inputs of the sample orders through SIE (document + OCR) and saves the text in data/desk/extracted.json.
# Needs a running sie-server with the model `docling:ocr` (SIE_BASE_URL, default http://localhost:8767). Prints an error and exits if unreachable.
import json, hashlib, os, sys
from sie_sdk import SIEClient
root = os.path.join(os.path.dirname(__file__), '..')
cases = json.load(open(os.path.join(root, 'data/desk/cases.json')))
c = SIEClient(os.environ.get('SIE_BASE_URL', 'http://localhost:8767'))
MODEL = 'docling:ocr'
out = {}
for case in cases:
    f = case.get('file')
    if not f: continue
    data = open(os.path.join(root, f), 'rb').read()
    fmt = f.rsplit('.', 1)[1].lower()
    item = {'document': {'data': data, 'format': fmt}}
    r = c.extract(MODEL, item, wait_for_capacity=False, provision_timeout_s=200)
    d = r['data']; doc = d.get('document') or {}
    tables = doc.get('tables') or []
    raw = (d.get('markdown') or d.get('text') or '').strip()
    if tables:
        # A purchase-order table: one typed line per row, "qty unit item", read from the SIE table cells.
        cells = tables[0]['data']['table_cells']
        rows = {}
        for cell in cells: rows.setdefault(cell['start_row_offset_idx'], {})[cell['start_col_offset_idx']] = cell['text'].strip()
        head = [h.lower() for h in rows[min(rows)].values()] if rows else []
        ix = {k: head.index(k) for k in ('item', 'qty', 'unit') if k in head}
        lines = []
        for r_i in sorted(rows)[1:]:
            row = rows[r_i]; lines.append(' '.join(x for x in (row.get(ix.get('qty', 1), ''), row.get(ix.get('unit', 2), ''), row.get(ix.get('item', 0), '')) if x))
        text = '\n'.join(lines)
    else:
        parts = [t.get('text', '').strip() for t in doc.get('texts', [])]
        text = '\n'.join(x for x in parts if x) or raw
    out[case['id']] = {'file': f, 'sha256': hashlib.sha256(data).hexdigest(), 'model': 'SIE ' + MODEL, 'text': text, 'raw': raw}
    print(case['id'], repr(text))
json.dump(out, open(os.path.join(root, 'data/desk/extracted.json'), 'w'), ensure_ascii=False, indent=1)
