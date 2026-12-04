import {createWorkbenchKitIcon} from './workbench-kit-art.mjs';
import './workbench-view.css';
import {recipeDescriptionPlan} from './ported/crafting/crafting-recipe.mjs';
import {createCraftingPage,craftingPageView} from './ported/crafting/crafting-page.mjs';
/** Read-only recipe view. The caller owns revisions, lock and one farm write. */
export function createWorkbenchView({materialView,ledger,bank,recipeCatalog,registry,message='',onCraft}){
 const root=document.createElement('div');root.className='workbench-view';
 const intro=document.createElement('p');intro.className='workbench-intro';intro.textContent=`可使用随身物品与周围8格的储物箱。已连接 ${materialView.nearbyChestIds.length} 个箱子。`;root.append(intro);
 const status=document.createElement('p');status.className='workbench-status';status.setAttribute('role','status');status.textContent=message;root.append(status);
 const containers=ledger.chests.filter(c=>materialView.nearbyChestIds.includes(c.id)).map(c=>c.items),extra=containers.flat(),providers={getItemData:registry.getData};
 const sourcePage=createCraftingPage({x:0,y:0,width:880,height:680,playerItems:bank.slots,maxItems:bank.capacity,capacity:bank.capacity,rows:bank.capacity%3===0?3:1,recipeDefinitions:recipeCatalog.map(e=>e.recipe),materialContainers:containers,standaloneMenu:true}).state;
 const sourceRecipes=craftingPageView(sourcePage,{recipeContext:providers}).view.recipes;
 for(const entry of recipeCatalog){
  const card=document.createElement('article');card.className='workbench-recipe';
  const icon=createWorkbenchKitIcon(entry.id,64);if(icon)card.append(icon);
  const info=document.createElement('div');info.className='workbench-recipe-info';card.append(info);
  const title=document.createElement('h3');title.textContent=entry.recipe.DisplayName;
  const description=document.createElement('p');description.textContent=entry.recipe.description;
  info.append(title,description);
  const plan=recipeDescriptionPlan(entry.recipe,bank.slots,extra,{...providers,errorItemName:()=> '未登记物品',translate:key=>key});
  for(const need of plan.ingredients){const line=document.createElement('p');line.className='workbench-ingredient';line.textContent=`${need.name}：随身 ${need.bagCount} + 邻箱 ${need.containerCount} / 需要 ${need.required}`;info.append(line);}
  const button=document.createElement('button');button.type='button';button.textContent='制作 '+entry.recipe.DisplayName;button.disabled=sourceRecipes.find(r=>r.recipeId===entry.recipe.name)?.craftable!==true;button.onclick=async()=>{button.disabled=true;try{await onCraft(entry.id);}catch(error){status.textContent=error.message;button.disabled=false;}};info.append(button);root.append(card);
 }
 const note=document.createElement('p');note.className='workbench-note';note.textContent='制作成功后套件进入物品背包；摆放储物箱、庭院标牌或池塘鱼笼时会优先使用对应套件，不重复扣材料。原有腌制、磨粉和手作工坊仍按原工序与天数加工。';root.append(note);return root;
}
