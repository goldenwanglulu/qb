import {validRecord, VERSION} from './model.js';

const KEY='qb_spectrum_v2';
const EMPTY={draft:null,records:[],culture:[],plans:[],bookings:[],locale:'zh'};

export function loadState() {
  try {
    const raw=localStorage.getItem(KEY);
    if (!raw) return structuredClone(EMPTY);
    const data=JSON.parse(raw);
    return {...structuredClone(EMPTY),...data,records:Array.isArray(data.records)?data.records.filter(validRecord):[]};
  } catch {return structuredClone(EMPTY);}
}
export function saveState(state) {
  localStorage.setItem(KEY,JSON.stringify(state));
}
export function legacyRecord() {
  try {
    const old=JSON.parse(localStorage.getItem('qb_spectrum_surveys') || '{}').survey_1;
    const candidate={id:'legacy-survey-1',name:'舊版個人紀錄',version:'QB-56-legacy',
      answers:old?.answers,createdAt:null,consent:false,share:false,review:'draft'};
    return validRecord(candidate)?candidate:null;
  } catch {return null;}
}
export function complete(state, draft) {
  const record={id:draft.id,name:draft.name || '匿名個人',version:VERSION,
    answers:{...draft.answers},createdAt:draft.createdAt || new Date().toISOString(),
    share:false,review:'draft',consent:true,baselineId:draft.baselineId||null,locale:draft.locale||'zh'};
  const next={...state,records:[record,...state.records.filter(r=>r.id!==record.id)],draft:null};
  saveState(next);
  return {next,record};
}
export function download(name,data,type='application/json') {
  const url=URL.createObjectURL(new Blob([data],{type}));
  const a=document.createElement('a');
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
