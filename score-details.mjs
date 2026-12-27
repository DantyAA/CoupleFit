import {formatScore} from './daily-score.mjs';
const historical=new Set(['脂肪量变化','去脂体重保持','入睡规律','起床规律']);
const sources={'脂肪量变化':'本人同日体重和体脂率，优先比较两个 7 日窗口','去脂体重保持':'本人同日体重和体脂率，优先比较两个 7 日窗口','减脂能量匹配':'本日逐餐热量估算与全天消耗估算','摄入与营养质量':'本日日报保存的餐图识别、备注与 AI 营养判断','主睡时长':'本日保存的入睡、起床及小睡记录','入睡规律':'本日与近期主睡入睡时刻','起床规律':'本日与近期主睡起床时刻','运动与恢复':'本人运动额外消耗、日常消耗及 AI 运动与恢复判断','全天安排':'本日日报保存的饮食、睡眠、活动与体测综合判断'};
const node=(tag,text,className)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(className)n.className=className;return n;};
export function scorePartStatus(part){
 if(part.points!==null)return 'scored';
 if(historical.has(part.label))return 'accumulating';
 if(part.label==='运动与恢复')return 'optional';
 return 'unavailable';
}
export function renderScoreDetails(score){
 const root=node('div',null,'score-detail-list');
 if(score.percent!==null)root.append(node('p','百分制折算：'+score.normalization+'。原始得分 '+formatScore(score.points)+' / '+score.available+'，以下保留各项原始权重；暂未评估项不按零分处理。','score-normalization'));
 const history=node('details',null,'score-history-group'),historySummary=node('summary','趋势与作息规律');
 history.append(historySummary,node('p','这些项目使用多日记录。历史尚未积累够不代表漏交，也不会扣分。','score-history-note'));
 for(const part of score.parts){
  const state=scorePartStatus(part),detail=node('details',null,'score-part-detail');detail.dataset.scorePart=part.label;detail.dataset.scoreStatus=state;
  const summary=node('summary'),label=node('span',part.label),value=node('strong',state==='scored'?formatScore(part.points)+' / '+part.available:state==='accumulating'?'展开看进度':state==='optional'?'选填项未评估':'暂无可用分析');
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

export function renderScoreRules(){
 const rules=node('details',null,'score-rules');
 rules.append(node('summary','评分规则与权重 · 100 分'));
 for(const [label,rule] of [
  ['热量匹配 · 8 分','缺口率 = 1 − 摄入中值 ÷ 全天消耗中值。5%–20% 得 8 分。低于下限每差 1 个百分点扣 8/30 分，高于上限每差 1 个百分点扣 8/40 分，最低 0 分。'],
  ['营养质量 · 12 分','按日报已保存的 AI 饮食判断 × 0.12 计算。展开该项查看食物和搭配依据。'],
  ['运动与恢复 · 15 分','运动量 = 8 × min(运动额外消耗 ÷ 日常消耗 ÷ 20%, 1)。取运动量 + AI 质量分 × 0.07 和 AI 质量分 × 0.15 的较高值。缺少 AI 判断时只计可估算的运动量。'],
  ['睡眠 · 10 分','主睡时长按 7 小时封顶计 6 分。入睡和起床各 2 分，与本人近 7 天中位时刻相差 30 分钟以内不扣，之后每 75 分钟扣 1 分，最低 0 分。'],
  ['身体趋势 · 55 分','脂肪量变化 40 分，去脂体重保持 15 分。比较多日中位数，生理期和读数冲突日不计。初评与双周对比的样本跨度不同。'],
 ]) rules.append(node('h4',label),node('p',rule));
 rules.append(node('p','以上为比赛规则。估算有误差，分数不能说明一天实际减少了多少脂肪。可评项目不同的两人不宜直接比分。'));
 return rules;
}

export function renderScorePanel(score){
 const panel=node('section',null,'daily-score-panel');
 const heading=node('h3','每日减脂评分');
 const summary=node('div',null,'score-overview');
 const tile=(title,value,note)=>{
   const item=node('div');
   item.append(node('span',title),node('strong',value),node('small',note));
   summary.append(item);
 };
 const label=value=>value===null?'暂不折算':formatScore(value)+' / 100';
 tile('当日执行',label(score.dailyPercent),score.dailyMax?formatScore(score.dailyPoints)+' / '+score.dailyMax+' 可评分':'缺少当日依据');
 tile('身体趋势',score.trendPoints===null?'样本不足':formatScore(score.trendPoints)+' / 55',score.trendPoints===null?'展开查看体测进度':score.parts[0].basis.includes('初步趋势')?'初步趋势':'双周对比');
 tile('综合参考',score.trendPoints===null?'仅看当日':label(score.percent),score.available+' / 100 权重可评');
 panel.append(heading,summary,renderScoreRules(),node('p','当日看饮食 20、运动与恢复 15、睡眠 10。综合分再计入脂肪量趋势 40、去脂体重保持 15。均按可评满分折算，缺项不计零。'));
 if(score.percent===null)panel.append(node('p','需有完整摄入与全天消耗估算，且当日可评权重至少 23 / 45，才显示百分制。'));
 else panel.append(node('p','当日执行 = '+formatScore(score.dailyPoints)+' ÷ '+score.dailyMax+' × 100。综合原始分 = '+score.formula+'。'));
 if(score.trendPoints===null)panel.append(node('p',score.parts[0].basis));
 const details=renderScoreDetails(score);
 details.querySelector('.score-history-group').open=true;
 panel.append(details);
 return panel;
}
