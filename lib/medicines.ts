// Spots a habit name that looks like medication, so the app can warn that it isn't
// made for that. It only prompts: nothing is blocked, and it never changes a habit.
// It can't catch every wording, and when unsure it stays quiet.

const words = (list: string) => new RegExp(`\\b(?:${list.trim().split(/\s*\n\s*|\s*,\s*/).join('|')})\\b`);

// Named medicines and types of medicine. Always prompt.
const NAMES = words(`
  paracetamol, paracetemol, ibuprofen, ibuprofin, aspirin, codeine, co-?codamol, morphine, tramadol, naproxen, nurofen, calpol, gabapentin, pregabalin
  metformin, insulin, ozempic, wegovy, mounjaro, semaglutide, tirzepatide, levothyroxine, thyroxine, warfarin, apixaban, rivaroxaban, clopidogrel, amlodipine, ramipril, lisinopril, perindopril, furosemide
  sertraline, citalopram, escitalopram, fluoxetine, prozac, mirtazapine, venlafaxine, amitriptyline, lithium, quetiapine, olanzapine, methylphenidate, ritalin, concerta, elvanse, adderall
  prednisolone, methotrexate, salbutamol, ventolin, cetirizine, loratadine, piriton, methadone, tamoxifen, hrt
  [a-z][a-z]+(?:statin|prazole|sartan|cillin|mycin|azepam|triptan|gliptin|gliflozin|olol)
  inhalers?, antibiotics?, pain ?killers?, antidepressants?, anti-?histamines?, blood thinners?, beta[ -]?blockers?, statins?, steroids?, contraceptives?, chemo(?:therapy)?, eye ?drops, ear ?drops
`);
// General words, which can mean something else.
const GENERAL = /\b(?:medications?|medicines?|medecine|meds|pills?|tablets|capsules|injections?|(?:a|one|two|take|my \w+) tablet|(?:my|morning|evening|night|nightly|next|second) dose(?! of))\b/;
// These are fine, unless a medicine is named as well.
const HARMLESS = /\b(?:vitamins?|multi-?vitamins?|supplements?|dishwasher|medicine balls?)\b/;

export function looksLikeMedicine(name: string): boolean {
  const s = name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
  // Learning about medicines isn't taking them.
  if (/^(?:read|study|learn|revise)\b/.test(s)) return false;
  return NAMES.test(s) || (GENERAL.test(s) && !HARMLESS.test(s));
}
