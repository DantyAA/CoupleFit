const test=require('node:test'),assert=require('node:assert/strict');
test('diary handles deficit, surplus and uncertainty',async()=>{
 const {balanceDisplay}=await import('../energy-diary.mjs');
 const e={intake:[1500,1600],total:[1800,1900],balance:[200,400],complete:true};
 assert.equal(balanceDisplay(e).value,300);
 assert.equal(balanceDisplay({...e,intake:[2000,2100],balance:[-300,-100]}).tone,'over');
 assert.equal(balanceDisplay({...e,balance:[-50,100]}).value,'—');
 assert.equal(balanceDisplay({...e,complete:false}).tone,'idle');
});
test('weekly activity respects member, date and duplicate rows',async()=>{
 const {activitySummary,weekDays}=await import('../energy-diary.mjs');
 assert.equal(weekDays('2027-01-01')[0],'2026-12-28');
 const row={member:'A',day:'2027-01-01',activity:'高强度跑步 10 分钟\n力量训练 20 分钟'};
 assert.deepEqual(activitySummary([row,row,{...row,day:'2027-01-02'},{...row,member:'B'}],'A',row.day),{minutes:20,strength:1,suggested:10});
});
