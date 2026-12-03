/** IItemDataDefinition/BaseItemDataDefinition/IHaveItemTypeId executable bridge.
 * Abstract operations are delegated; base error atlas is a source coordinate,
 * not evidence that the source texture was installed in this web project. */
import {createParsedItemData,itemDefinitionIdentifier,itemDefinitionMethod,ParsedItemDataError} from './parsed-item-data.mjs';
const fail=code=>{throw new ParsedItemDataError(code);};
export const ITEM_DATA_DEFINITION_METHODS=Object.freeze(['getAllIds','exists','getData','getErrorData','createItem','getSourceRect','getErrorTexture','getErrorTextureName','getErrorSourceRect']);
export function assertItemDataDefinition(value){itemDefinitionIdentifier(value);for(const name of ITEM_DATA_DEFINITION_METHODS)if(!itemDefinitionMethod(value,name))fail('ITEM_DATA_DEFINITION_METHOD_REQUIRED:'+name);return value;}
export function createBaseItemDataDefinition(spec={},providers={}){const identifier=itemDefinitionIdentifier(spec),cache=new Map(),definition={identifier,standardDescriptor:spec.standardDescriptor??spec.StandardDescriptor??null,parsedItemCache:cache};
 for(const name of ['getAllIds','exists','getData','createItem','getSourceRect'])definition[name]=(...args)=>{const fn=itemDefinitionMethod(spec,name);if(!fn)fail('ITEM_DATA_DEFINITION_ABSTRACT_METHOD_REQUIRED:'+name);return fn(...args);};
 definition.getErrorTexture=()=>{const fn=itemDefinitionMethod(spec,'getErrorTexture')??providers.getErrorTexture;return typeof fn==='function'?fn():null;};
 definition.getErrorTextureName=()=>{const fn=itemDefinitionMethod(spec,'getErrorTextureName')??providers.getErrorTextureName;return typeof fn==='function'?fn():'LooseSprites\\Cursors';};
 definition.getErrorSourceRect=()=>{const fn=itemDefinitionMethod(spec,'getErrorSourceRect')??providers.getErrorSourceRect;return typeof fn==='function'?fn():{x:320,y:496,width:16,height:16};};
 definition.getErrorData=itemId=>{if(typeof providers.getErrorItemName!=='function')fail('ITEM_ERROR_NAME_PROVIDER_REQUIRED');return createParsedItemData({itemType:definition,itemId,spriteIndex:0,textureName:definition.getErrorTextureName(),internalName:'ErrorItem',displayName:providers.getErrorItemName(itemId),description:'???',category:-1,objectType:null,rawData:null,isErrorItem:true},providers);};
 for(const name of ITEM_DATA_DEFINITION_METHODS)definition[name[0].toUpperCase()+name.slice(1)]=definition[name];definition.Identifier=identifier;definition.StandardDescriptor=definition.standardDescriptor;definition.ParsedItemCache=cache;return Object.freeze(definition);
}
