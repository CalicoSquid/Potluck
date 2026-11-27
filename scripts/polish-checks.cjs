const fs = require('fs');
const vm = require('vm');
const assert = require('assert/strict');
const root = require('path').resolve(__dirname, '..');
const parser = require(root + '/node_modules/@babel/parser');
function read(file, globals = {}) {
  const source = fs.readFileSync(root + '/src/lib/' + file + '.js', 'utf8').replace(/^import .*;\s*$/gm, '').replace(/export default /g, '').replace(/export /g, '');
  const context = { ...globals }; vm.createContext(context);
  return { context, run: expression => JSON.parse(vm.runInContext(`JSON.stringify(${expression})`, context)), source };
}
const i = read('ingredients');
vm.runInContext(i.source, i.context);
for (const [input, name, qty] of [
 ['6 garlic cloves 4 sliced, 2 crushed', 'garlic cloves', '6'],
 ['50g butter at room temperature', 'butter', '50g'],
 ['400g ground beef', 'ground beef', '400g'],
 ['2 tbsp smoked paprika', 'smoked paprika', '2 tbsp'],
 ['1 can chopped tomatoes', 'tomatoes', '1 can'],
]) assert.deepEqual(i.run(`parseIngredient(${JSON.stringify(input)})`), { name, qty });
assert.deepEqual(i.run('expandIngredient("3 tbsp extra virgin olive oil")'), []);
assert.deepEqual(i.run('expandIngredient("3 tbsp extra virgin olive oil", {includePantry:true})'), [{ name: 'extra virgin olive oil', qty: '3 tbsp' }]);
assert.deepEqual(i.run('expandIngredient("1 tsp salt", {includePantry:true})'), [{name:'salt',qty:'1 tsp'}]);
assert.equal(i.run('expandIngredient("For the sauce:").length'), 0);
assert.equal(i.run('expandIngredient("1 tsp each cumin and garlic").length'), 2);
const t=read('time');vm.runInContext(t.source,t.context);
for(const [input,expected] of [['Serves 6-8','Serves 6-8'],['6-8','Serves 6-8'],['Makes 12 bars','Makes 12 bars'],['4 servings','4 servings'],['',null]]) assert.equal(t.run(`formatYield(${JSON.stringify(input)})`),expected);
// Sides, sauces and drinks never reach a spin since the API's daypart pools
// (2026-11-26), so the 'mischief' verdict lines for them were removed in 1.1.0.
const v=read('spinCopy',{totalMins:()=>0,daypartNow:()=> 'dinner'});vm.runInContext(v.source,v.context);
assert.equal(vm.runInContext('typeof mischiefPoolFor', v.context), 'undefined');
assert.equal(typeof v.run('verdictFor({name:"Chicken stock"})'), 'string');
// Mind the clock off: no brinner ribbing for pancakes at dinner time.
assert.equal(vm.runInContext('Array.from({length:200},()=>verdictFor({name:"Fluffy pancakes"},{clock:false})).some(l=>BRINNER_LINES.includes(l))', v.context), false);
function walk(dir){ for(const f of fs.readdirSync(dir,{withFileTypes:true})){const p=dir+'/'+f.name;if(f.isDirectory())walk(p);else if(/\.js$/.test(p)) parser.parse(fs.readFileSync(p,'utf8'),{sourceType:'module',plugins:['jsx']});}}
walk(root+'/src');parser.parse(fs.readFileSync(root+'/App.js','utf8'),{sourceType:'module',plugins:['jsx']});
console.log('Ingredient, pantry, yield and voice regressions passed; all app JavaScript/JSX parses.');

// ── 1.1.0 terms ───────────────────────────────────────────────────────────────
const tm = read('terms'); vm.runInContext(tm.source, tm.context);
assert.deepEqual(tm.run('termVariables("any", [])'), {});
assert.deepEqual(tm.run('termVariables("20", ["glutenFree","vegetarian","nope"])'), { maxMinutes: 20, rules: ['vegetarian', 'glutenFree'] });
assert.deepEqual(tm.run('normalizeRules(["vegetarian","vegan","vegan"])'), ['vegan']);
assert.equal(tm.run('timeTermFor("garbage").id'), 'any');
assert.equal(tm.run('rulesPillLabel(["glutenFree","vegetarian"])'), '🌱🌾');
assert.equal(tm.run('rulesPillLabel(["vegan"])'), '🌿 Vegan');
assert.equal(tm.run('rulesSpokenLabel(["dairyFree","vegetarian"])'), 'Vegetarian, Dairy-free');
assert.equal(tm.run('rulesPillLabel([])'), null);
assert.equal(tm.run('sameTerms({timeId:"20",rules:["vegan"]},{timeId:"20",rules:["vegan","vegetarian"]})'), true);
assert.equal(tm.run('sameTerms({timeId:"20"},{timeId:"30"})'), false);
// Mind the clock: absent (vc9 store) means on; flipping it is a terms change.
assert.equal(tm.run('mindsClock({})'), true);
assert.equal(tm.run('mindsClock({clock:false})'), false);
assert.equal(tm.run('sameTerms({timeId:"20",rules:[]},{timeId:"20",rules:[],clock:true})'), true);
assert.equal(tm.run('sameTerms({timeId:"20",rules:[]},{timeId:"20",rules:[],clock:false})'), false);
assert.equal(tm.run('recipeFitsTerms({}, {timeId:"any",rules:[],clock:false}, 0)'), true);
assert.equal(tm.run('houseRulesLine([])'), 'No house rules. The universe is delighted. Chaos it is.');
assert.equal(tm.run('houseRulesLine(["glutenFree","vegetarian"])'), 'Vegetarian and gluten-free. The universe rolls up its sleeves.');
assert.equal(tm.run('houseRulesLine(["vegan","vegetarian"])'), "Vegan. The universe has hidden the cheese. You're welcome.");
assert.ok(tm.run('houseRulesLine(["vegetarian","glutenFree","dairyFree"])').startsWith("That's a lot of terms"));
assert.equal(tm.run('recipeFitsTerms({diet:{vegetarian:true}}, {timeId:"30",rules:["vegetarian"]}, 15)'), true);
assert.equal(tm.run('recipeFitsTerms({diet:{vegetarian:true}}, {timeId:"20",rules:[]}, 25)'), false);
assert.equal(tm.run('recipeFitsTerms({diet:{vegetarian:null}}, {timeId:"any",rules:["vegetarian"]}, 25)'), false);
assert.equal(tm.run('recipeFitsTerms({}, {timeId:"20",rules:[]}, 0)'), false);
console.log('terms checks passed');
const tx = read('text'); vm.runInContext(tx.source, tx.context);
for (const [input, expected] of [
  ['1 clove garlic ((minced))', '1 clove garlic (minced)'],
  ['1 1/2 tins (21 oz / 600g)   chickpeas (, drained, but still wet)', '1 1/2 tins (21 oz / 600g) chickpeas (drained, but still wet)'],
  ['salt ()', 'salt'],
  ['2 cups flour', '2 cups flour'],
  ['1 garlic clove (minced (about 1/2 tsp minced garlic))', '1 garlic clove (minced, about 1/2 tsp minced garlic)'],
  ['3 tomatoes (size of a tennis ball)', '3 tomatoes (size of a tennis ball)'],
]) assert.equal(tx.run(`tidyLine(${JSON.stringify(input)})`), expected);
assert.deepEqual(tx.run('dietBadgeIds({vegan:true,vegetarian:true,glutenFree:null,dairyFree:true})'), ['vegan', 'dairyFree']);
assert.deepEqual(tx.run('dietBadgeIds(null)'), []);
console.log('text checks passed');

// ── 1.2.0 Savor Originals ─────────────────────────────────────────────────────
const lk = read('luck', { pick: (a) => a[0] }); vm.runInContext(lk.source, lk.context);
// First 5 lifetime spins: beginner. Then normal. 10 luckless spins after a hit.
assert.equal(lk.run('luckFor({lifetime:0,since:null})'), 'beginner');
assert.equal(lk.run('luckFor({lifetime:4,since:null})'), 'beginner');
assert.equal(lk.run('luckFor({lifetime:5,since:null})'), 'normal');
assert.equal(lk.run('luckFor({lifetime:30,since:0})'), null);
assert.equal(lk.run('luckFor({lifetime:30,since:9})'), null);
assert.equal(lk.run('luckFor({lifetime:30,since:10})'), 'normal');
assert.equal(lk.run('luckFor({lifetime:2,since:10})'), 'beginner');
assert.deepEqual(lk.run('afterSpin({lifetime:3,since:null},false)'), { lifetime: 4, since: null });
assert.deepEqual(lk.run('afterSpin({lifetime:3,since:null},true)'), { lifetime: 4, since: 0 });
assert.deepEqual(lk.run('afterSpin({lifetime:9,since:4},false)'), { lifetime: 10, since: 5 });
// Repeat finds never read as duplicates; off-terms finds own it.
assert.ok(lk.run('["Back again. Good taste.","This one again. The universe has a favourite.","You\'ve met. Now cook it."].includes(jackpotLine({lifetime:50,isNew:false,fitsTerms:true}))'));
assert.equal(lk.run('jackpotLine({lifetime:50,isNew:true,fitsTerms:false})'), lk.run('OFF_TERMS_LINE'));
assert.ok(lk.run('jackpotLine({lifetime:3,isNew:true,fitsTerms:true})').startsWith("Beginner's luck"));
assert.equal(lk.run('foundLine(4,18)'), 'Added to your Originals · 4 / 18');
assert.equal(lk.run('foundLine(19,18)'), 'Added to your Originals · 19 / 19');
assert.equal(lk.run('foundLine(1,0)'), 'Added to your Originals');

const os = read('originalsStore'); vm.runInContext(os.source, os.context);
assert.deepEqual(
  os.run('normalizeFound([{slug:"b",foundAt:2},{slug:"a",foundAt:1},{slug:"b",foundAt:9},null,{foundAt:3},{recipe:{potluckOriginal:{slug:"c"}},foundAt:5}]).map(e=>e.slug)'),
  ['a', 'b', 'c'],
);
assert.equal(os.run('normalizeFound("junk").length'), 0);
assert.equal(os.run('originalsTotal([{},{}], 3)'), 3);
assert.equal(os.run('originalsTotal(null, 0)'), 0);
console.log('originals checks passed');
