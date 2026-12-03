import {sourceObject,nullableString} from './schema-utils.mjs';
import {seasonName} from '../../farming/season.mjs';
export function normalizeWildTreeTextureData(input={}){const d=sourceObject(input,{Condition:null,Season:null,Texture:null});nullableString(d.Condition,'texture Condition');nullableString(d.Texture,'Texture');if(d.Season!==null)d.Season=seasonName(d.Season);return d;}
