// The ordered list of stages an advocate can pick from when building a case
// plan — from filing the case to ending it. Add, remove or reword entries here
// and both the advocate form and the client's tracking view pick them up
// (the frontend fetches this list from GET /api/case-stage-catalog).
//
// hearing_type must be one of the values allowed by the hearings table's CHECK
// constraint: summons, document_submission, argument, evidence,
// witness_examination, final_argument, order, judgment, other.
const CASE_STAGES = [
  { key: 'filing',              label: 'Case Filing',          bn: 'মামলা দায়ের (আর্জি)',   hearing_type: 'other' },
  { key: 'summons',             label: 'Summons Issued',       bn: 'সমন জারি',               hearing_type: 'summons' },
  { key: 'written_statement',   label: 'Written Statement',    bn: 'লিখিত জবাব',             hearing_type: 'other' },
  { key: 'document_submission', label: 'Document Submission',  bn: 'দলিল দাখিল',             hearing_type: 'document_submission' },
  { key: 'issues_framing',      label: 'Framing of Issues',    bn: 'বিচার্য বিষয় নির্ধারণ',  hearing_type: 'argument' },
  { key: 'evidence',            label: 'Evidence & Witnesses', bn: 'সাক্ষ্য গ্রহণ',          hearing_type: 'evidence' },
  { key: 'final_argument',      label: 'Final Argument',       bn: 'চূড়ান্ত যুক্তিতর্ক',      hearing_type: 'final_argument' },
  { key: 'judgment',            label: 'Judgment',             bn: 'রায়',                   hearing_type: 'judgment' },
  { key: 'case_ending',         label: 'Case Ending',          bn: 'মামলা সমাপ্তি',          hearing_type: 'other' },
];

const STAGE_BY_KEY = Object.fromEntries(CASE_STAGES.map((s) => [s.key, s]));

module.exports = { CASE_STAGES, STAGE_BY_KEY };
