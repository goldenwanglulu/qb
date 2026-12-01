import { originalQuestions } from './questions.js';

export const VERSION = 'QB-56-2026.12-pilot';
export const dimensions = [
  { id: 'P', name: '紫｜歸屬與安全', color: '#7956ac', start: 1, prompt: '哪些支持與共同約定，能讓我更安心地做決定？' },
  { id: 'B', name: '藍｜秩序與原則', color: '#356eaa', start: 9, prompt: '哪些規則提供穩定，哪些規則需要重新討論？' },
  { id: 'R', name: '紅｜行動與自主', color: '#be4e49', start: 17, prompt: '何時適合自己決定，何時值得先徵詢意見？' },
  { id: 'O', name: '橘｜成果與效率', color: '#bf7433', start: 25, prompt: '如何衡量成果，同時兼顧過程中的人與需求？' },
  { id: 'G', name: '綠｜關係與共識', color: '#43856b', start: 33, prompt: '如何同時照顧自己的界線與他人的感受？' },
  { id: 'Y', name: '黃｜整合與彈性', color: '#a18423', start: 41, prompt: '有哪些不同觀點，以及可驗證的小步調整？' }
];
export const scale = ['非常不同意', '不同意', '稍微不同意', '稍微同意', '同意', '非常同意'];
export const familyOptions = {
  54: ['溝通與理解','責任與分工','金錢與資源','照顧與陪伴','情緒與界線','生活安排','其他'],
  55: ['伴侶','父母','子女','手足','其他家庭成員','其他'],
  56: ['更清楚表達需求','改善溝通','建立界線','協調分工','共同做決定','其他']
};
export const optional = ['不適用','不願回答'];
export const questions = originalQuestions.map((title, index) => ({
  id: 'q1_' + (index + 1), number: index + 1,
  text: title.replace(/^Q\d+｜\s*/, '').replace('在這些境中','在這些情境中'),
  type: index < 53 ? 'scale' : index < 55 ? 'multi' : 'choice'
}));
export const cultureQuestions = [
  '成員能獲得信任與支持','組織有一致且公平的規則','成員能自主行動並承擔責任',
  '組織以清楚目標與成果檢視進展','不同意見能被聽見並形成共識','組織能整合不同觀點並調整方法'
];

export function isAnswered(question, value) {
  if (question.type === 'scale') return /^[1-6]$/.test(String(value));
  const choices = [...familyOptions[question.number], ...optional];
  if (question.type === 'multi') return Array.isArray(value) && value.length > 0 &&
    value.every(item => choices.includes(item)) &&
    (!value.some(item => optional.includes(item)) || value.length === 1);
  return choices.includes(value);
}
export function score(answers) {
  return dimensions.map(dim => {
    const vals = Array.from({length: 8}, (_, i) => answers['q1_' + (dim.start + i)])
      .filter(value => /^[1-6]$/.test(String(value))).map(Number);
    return {...dim, count: vals.length, value: vals.length === 8 ? vals.reduce((a,b) => a+b,0)/8 : null};
  });
}
export function reportData(record) {
  return { scores: score(record.answers), relationship: questions.slice(48,53).map(q => ({
    text:q.text, value:record.answers[q.id] ?? '未答'
  })), family: questions.slice(53).map(q => ({text:q.text,value:record.answers[q.id] ?? '未答'})) };
}
export function compareRecords(records) {
  if (!records.length) return [];
  return dimensions.map(dim => {
    const values=records.map(r=>score(r.answers).find(s=>s.id===dim.id).value).filter(n=>n!==null);
    return {...dim,count:values.length,value:values.length?values.reduce((a,b)=>a+b,0)/values.length:null,
      min:values.length?Math.min(...values):null,max:values.length?Math.max(...values):null};
  });
}
export function createId() {
  return crypto.randomUUID();
}
export function validRecord(record) {
  return record && typeof record.id==='string' && record.id.length<=100 &&
    record.answers && typeof record.answers==='object' && typeof record.version==='string' && typeof record.name==='string' && record.name.length<=100 &&
    questions.slice(0,53).every(q=>isAnswered(q,record.answers[q.id]));
}
