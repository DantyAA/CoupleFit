import {createClient} from 'npm:@supabase/supabase-js@2.49.4';
import {createEnergyHandler} from './handler.mjs';
const client=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
Deno.serve(createEnergyHandler({client,env:(name:string)=>name==='DAILY_REPORT_PROVIDER'?'openai':name==='DAILY_REPORT_MODEL'?'gpt-4.1-mini':Deno.env.get(name)}));
