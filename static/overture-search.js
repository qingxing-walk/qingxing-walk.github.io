/* Overture Places experimental nearby search, Taipei-area extract 2026-11. */
(()=>{
  const root='/qingxing-waterwalk-test/static/overture-places/';
  const rules=[
    [/^(麵包|麵包店|烘焙坊|烘焙店)$/,['bakery']], [/^(早餐|早餐店|早午餐)$/,['breakfast_and_brunch_restaurant']],
    [/^(便利商店|超商)$/,['convenience_store']], [/^(超市|超級市場)$/,['supermarket','grocery_store']],
    [/^(咖啡|咖啡廳|咖啡店|咖啡館)$/,['coffee_shop','cafe']], [/^(飲料|飲料店|手搖飲|手搖飲店)$/,['bubble_tea_shop','tea_room','non_alcoholic_beverage_venue']],
    [/^(火鍋|火鍋店)$/,['hot_pot_restaurant'],/火鍋|鍋物|涮涮鍋|麻辣鍋|臭臭鍋/i,/restaurant|eatery|food_and_drink/], [/^(餐廳|餐館|美食)$/,['restaurant','casual_eatery']],
    [/^(診所)$/,['primary_care_or_general_clinic','medical_clinic','medical_center']], [/^(醫院)$/,['hospital']],
    [/^(牙醫|牙科)$/,['dental_clinic','dentist']], [/^(藥局|藥房)$/,['pharmacy_and_drug_store']],
    [/^(銀行)$/,['bank','bank_or_credit_union']], [/^(提款機|atm)$/i,['atm']], [/^(郵局)$/,['post_office']],
    [/^(公園)$/,['park']], [/^(停車場)$/,['parking']], [/^(捷運站|捷運|地鐵|地鐵站)$/,['subway_station','metro_station'],/捷運.{0,12}站|捷運站/i,/station|public_transit|travel_and_transportation/],
    [/^(學校)$/,['school']], [/^(圖書館)$/,['library']], [/^(飯店|旅館|酒店)$/,['hotel','lodging']],
    [/^(加油站)$/,['gas_station']], [/^(書店)$/,['bookstore']], [/^(理髮|髮廊|美髮)$/,['hair_salon','barber_shop']],
    [/^(寵物店)$/,['pet_store']], [/^(獸醫|動物醫院)$/,['veterinarian']], [/^(水果店)$/,['fruit_and_vegetable_store']],
    [/^(服飾店|服飾|衣服)$/,['fashion_and_apparel_store','clothing_store']], [/^(健身房)$/,['gym','gym_and_fitness_center']],
    [/^(中式|中式餐廳|中餐)$/,['chinese_restaurant','taiwanese_restaurant']], [/^(日式|日本料理|日料)$/,['japanese_restaurant']],
    [/^(韓式|韓式料理|韓國料理)$/,['korean_restaurant']], [/^(義大利麵|義大利料理)$/,['italian_restaurant']],
    [/^(拉麵|拉麵店)$/,['ramen_restaurant']], [/^(素食|素食餐廳)$/,['vegetarian_restaurant']],
    [/^(甜點|甜點店)$/,['dessert_shop']], [/^(冰淇淋|冰店)$/,['ice_cream_shop']], [/^(酒吧)$/,['bar']],
    [/^(速食|速食店)$/,['fast_food_restaurant']], [/^(美甲|美甲店)$/,['nail_salon']], [/^(美容|美容院)$/,['beauty_salon']],
    [/^(眼鏡行|眼鏡店)$/,['eyewear_store']], [/^(花店)$/,['flowers_and_gifts_store','florist']],
    [/^(家具|家具店)$/,['furniture_store']], [/^(手機行|手機店)$/,['mobile_phone_store']], [/^(鞋店)$/,['shoe_store']],
    [/^(機車行|機車維修)$/,['motorcycle_repair']], [/^(汽車維修|修車廠)$/,['automotive_repair']],
    [/^(幼兒園|幼稚園)$/,['preschool']], [/^(大學)$/,['college_university']], [/^(美術館|畫廊)$/,['art_gallery']],
    [/^(中醫|中醫診所)$/,['naturopathic_medicine','traditional_chinese_medicine_clinic']],
  ];
  let manifestPromise;const cache=new Map(),MAX_TILES=12;
  const normal=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s·・'’\-—_]/g,'');
  function meters(lat,lon,p){const r=Math.PI/180,dy=(p[1]-lat)*r,dx=(p[2]-lon)*r,v=Math.sin(dy/2)**2+Math.cos(lat*r)*Math.cos(p[1]*r)*Math.sin(dx/2)**2;return 12742000*Math.asin(Math.sqrt(Math.min(1,v)))}
  async function manifest(){if(!manifestPromise)manifestPromise=fetch(root+'manifest.json').then(r=>{if(!r.ok)throw Error('manifest');return r.json()}).catch(e=>{manifestPromise=null;throw e});return manifestPromise}
  async function tile(id){if(cache.has(id)){const p=cache.get(id);cache.delete(id);cache.set(id,p);return p}const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);const p=fetch(root+id+'.json',{signal:controller.signal}).then(r=>{if(!r.ok)throw Error('tile');return r.json()}).catch(e=>{if(cache.get(id)===p)cache.delete(id);throw e}).finally(()=>clearTimeout(timer));cache.set(id,p);while(cache.size>MAX_TILES)cache.delete(cache.keys().next().value);return p}
  async function search(query,lat,lon){
    const meta=await manifest(),[west,south,east,north]=meta.bounds;
    if(lat<south||lat>north||lon<west||lon>east)return {covered:false,features:[]};
    const term=normal(query),terms=term==='五十嵐'||term==='50嵐'?['五十嵐','50嵐']: [term],rule=rules.find(([re])=>re.test(query.trim())),radius=1800,dy=radius/111320,dx=dy/Math.max(.3,Math.cos(lat*Math.PI/180)),available=new Set(meta.tiles),ids=[];
    for(let y=Math.floor((lat-dy)*50);y<=Math.floor((lat+dy)*50);y++)for(let x=Math.floor((lon-dx)*50);x<=Math.floor((lon+dx)*50);x++){const id=y+'_'+x;if(available.has(id))ids.push(id)}
    const loaded=await Promise.allSettled(ids.map(tile)),chunks=loaded.filter(x=>x.status==='fulfilled').map(x=>x.value),partial=loaded.some(x=>x.status==='rejected');if(!chunks.length&&ids.length)throw Error('tiles unavailable');let matches=[];
    for(const list of chunks)for(const p of list){const d=meters(lat,lon,p);if(d>radius)continue;const names=p[0]||[],categories=p[4]||[];const categoryMatch=rule&&(categories.some(c=>rule[1].includes(c))||(rule[2]&&names.some(n=>rule[2].test(n))&&categories.some(c=>rule[3].test(c))));if(rule?!categoryMatch:!names.some(n=>terms.some(t=>normal(n).includes(normal(t)))))continue;if(query.trim()==='醫院'&&(!names.some(n=>/醫院|醫療中心|hospital/i.test(n))||names.some(n=>/診所|獸醫|動物醫院|牙醫|clinic|veterinary/i.test(n))))continue;matches.push({p,d})}
    matches.sort((a,b)=>a.d-b.d);const seen=new Set(),out=[];
    for(const {p,d} of matches){const name=p[0][0],key=normal(name)+':'+Math.round(p[1]*10000)+':'+Math.round(p[2]*10000);if(seen.has(key))continue;seen.add(key);out.push({type:'Feature',geometry:{type:'Point',coordinates:[p[2],p[1]]},properties:{name,street:p[3]||'',category:(p[4]||[])[0]||'',source:'Overture Maps',distance:d}});if(out.length===30)break}
    return {covered:true,features:out,category:!!rule,partial};
  }
  window.overturePlaces={search};
})();

