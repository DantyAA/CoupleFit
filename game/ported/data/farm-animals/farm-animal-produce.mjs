import {object,string,integer} from './schema-utils.mjs';
export function normalizeFarmAnimalProduce(input={}){const d=object(input,{Id:null,Condition:null,MinimumFriendship:0,ItemId:null});for(const k of ['Id','Condition','ItemId'])string(d[k],k);integer(d.MinimumFriendship,'MinimumFriendship');return d;}
