const {test}=require('node:test');
const {readFileSync}=require('node:fs');
test('account-bound pet spends are isolated, idempotent and preserve the legacy RPC',async()=>{
 const {PGlite}=await import('@electric-sql/pglite');const db=new PGlite();
 try{
  for(const file of ['tests/sql/fixture.sql','supabase/migrations/20261202123300_daily_credits.sql','supabase/migrations/20261202130000_pet_economy.sql','supabase/migrations/20261203140000_pet_spend_bound.sql','tests/sql/pet_spend_bound.sql']){
   await db.exec(readFileSync(file,'utf8').replace(/^\\set[^\n]*\n/m,''));
  }
 }finally{await db.close()}
});
