// Standalone integration test: creates and destroys its own isolated PostgreSQL
// cluster. Never point this test at an existing database or user data.
const {spawn,spawnSync}=require('node:child_process');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const assert=require('node:assert/strict');
const bin=process.env.COUPLEFIT_TEST_PG_BINDIR;if(!bin)throw Error('Set COUPLEFIT_TEST_PG_BINDIR to the local PostgreSQL bin directory');
const dir=fs.mkdtempSync(path.join('/tmp','cfpg-'));const data=path.join(dir,'data'),port='55891';
const tool=name=>path.join(bin,name);let started=false;
function run(name,args,options={}){const r=spawnSync(tool(name),args,{encoding:'utf8',...options});if(r.status!==0)throw Error(`${name} failed: ${r.stderr||r.stdout}`);return r.stdout}
const psqlArgs=['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-h',dir,'-p',port,'-d','postgres','-U',os.userInfo().username];
function sql(statement){return run('psql',[...psqlArgs,'-c',statement]).trim()}
function session(name){const p=spawn(tool('psql'),[...psqlArgs],{env:{...process.env,PGAPPNAME:name},stdio:['pipe','pipe','pipe']});let out='',err='';p.stdout.setEncoding('utf8');p.stderr.setEncoding('utf8');p.stdout.on('data',s=>out+=s);p.stderr.on('data',s=>err+=s);const done=new Promise(resolve=>p.on('close',code=>resolve({code,out,err})));return {p,done,get output(){return out}}}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,message){for(let i=0;i<100;i++){if(await fn())return;await delay(50)}throw Error(message)}
const user='00000000-0000-4000-8000-000000000001', item='00000000-0000-4000-8000-000000000011';
function args(request,version,action,x,y,couple){return `'${request}',${version},'${action}','${item}',${x},${y},'${user}','${couple}'`}
const auth=`set role authenticated;select set_config('request.jwt.claim.sub','${user}',false);`;
async function race(couple,firstFunction,secondFunction,request,version,action,x,y){
 const one=session('couplefit_first'),two=session('couplefit_second');
 try{
 one.p.stdin.write(`begin;${auth} reset role;select id from public.cf_couples where id='${couple}' for update;select 'FIRST_LOCKED';\n`);
 await until(()=>one.output.includes('FIRST_LOCKED'),'first session did not acquire lock');
 two.p.stdin.write(`${auth} select public.${secondFunction}(${args(request,version,action,x,y,couple)});\n\\q\n`);
 await until(()=>sql("select count(*) from pg_stat_activity where application_name='couplefit_second' and wait_event_type='Lock'")==='1','second session did not wait for the lock');
 one.p.stdin.write(`set role authenticated;select public.${firstFunction}(${args(request,version,action,x,y,couple)});commit;\n\\q\n`);
 const [a,b]=await Promise.all([one.done,two.done]);return {a,b};
 }finally{one.p.kill();two.p.kill()}
}
(async()=>{try{
 run('initdb',['-D',data,'-A','trust','--no-instructions','--locale=C','-E','UTF8']);run('pg_ctl',['-D',data,'-l',path.join(dir,'server.log'),'-o',`-k ${dir} -p ${port} -h ''`,'-w','start']);started=true;
 sql(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;insert into auth.users values('${user}');`);
 for(const name of ['202612020002_couple_membership.sql','202612020003_shared_home.sql','202612020004_home_grants.sql','202612020005_home_static_terrain.sql','202612020006_home_footprints.sql','202612020007_home_bound_requests.sql','202612020008_home_bound_snapshot.sql','202612020009_home_request_resolution.sql'])run('psql',[...psqlArgs,'-f',path.join(__dirname,'../../supabase/migrations',name)]);
 const couple=sql(`${auth} select public.cf_create_couple();`).split('\n').pop();sql(`insert into public.cf_home_furniture(id,couple_id,kind) values('${item}','${couple}','bench');`);
 let r=await race(couple,'cf_home_resolve_bound','cf_home_apply_bound','00000000-0000-4000-8000-000000000021',0,'place',7,15);
 assert.equal(r.a.code,0,r.a.err);assert.match(r.a.out,/"status": "cancelled"/);assert.notEqual(r.b.code,0);assert.match(r.b.err,/Request cancelled/);
 r=await race(couple,'cf_home_apply_bound','cf_home_resolve_bound','00000000-0000-4000-8000-000000000022',0,'place',7,15);
 assert.equal(r.a.code,0,r.a.err);assert.equal(r.b.code,0,r.b.err);assert.match(r.b.out,/"status": "committed"/);assert.match(r.b.out,/"version": 1/);
 for(const name of ['cf_home_apply_bound','cf_home_resolve_bound'])assert.throws(()=>sql(`begin isolation level repeatable read;${auth} select public.${name}(${args('00000000-0000-4000-8000-000000000023',1,'move',8,15,couple)});commit;`),/Unsupported transaction isolation/);
 assert.equal(sql(`select count(*) from public.cf_home_requests where couple_id='${couple}'`),'1');assert.equal(sql(`select count(*) from public.cf_home_request_cancellations where couple_id='${couple}'`),'1');
 console.log('PostgreSQL concurrency: cancellation-first and commit-first both passed.');
 }finally{if(started)run('pg_ctl',['-D',data,'-m','immediate','-w','stop']);fs.rmSync(dir,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});
