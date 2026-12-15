const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const path=require('node:path')
const policyModule=require(process.env.CATEGORY_POLICY_TEST_MODULE)
const {parseCatalog,parsePolicy,example,optionLabel}=policyModule
const catalog=()=>Array.from({length:8},(_,i)=>({id:'level-'+(i+1),code:'C'+(i+1),name:String(i+1),rankOrder:i+1}))
test('catalog preserves canonical IDs and returns an ordered copy',()=>{
 const input=catalog().reverse();const parsed=parseCatalog(input)
 assert.deepEqual(parsed.map(c=>c.id),catalog().map(c=>c.id))
 assert.equal(input[0].rankOrder,8)
})
test('empty, incomplete, duplicate or malformed catalog cannot become fictional categories',()=>{
 for(const value of [[],null,{},catalog().slice(1),[...catalog(),catalog()[0]]])assert.throws(()=>parseCatalog(value))
 const duplicate=catalog();duplicate[1].rankOrder=1;assert.throws(()=>parseCatalog(duplicate))
 const badName=catalog();badName[0].name=null;assert.throws(()=>parseCatalog(badName))
 const duplicateId=catalog();duplicateId[1].id=duplicateId[0].id;assert.throws(()=>parseCatalog(duplicateId))
})
test('a policy response from a different club is not accepted',()=>{
 assert.throws(()=>parsePolicy({clubId:'other',allowedHigherCategoriesCount:2},'current'))
})
test('policy accepts both boundaries and rejects coercion and out of range responses',()=>{
 for(const count of [0,3])assert.equal(parsePolicy({clubId:'club',allowedHigherCategoriesCount:count},'club').allowedHigherCategoriesCount,count)
 for(const count of [-1,4,5,6,7,8,2.5,'2',null,undefined])assert.throws(()=>parsePolicy({clubId:'club',allowedHigherCategoriesCount:count},'club'))
})
test('example uses available catalog values and never crosses its strongest boundary',()=>{
 assert.equal(example(catalog(),0),'Ejemplo en Simple: un jugador de 7ma puede jugar en 7.')
 assert.match(example(catalog(),2),/7, 6 o 5/)
 assert.equal(example(catalog(),3),'Ejemplo en Simple: un jugador de 7ma puede jugar en 7, 6, 5 o 4.')
})

test('the selector offers exactly four options, 0 to 3, with the existing labels',()=>{
 assert.equal(policyModule.MAX_HIGHER_CATEGORIES,3)
 assert.deepEqual(policyModule.HIGHER_CATEGORY_OPTIONS,[0,1,2,3])
 assert.deepEqual(policyModule.HIGHER_CATEGORY_OPTIONS.map(optionLabel),
  ['0 — Solo su categoría','1 categoría superior','2 categorías superiores','3 categorías superiores'])
})
test('the screen no longer shows the global catalog, the type help or the effective-category note',()=>{
 const page=readFileSync(path.join(__dirname,'../src/features/club/category-policy/CategoryPolicyScreen.tsx'),'utf8')
 for(const text of ['Catálogo global','Solo lectura','TYPE_HELP','EFFECTIVE_HELP','length: 8','effective-category'])assert.equal(page.includes(text),false,text)
 for(const text of ['Categorías superiores permitidas','HIGHER_CATEGORY_OPTIONS','example(policy.categories','Guardar cambios','ClubBottomNav'])assert.equal(page.includes(text),true,text)
 const hook=readFileSync(path.join(__dirname,'../src/features/club/category-policy/use-category-policy.ts'),'utf8')
 assert.equal(hook.includes('count > 7'),false)
 assert.equal(hook.includes('MAX_HIGHER_CATEGORIES'),true)
})
