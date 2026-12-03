/** ParsedItemData.cs. Lazy rendering metadata, not an inventory instance.
 * Native Texture2D/content are explicit synchronous browser/engine providers. */
export class ParsedItemDataError extends Error{constructor(code){super(code);this.name='ParsedItemDataError';this.code=code;}}
const fail=code=>{throw new ParsedItemDataError(code);};
const privateState=new WeakMap();
const int32=n=>Number.isInteger(n)&&n>=-2147483648&&n<=2147483647;
const blank=value=>value===null||value===undefined||typeof value==='string'&&value.trim()==='';
export function itemDefinitionIdentifier(type){const id=type?.identifier??type?.Identifier;if(typeof id!=='string'||!/^\([^()\s]+\)$/.test(id))fail('PARSED_ITEM_TYPE_IDENTIFIER_REQUIRED');return id;}
export function itemDefinitionMethod(type,name){const source=name[0].toUpperCase()+name.slice(1),fn=type?.[name]??type?.[source];return typeof fn==='function'?fn.bind(type):null;}
function rect(value){if(!value||!['x','y','width','height'].every(key=>Number.isInteger(value[key]))||value.width<0||value.height<0)fail('PARSED_ITEM_SOURCE_RECT_INVALID');return Object.freeze({x:value.x,y:value.y,width:value.width,height:value.height});}
const EMPTY_RECT=Object.freeze({x:0,y:0,width:0,height:0});
function invokeType(type,name,args=[],fallback){const fn=itemDefinitionMethod(type,name);if(fn)return fn(...args);if(arguments.length>=4)return typeof fallback==='function'?fallback():fallback;fail('PARSED_ITEM_TYPE_METHOD_REQUIRED:'+name);}
function sync(value){if(value&&typeof value.then==='function')fail('PARSED_ITEM_ASYNC_TEXTURE_PROVIDER_UNSUPPORTED');return value;}
export class ParsedItemData{
 constructor({itemType,itemId,spriteIndex,textureName=null,internalName=null,displayName=null,description=null,category,objectType=null,rawData=null,isErrorItem=false,excludeFromRandomSale=false}={},providers={}){
  const identifier=itemDefinitionIdentifier(itemType);if(typeof itemId!=='string'||!int32(spriteIndex)||!int32(category)||typeof isErrorItem!=='boolean'||typeof excludeFromRandomSale!=='boolean')fail('PARSED_ITEM_FIELDS_INVALID');const qualifiedItemId=identifier+itemId;
  if(blank(internalName))internalName=qualifiedItemId;if(blank(displayName)){if(typeof providers.getUnnamedItemName!=='function')fail('PARSED_ITEM_UNNAMED_NAME_PROVIDER_REQUIRED');displayName=providers.getUnnamedItemName(qualifiedItemId);}
  if(typeof internalName!=='string'||typeof displayName!=='string'||!(textureName===null||typeof textureName==='string'))fail('PARSED_ITEM_NAMES_INVALID');
  Object.assign(this,{itemType,itemId,qualifiedItemId,spriteIndex,textureName,internalName,displayName,description,category,objectType,rawData,isErrorItem,excludeFromRandomSale});privateState.set(this,{providers,loadedTexture:isErrorItem,texture:null,defaultSourceRect:EMPTY_RECT,lastTextureError:null});Object.freeze(this);
 }
 get typeId(){return this.getItemTypeId();}
 get TypeId(){return this.getItemTypeId();}
 getItemTypeId(){return itemDefinitionIdentifier(this.itemType);}
 getTexture(){if(!this.isErrorItem){this.loadTextureIfNeeded();const texture=privateState.get(this).texture;if(texture!==null)return texture;}return sync(invokeType(this.itemType,'getErrorTexture',[],null))??null;}
 getTextureName(){if(!this.isErrorItem){this.loadTextureIfNeeded();if(privateState.get(this).texture!==null&&this.textureName!==null)return this.textureName;}return invokeType(this.itemType,'getErrorTextureName',[],null);}
 getSourceRect(offsetOrOptions=0,spriteIndex=null){const offset=typeof offsetOrOptions==='object'&&offsetOrOptions!==null?offsetOrOptions.offset??0:offsetOrOptions;if(typeof offsetOrOptions==='object'&&offsetOrOptions!==null)spriteIndex=offsetOrOptions.spriteIndex??null;if(!int32(offset)||spriteIndex!==null&&!int32(spriteIndex)||!int32((spriteIndex??this.spriteIndex)+offset))fail('PARSED_ITEM_SPRITE_OFFSET_INVALID');if(!this.isErrorItem){this.loadTextureIfNeeded();const state=privateState.get(this);if(state.texture!==null){if(offset!==0||spriteIndex!==null&&spriteIndex!==this.spriteIndex)return rect(invokeType(this.itemType,'getSourceRect',[this,state.texture,(spriteIndex??this.spriteIndex)+offset]));return state.defaultSourceRect;}}return rect(invokeType(this.itemType,'getErrorSourceRect',[],EMPTY_RECT));}
 hasCategory(){return this.category< -1;}
 loadTextureIfNeeded(){const state=privateState.get(this);if(!state.loadedTexture){if(this.isErrorItem){state.texture=null;state.defaultSourceRect=EMPTY_RECT;state.loadedTexture=true;}else{state.texture=this.tryLoadTexture();state.defaultSourceRect=state.texture===null?EMPTY_RECT:rect(invokeType(this.itemType,'getSourceRect',[this,state.texture,this.spriteIndex]));state.loadedTexture=true;}}}
 tryLoadTexture(){const state=privateState.get(this),{providers}=state;try{if(typeof providers.assetExists!=='function'||typeof providers.loadTexture!=='function')fail('PARSED_ITEM_TEXTURE_PROVIDER_REQUIRED');if(!sync(providers.assetExists(this.textureName))){state.lastTextureError='ASSET_NOT_FOUND';providers.logError?.({code:'ASSET_NOT_FOUND',textureName:this.textureName,qualifiedItemId:this.qualifiedItemId});return null;}const loaded=sync(providers.loadTexture(this.textureName));if(loaded===null||loaded===undefined){state.lastTextureError='TEXTURE_LOAD_EMPTY';return null;}state.lastTextureError=null;return loaded;}catch(error){state.lastTextureError=error.code??error.message;providers.logError?.({code:'TEXTURE_LOAD_FAILED',textureName:this.textureName,qualifiedItemId:this.qualifiedItemId,error});return null;}}
 /** Honest host projection: error rect coordinates alone never mean an atlas exists. */
 getRenderInfo(options={}){const texture=this.getTexture(),textureName=this.getTextureName(),sourceRect=this.getSourceRect(options);return{texture,textureName,sourceRect,renderable:texture!==null&&sourceRect.width>0&&sourceRect.height>0,isErrorItem:this.isErrorItem,usedErrorTexture:this.isErrorItem||privateState.get(this).texture===null,textureError:privateState.get(this).lastTextureError};}
 GetItemTypeId(){return this.getItemTypeId();}GetTexture(){return this.getTexture();}GetTextureName(){return this.getTextureName();}GetSourceRect(offset=0,spriteIndex=null){return this.getSourceRect(offset,spriteIndex);}HasCategory(){return this.hasCategory();}LoadTextureIfNeeded(){return this.loadTextureIfNeeded();}TryLoadTexture(){return this.tryLoadTexture();}
}
for(const name of ['itemType','itemId','qualifiedItemId','spriteIndex','textureName','internalName','displayName','description','category','objectType','rawData','isErrorItem','excludeFromRandomSale'])Object.defineProperty(ParsedItemData.prototype,name[0].toUpperCase()+name.slice(1),{get(){return this[name];}});
export const createParsedItemData=(fields,providers)=>new ParsedItemData(fields,providers);
export function hasItemTypeId(value){const fn=value?.getItemTypeId??value?.GetItemTypeId;if(typeof fn!=='function')return false;return typeof fn.call(value)==='string';}
