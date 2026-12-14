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
await mkdir('data',{recursive:true});
await writeFile('data/flood-sensors.json',JSON.stringify({updatedAt:new Date().toISOString(),source:'水利署水資源物聯網',stations}));
console.log(`Saved ${stations.length} sensor records`);
