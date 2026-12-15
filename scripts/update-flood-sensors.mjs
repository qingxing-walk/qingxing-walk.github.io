import { writeFile, mkdir } from 'node:fs/promises';

const id = process.env.WRA_CLIENT_ID, secret = process.env.WRA_CLIENT_SECRET;
if (!id || !secret) throw new Error('Water agency credentials are not configured');
const tokenResponse = await fetch('https://iot.wra.gov.tw/Oauth2/token', {
  method: 'POST', headers: {'Content-Type':'application/x-www-form-urlencoded'},
  body: new URLSearchParams({grant_type:'client_credentials',client_id:id,client_secret:secret}),
  signal: AbortSignal.timeout(30000)
});
if (!tokenResponse.ok) throw new Error(`Water agency authentication failed (${tokenResponse.status})`);
const {access_token:token} = await tokenResponse.json();
if (!token) throw new Error('Water agency returned no access token');
const response = await fetch('https://iot.wra.gov.tw/uswg/stations', {headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(60000)});
if (!response.ok) throw new Error(`Water agency stations failed (${response.status})`);
const data=await response.json();
if (!Array.isArray(data) || !data.length) throw new Error('Water agency returned an empty or invalid station list');
const stations=data.flatMap(s=>{
  const lat=Number(s.Latitude),lon=Number(s.Longtiude),m=(s.Measurements||[]).find(x=>x.Name==='淹水深度');
  if (!Number.isFinite(lat)||!Number.isFinite(lon)||lat<20||lat>27||lon<118||lon>123) return [];
  return [{id:String(s.IoWStationId||s.StationId||''),name:String(s.Name||'未命名測站'),county:String(s.CountyName||''),lat,lon,depthCm:m&&m.Value!=null&&Number.isFinite(Number(m.Value))?Number(m.Value):null,observedAt:m?.TimeStamp||null}];
});
if (!stations.length) throw new Error('No valid flood sensor coordinates');

try {
  const cityResponse=await fetch('https://heopublic.gov.taipei/taipei-heo-api/flood/latest',{signal:AbortSignal.timeout(30000)});
  if (!cityResponse.ok) throw new Error(`Taipei flood sensors failed (${cityResponse.status})`);
  const city=await cityResponse.json();
  if (!Array.isArray(city) || !city.length) throw new Error('Taipei flood sensor list is empty');
  const cityStations=city.flatMap(s=>{
    const lat=Number(s.lat),lon=Number(s.lon),depth=Number(s._value);
    const time=typeof s.obs_time==='string' && /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(s.obs_time)?s.obs_time.replace(' ','T')+'+08:00':null;
    if(s.obs_type!=='flood'||!s.stn_id||!s.stn_name||!Number.isFinite(lat)||!Number.isFinite(lon)||lat<24.9||lat>25.3||lon<121.3||lon>121.8)return [];
    return [{id:'taipei-'+s.stn_id,name:String(s.stn_name),county:'臺北市',lat,lon,depthCm:s._value!=null&&Number.isFinite(depth)&&depth>=0&&depth<=200?depth:null,observedAt:time,source:'臺北市政府水利工程處'}];
  });
  if(!cityStations.length) throw new Error('No valid Taipei flood stations');
  stations.push(...cityStations);
} catch (error) {
  // Keep the last reading and its observation time; the map marks old readings as stale.
  try {
    const previous=JSON.parse(await (await import('node:fs/promises')).readFile('data/flood-sensors.json','utf8'));
    stations.push(...(previous.stations||[]).filter(s=>s.source==='臺北市政府水利工程處'));
  } catch {}
  console.warn('Taipei flood sensors unavailable:',error.message);
}

await mkdir('data',{recursive:true});
await writeFile('data/flood-sensors.json',JSON.stringify({updatedAt:new Date().toISOString(),source:'水利署水資源物聯網',stations}));
console.log(`Saved ${stations.length} sensor records`);
