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
const v=read('spinCopy',{totalMins:()=>0,daypartNow:()=> 'dinner'});vm.runInContext(v.source,v.context);
for(const [name,pool] of [['Chicken stock','SAUCE_LINES'],['Beef gravy','SAUCE_LINES'],['Strawberry smoothie','DRINK_LINES']]) assert.equal(vm.runInContext(`mischiefPoolFor({name:${JSON.stringify(name)}}) === ${pool}`,v.context),true);
for(const name of ['Roast lamb with anchovy cream','Pasta in tomato sauce','Chicken in gravy','Hot sauce wings','Prawn cocktail']) assert.equal(v.run(`mischiefPoolFor({name:${JSON.stringify(name)}})`),null);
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
assert.equal(tm.run('houseRulesLine([])'), 'No house rules. The universe is delighted. Chaos it is.');
assert.equal(tm.run('houseRulesLine(["glutenFree","vegetarian"])'), 'Vegetarian and gluten-free. The universe rolls up its sleeves.');
assert.equal(tm.run('houseRulesLine(["vegan","vegetarian"])'), "Vegan. The universe has hidden the cheese. You're welcome.");
assert.ok(tm.run('houseRulesLine(["vegetarian","glutenFree","dairyFree"])').startsWith("That's a lot of terms"));
console.log('terms checks passed');
const tx = read('text'); vm.runInContext(tx.source, tx.context);
for (const [input, expected] of [
  ['1 clove garlic ((minced))', '1 clove garlic (minced)'],
  ['1 1/2 tins (21 oz / 600g)   chickpeas (, drained, but still wet)', '1 1/2 tins (21 oz / 600g) chickpeas (drained, but still wet)'],
  ['salt ()', 'salt'],
  ['2 cups flour', '2 cups flour'],
]) assert.equal(tx.run(`tidyLine(${JSON.stringify(input)})`), expected);
assert.deepEqual(tx.run('dietBadgeIds({vegan:true,vegetarian:true,glutenFree:null,dairyFree:true})'), ['vegan', 'dairyFree']);
assert.deepEqual(tx.run('dietBadgeIds(null)'), []);
console.log('text checks passed');
