/** InputButton.cs value and localized label; no original translation catalog. */
export function sourceKeyInputButton(key){if(typeof key!=='string'&&!Number.isInteger(key))throw Error('INPUT_BUTTON_KEY_REQUIRED');return{key,mouseLeft:false,mouseRight:false};}
export function sourceMouseInputButton(mouseLeft){if(typeof mouseLeft!=='boolean')throw Error('INPUT_BUTTON_MOUSE_REQUIRED');return{key:'None',mouseLeft,mouseRight:!mouseLeft};}
export function sourceInputButtonToString(button,p={}){
 if(typeof p.loadString!=='function')throw Error('INPUT_BUTTON_LOCALIZATION_REQUIRED');
 const prefix='Strings\\StringsFromCSFiles:';
 if(button.mouseLeft)return p.loadString(prefix+'Left-Click');if(button.mouseRight)return p.loadString(prefix+'Right-Click');
 const key=typeof button.key==='string'?button.key:(typeof p.getKeyName==='function'?p.getKeyName(button.key):null);if(typeof key!=='string')throw Error('INPUT_BUTTON_KEY_NAME_REQUIRED');
 if(/^D[0-9]$/.test(key))return key.slice(1);
 const name=key.replaceAll('Oem',''),label=p.loadString(prefix+name);return label!==prefix+name?label:name;
}
