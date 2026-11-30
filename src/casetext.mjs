// The text of a sample case: typed text, or the text SIE read from the case's PDF or image (data/desk/extracted.json, made by scripts/desk-extract.py).
import fs from 'node:fs'; import crypto from 'node:crypto';
export function caseText(c) {
  if (!c.file) return { text: c.text, extraction: null };
  const ex = JSON.parse(fs.readFileSync('data/desk/extracted.json', 'utf8'))[c.id];
  if (!ex) throw new Error(`${c.id}: no SIE extraction saved, run scripts/desk-extract.py`);
  const sha = crypto.createHash('sha256').update(fs.readFileSync(c.file)).digest('hex');
  if (sha !== ex.sha256) throw new Error(`${c.id}: the input file changed since it was read by SIE, run scripts/desk-extract.py again`);
  return { text: ex.text, extraction: { file: c.file, model: ex.model, text: ex.text, raw: ex.raw } };
}
