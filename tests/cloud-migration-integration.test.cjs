const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');

test('combined health and account-bound pet migrations pass SQL regression assertions',async t=>{
 const {PGlite}=await import('@electric-sql/pglite');
 const db=new PGlite();
 try{
  // Follow the same isolated fixture/migration order as CI. The SQL files
  // themselves assert permissions, concurrency versions and reward invariants.
  // This embedded run does not replace CI's multi-connection concurrency tests.
  const workflow=readFileSync(resolve(__dirname,'../.github/workflows/sql-ledger.yml'),'utf8');
  const files=[...workflow.matchAll(/^\s+psql -X -v ON_ERROR_STOP=1 -f ([\w/.-]+\.sql)\s*$/gm)].map(m=>m[1]);
  assert.ok(files.includes('supabase/migrations/20261203002000_current_stage_goal.sql'));
  assert.ok(files.includes('supabase/migrations/20261203140000_pet_spend_bound.sql'));
  assert.ok(files.includes('tests/sql/stage_review_confirmation.sql'));
  assert.ok(files.includes('tests/sql/pet_rewards_bound.sql'));
  for(const file of files){
   let sql=readFileSync(resolve(__dirname,'..',file),'utf8');
   sql=sql.replace(/^\\set ON_ERROR_STOP on\r?\n/gm,'');
   assert.ok(!/^\\/m.test(sql),`Unsupported psql directive in ${file}`);
   await t.test(file,async()=>{await db.exec(sql)});
  }
 }finally{await db.close()}
});
