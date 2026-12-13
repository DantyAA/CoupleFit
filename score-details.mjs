import {formatScore} from './daily-score.mjs';
const historical=new Set(['脂肪量变化','去脂体重保持','入睡规律','起床规律']);
const sources={'脂肪量变化':'本人前后两个 7 日窗口的同日体重和体脂率','去脂体重保持':'本人前后两个 7 日窗口的同日体重和体脂率','减脂能量匹配':'本日逐餐热量估算与全天消耗估算','摄入与营养质量':'本日日报保存的餐图识别、备注与 AI 营养判断','主睡时长':'本日保存的入睡、起床及小睡记录','入睡规律':'本日与近期主睡入睡时刻','起床规律':'本日与近期主睡起床时刻','运动与恢复':'本人运动额外消耗、日常消耗及 AI 运动与恢复判断','全天安排':'本日日报保存的饮食、睡眠、活动与体测综合判断'};
const node=(tag,text,className)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(className)n.className=className;return n;};
export function scorePartStatus(part){
 if(part.points!==null)return 'scored';
 if(historical.has(part.label))return 'accumulating';
 if(part.label==='运动与恢复')return 'optional';
 return 'unavailable';
}
export function renderScoreDetails(score){
 const root=node('div',null,'score-detail-list');
 if(score.available)root.append(node('p','百分制折算：'+score.normalization+'。原始得分 '+formatScore(score.points)+' / '+score.available+'，以下保留各项原始权重；暂未评估项不按零分处理。','score-normalization'));
 const history=node('details',null,'score-history-group'),historySummary=node('summary','趋势与作息规律');
 history.append(historySummary,node('p','这些项目使用多日记录。历史尚未积累够不代表漏交，也不会扣分。','score-history-note'));
 for(const part of score.parts){
  const state=scorePartStatus(part),detail=node('details',null,'score-part-detail');detail.dataset.scorePart=part.label;detail.dataset.scoreStatus=state;
  const summary=node('summary'),label=node('span',part.label),value=node('strong',state==='scored'?formatScore(part.points)+' / '+part.available:state==='accumulating'?'历史积累中':state==='optional'?'选填项未评估':'暂无可用分析');
  summary.append(label,value);detail.append(summary);
  const explanation=node('div',null,'score-part-explanation');
  explanation.append(node('h4','依据来源'),node('p',sources[part.label]||'本日已保存记录'),node('h4',state==='scored'?'计算与判断依据':'暂不计算的具体原因'),node('p',part.basis));
  const deduction=part.points===null?null:Math.max(0,Math.round((part.available-part.points)*100)/100);
  explanation.append(node('h4',state==='scored'?'扣分说明':'是否扣分'),node('p',state!=='scored'?'没有扣分。本项暂不计入已得分和可计算满分，也不代表缺交。':deduction===0?'本项达到当前规则满分，没有扣分。':`本项满分 ${formatScore(part.available)}，得到 ${formatScore(part.points)}，扣 ${formatScore(deduction)} 分。扣分对应上方已保存的事实、估算和计算规则，不额外扣一次。`));
  detail.append(explanation);(historical.has(part.label)?history:root).append(detail);
 }
 if(history.querySelector('.score-part-detail'))root.append(history);
 root.prepend(node('p','点开任意项目查看依据、公式和扣分。历史积累项不按零分处理。','score-detail-hint'));
 return root;
}
