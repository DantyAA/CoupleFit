/** DescriptionElement.cs and local value wrappers. Providers own localized
 * strings/registry/NPC names. Net-prefixed source names do NOT imply networking. */
const fail=code=>{const e=new Error(code);e.code=code;throw e;};
const blank=value=>value===null||value===undefined||typeof value==='string'&&value.trim()==='';
export function isDescriptionElement(value){return value!==null&&typeof value==='object'&&Object.hasOwn(value,'translationKey')&&Array.isArray(value.substitutions);}
export function createDescriptionElement(key='',...substitutions){if(key!==null&&typeof key!=='string')fail('DESCRIPTION_KEY_REQUIRED');return{translationKey:key,substitutions:[...substitutions]};}
const provider=(c,key)=>{if(typeof c[key]!=='function')fail('DESCRIPTION_PROVIDER_REQUIRED:'+key);return c[key];};
function classify(value,c){if(isDescriptionElement(value))return'description';if(c.classifySubstitution){const kind=c.classifySubstitution(value);if(!['object','monster','npc','value'].includes(kind))fail('DESCRIPTION_SUBSTITUTION_KIND_REQUIRED');return kind;}if(!value||typeof value!=='object')return'value';if(value.runtimeType==='Monster'||value.className==='Monster'||value.descriptionType==='monster')return'monster';if(value.runtimeType==='NPC'||value.className==='NPC'||value.descriptionType==='npc')return'npc';if(value.objectType===true||value.bigCraftable===true||['Object','ColoredObject','Furniture'].includes(value.runtimeType)||value.typeId==='(F)')return'object';return'value';}
/** Source works on a temporary substitution array; the original elements and
 * their values stay untouched. Cycles reject explicitly instead of stack overflow. */
export function loadDescriptionElement(element,c={},ancestors=new Set()){
 if(!isDescriptionElement(element)||element.translationKey!==null&&typeof element.translationKey!=='string')fail('DESCRIPTION_ELEMENT_REQUIRED');if(blank(element.translationKey))return'';if(ancestors.has(element)||ancestors.size>=256)fail('DESCRIPTION_CYCLE');const path=new Set(ancestors);path.add(element);
 const substitutions=element.substitutions.map(value=>{switch(classify(value,c)){
 case'description':return loadDescriptionElement(value,c,path);
 case'object':{const id=value.qualifiedItemId??value.QualifiedItemId??(typeof value.itemId==='string'&&value.itemId.startsWith('(')?value.itemId:provider(c,'qualifyItemId')(value.itemId)),data=provider(c,'getItemData')(id);const name=data?.DisplayName??data?.displayName;if(typeof name!=='string')fail('DESCRIPTION_OBJECT_NAME_REQUIRED');return name;}
 case'npc':{const name=provider(c,'getNpcDisplayName')(value.name);if(typeof name!=='string')fail('DESCRIPTION_NPC_NAME_REQUIRED');return name;}
 case'monster':{if(typeof value.name!=='string')fail('DESCRIPTION_MONSTER_NAME_REQUIRED');const key=value.name==='Frost Jelly'?'Strings\\StringsFromCSFiles:SlayMonsterQuest.cs.13772':'Data\\Monsters:'+value.name;const d=createDescriptionElement(key);loadDescriptionElement(d,c,path); // source preliminary assignment is overwritten below, including English +s.
 return loadDescriptionElement(d,c,path).split('/').at(-1);}
 default:return value;
 }});
 const text=provider(c,'loadString')(element.translationKey,...substitutions);if(typeof text!=='string')fail('DESCRIPTION_TRANSLATION_RESULT_REQUIRED');return substitutions.length===0&&(element.translationKey.includes('Dialogue.cs.7')||element.translationKey.includes('Dialogue.cs.8'))?text.replaceAll('/',' ').replace(/^ +/,''):text;
}
function elementOrNull(value){if(value!==null&&!isDescriptionElement(value))fail('DESCRIPTION_ELEMENT_REQUIRED');return value;}
/** NetExtendableRef local value semantics only. XML Serializer/NetFields are
 * intentionally not supplied by these wrappers. */
export class NetDescriptionElementRef{
 constructor(value=null){this.value=value;}
 get value(){return this._value;}set value(value){this._value=elementOrNull(value);}
 get Value(){return this.value;}set Value(value){this.value=elementOrNull(value);}
 get isNetworked(){return false;}
}
/** Source IEnumerable/capacity constructors retain element references; capacity
 * reserves no slots. Add(string) creates a DescriptionElement, not literal text. */
export class NetDescriptionElementList{
 constructor(valuesOrCapacity=[]){if(Number.isInteger(valuesOrCapacity)){if(valuesOrCapacity<0)fail('DESCRIPTION_CAPACITY_REQUIRED');this.capacity=valuesOrCapacity;this.values=[];}else{if(valuesOrCapacity===null||typeof valuesOrCapacity[Symbol.iterator]!=='function')fail('DESCRIPTION_LIST_REQUIRED');this.values=[...valuesOrCapacity].map(elementOrNull);this.capacity=this.values.length;}}
 get count(){return this.values.length;}get Count(){return this.count;}
 get isNetworked(){return false;}
 get(index){if(!Number.isInteger(index)||index<0||index>=this.count)fail('DESCRIPTION_LIST_INDEX_REQUIRED');return this.values[index];}
 set(index,value){this.get(index);this.values[index]=elementOrNull(value);}
 add(value){this.values.push(typeof value==='string'?createDescriptionElement(value):elementOrNull(value));this.capacity=Math.max(this.capacity,this.count);}
 Add(value){this.add(value);}
 toArray(){return[...this.values];}
 [Symbol.iterator](){return this.values[Symbol.iterator]();}
}
export const createDescriptionElementRef=value=>new NetDescriptionElementRef(value);
export const createDescriptionElementList=valuesOrCapacity=>new NetDescriptionElementList(valuesOrCapacity);
