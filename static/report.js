const photo=document.querySelector('#photo'),preview=document.querySelector('#preview'),analyse=document.querySelector('#analyse'),status=document.querySelector('#status'),result=document.querySelector('#result'),save=document.querySelector('#save'),locationInput=document.querySelector('#location');let selectedPhoto=null,objectUrl,label="尚未辨識",selected=null,processing=false,coordinates=null;
function updateSave(){
 const missing=[];
 if(!selectedPhoto)missing.push('加入照片');
 
 if(!locationInput.value.trim())missing.push('填寫回報地點');
 if(!coordinates)missing.push('在上方地圖點選積水位置，或使用目前位置');
 if(!selected)missing.push('選擇現場狀況');
 save.disabled=missing.length>0||processing;
 document.querySelector('#save-requirements').textContent=processing?'':missing.length?'儲存前還需要：'+missing.join('、')+'。':'資料已填妥，可以儲存回報。';
}
photo.addEventListener('change',()=>{selectedPhoto=photo.files[0]||null;const f=selectedPhoto;label='尚未辨識';result.hidden=true;status.textContent='';preview.hidden=true;updateSave();if(!f){analyse.disabled=true;return}if(f.size>7*1024*1024){photo.value='';selectedPhoto=null;analyse.disabled=true;status.textContent='照片超過 7 MB，請重新選擇。';updateSave();return}if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(f);preview.src=objectUrl;preview.hidden=false;analyse.disabled=false});
document.querySelector('#take-photo')?.addEventListener('click',async()=>{
 if(processing)return;
 if(!navigator.mediaDevices?.getUserMedia){photo.setAttribute('capture','environment');photo.click();return}
 const overlay=document.createElement('div');
 overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','拍攝現場照片');
 Object.assign(overlay.style,{position:'fixed',inset:'0',zIndex:'10000',background:'#101820',display:'flex',flexDirection:'column',justifyContent:'center',gap:'12px',padding:'16px'});
 const video=document.createElement('video');video.autoplay=true;video.playsInline=true;video.muted=true;
 Object.assign(video.style,{width:'100%',maxHeight:'70vh',objectFit:'contain'});
 const controls=document.createElement('div');Object.assign(controls.style,{display:'flex',gap:'12px',justifyContent:'center'});
 const snap=document.createElement('button');snap.type='button';snap.className='secondary';snap.textContent='拍照';snap.disabled=true;
 const close=document.createElement('button');close.type='button';close.className='secondary';close.textContent='取消';
 controls.append(snap,close);overlay.append(video,controls);document.body.append(overlay);
 let stream=null,closed=false;const stop=()=>{closed=true;stream?.getTracks().forEach(t=>t.stop());video.srcObject=null;overlay.remove()};
 close.onclick=stop;
 try{const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});if(closed){acquired.getTracks().forEach(t=>t.stop());return}stream=acquired;video.srcObject=stream;await video.play();snap.disabled=false}
 catch(e){stop();status.textContent=e.name==='NotAllowedError'?'無法使用相機，請在瀏覽器設定允許相機權限，或從相簿選擇。':'相機暫時無法開啟，請改從相簿選擇照片。';return}
 snap.onclick=()=>{if(!video.videoWidth||!video.videoHeight)return;snap.disabled=true;const scale=Math.min(1,1600/Math.max(video.videoWidth,video.videoHeight));const canvas=document.createElement('canvas');canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);canvas.toBlob(blob=>{if(closed)return;if(!blob){snap.disabled=false;status.textContent='照片處理失敗，請再試一次。';return}selectedPhoto=new File([blob],'qingxing-camera.jpg',{type:'image/jpeg'});photo.value='';label='尚未辨識';result.hidden=true;status.textContent='';if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(selectedPhoto);preview.src=objectUrl;preview.hidden=false;analyse.disabled=false;stop();updateSave()},'image/jpeg',0.85)};
});
document.querySelector('#choose-photo')?.addEventListener('click',()=>{photo.removeAttribute('capture');photo.click()});
locationInput.addEventListener('input',updateSave);
document.querySelectorAll('.choices button').forEach(b=>b.onclick=()=>{selected=b.textContent.trim();document.querySelectorAll('.choices button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));updateSave()});
analyse.onclick=async()=>{if(!selectedPhoto)return;processing=true;photo.disabled=true;label=null;updateSave();analyse.disabled=true;result.hidden=true;status.textContent='辨識中，服務啟動可能需要一分鐘，請稍候…';try{const data=new FormData();data.append('photo',selectedPhoto);const res=await fetch('https://qingxing-flood-recognition.onrender.com/predict',{method:'POST',body:data,signal:AbortSignal.timeout(120000)});const out=await res.json();if(!res.ok)throw Error(out.error||'辨識失敗');label=out.label;document.querySelector('#prediction').textContent='模型判斷：'+label;result.hidden=false;status.textContent='辨識完成。請確認地點和現場狀況，再儲存測試回報。';}catch(e){status.textContent=e.name==='TimeoutError'?'辨識服務啟動較慢，請再試一次。':(e instanceof TypeError?'無法連線辨識服務，請稍後再試。':e.message||'辨識暫時無法使用，請稍後再試。')}finally{processing=false;photo.disabled=false;analyse.disabled=false;updateSave()}};
let reportMap,marker;
function setPosition(lng,lat){coordinates=[lng,lat];if(marker)marker.remove();marker=new maplibregl.Marker({color:'#c47023'}).setLngLat(coordinates).addTo(reportMap);document.querySelector('#coordinate').textContent=`已選擇位置：${lat.toFixed(5)}, ${lng.toFixed(5)}`;updateSave()}
if(typeof maplibregl!=='undefined'){
 reportMap=new maplibregl.Map({container:'report-map',style:'https://tiles.openfreemap.org/styles/positron',center:[121.5329,25.0421],zoom:16,attributionControl:false});
 reportMap.addControl({onAdd(){const el=document.createElement('div');el.className='maplibregl-ctrl qingxing-map-credits';el.innerHTML='<a href="https://openfreemap.org/" target="_blank" rel="noopener noreferrer">OpenFreeMap</a> · © <a href="https://openmaptiles.org/" target="_blank" rel="noopener noreferrer">OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap 貢獻者</a>';return el},onRemove(){}},'bottom-right');
 reportMap.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-left');
 document.querySelector('#expand-report-map').onclick=()=>{const wrap=document.querySelector('#report-map-wrap');wrap.classList.toggle('expanded');document.querySelector('#expand-report-map').textContent=wrap.classList.contains('expanded')?'完成選點，收合地圖':'⛶ 放大地圖選位置';reportMap.resize()};
 reportMap.on('load',()=>{const style=reportMap.getStyle();for(const layer of style.layers){if(layer.type==='symbol'&&layer['source-layer']==='place'&&/neighbou?r|suburb|quarter|hamlet|place[_-]?other/i.test(layer.id))reportMap.setLayoutProperty(layer.id,'visibility','none')}const source=style.layers.find(l=>l['source-layer']==='place'&&l.source)?.source||style.layers.find(l=>l['source-layer']==='transportation'&&l.source)?.source;if(source){const font=style.layers.find(l=>l.type==='symbol'&&l.layout&&l.layout['text-font'])?.layout['text-font'];const layout={'text-field':['coalesce',['get','name:zh-Hant'],['get','name:zh'],['get','name']],'text-size':12,'text-padding':8,'text-max-width':10};if(font)layout['text-font']=font;reportMap.addLayer({id:'report-landmarks',type:'symbol',source,'source-layer':'poi',minzoom:14,filter:['all',['has','name'],['in',['get','class'],['literal',['railway','station','school','college','university','museum','attraction','park','library','hospital','shop']]]],layout,paint:{'text-color':'#315d49','text-halo-color':'#fff','text-halo-width':1.5}})}});
 reportMap.on('click',e=>setPosition(e.lngLat.lng,e.lngLat.lat));
 reportMap.on('error',()=>{if(!reportMap.isStyleLoaded())document.querySelector('#coordinate').textContent='地圖載入失敗，請確認網路連線。'});
 document.querySelector('#report-locate').onclick=()=>{if(!navigator.geolocation){status.textContent='瀏覽器不支援定位。';return}navigator.geolocation.getCurrentPosition(p=>{setPosition(p.coords.longitude,p.coords.latitude);reportMap.flyTo({center:coordinates,zoom:16})},err=>status.textContent=err.code===1?'定位被拒絕，請確認瀏覽器與系統定位權限；也可直接點選地圖。':err.code===3?'定位逾時，請稍後再試或直接點選地圖。':'裝置無法取得位置，請確認系統定位或直接點選地圖。',{enableHighAccuracy:false,timeout:20000,maximumAge:60000})};
}else {document.querySelector('#coordinate').textContent='地圖無法載入，仍可使用目前位置。';document.querySelector('#report-locate').onclick=()=>{if(!navigator.geolocation){status.textContent='瀏覽器不支援定位。';return}status.textContent='正在取得位置，請允許定位。';navigator.geolocation.getCurrentPosition(p=>{coordinates=[p.coords.longitude,p.coords.latitude];document.querySelector('#coordinate').textContent=`已取得位置：${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)}（地圖暫時無法顯示）`;status.textContent='已取得目前位置。';updateSave()},e=>{status.textContent=e.code===1?'定位權限被拒絕，請確認瀏覽器與系統定位權限。':e.code===3?'定位逾時，請確認裝置定位已開啟。':'無法取得位置，請檢查裝置定位服務。'},{timeout:20000,maximumAge:60000})}}
updateSave();
save.onclick=async()=>{if(save.disabled)return;processing=true;updateSave();status.textContent='正在儲存回報…';try{const data=new FormData();data.append('photo',selectedPhoto);data.append('location',locationInput.value.trim());data.append('condition',selected);data.append('prediction',label);data.append('lng',coordinates[0]);data.append('lat',coordinates[1]);const response=await fetch('/api/reports',{method:'POST',body:data});const out=await response.json();if(!response.ok)throw Error(out.error||'無法儲存');location.href='/my/'}catch(e){status.textContent=e.message||'無法儲存回報。';processing=false;updateSave()}};

