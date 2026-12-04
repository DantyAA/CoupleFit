/** IKeyboardSubscriber.cs contract. The two text overloads stay distinct. */
export const KEYBOARD_SUBSCRIBER_CONTRACT=Object.freeze({selected:'boolean',receiveCharacter:'char',receiveString:'string',receiveCommand:'char',receiveSpecial:'Keys'});
export function assertSourceKeyboardSubscriber(subscriber){
 if(!subscriber||typeof subscriber.selected!=='boolean'||!['receiveCharacter','receiveString','receiveCommand','receiveSpecial'].every(key=>typeof subscriber[key]==='function'))throw Error('KEYBOARD_SUBSCRIBER_CONTRACT_REQUIRED');return subscriber;
}
/** TextBoxEvent.cs delegate; real host handler receives the sender snapshot. */
export function bindSourceTextBoxEvent(handler){if(typeof handler!=='function')throw Error('TEXT_BOX_EVENT_HANDLER_REQUIRED');return sender=>handler(sender);}
