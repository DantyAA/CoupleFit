import {createClient} from 'npm:@supabase/supabase-js@2.49.4';
import {createBillingHandler} from './handler.mjs';
const client=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
Deno.serve(createBillingHandler({client,env:(name:string)=>Deno.env.get(name)}));
