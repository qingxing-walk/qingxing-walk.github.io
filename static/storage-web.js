(()=>{
  const original=window.fetch.bind(window),legacyKey='qingxing_study_records_v1',tokenKey='qingxing_report_token_v1';
  const configured=typeof window.QINGXING_SHARED_API==='string'?window.QINGXING_SHARED_API.trim():'';
  const allowedPath='/api/reports';
  const error=(message,status=503)=>Promise.resolve(new Response(JSON.stringify({error:message}),{status,headers:{'Content-Type':'application/json'}}));
  function legacy(){try{const r=JSON.parse(localStorage.getItem(legacyKey)||'[]');return Array.isArray(r)?r.map(x=>({...x,localOnly:true,state:'active'})):[]}catch{return []}}
  function token(){let v=localStorage.getItem(tokenKey);if(!v){v=crypto.randomUUID();localStorage.setItem(tokenKey,v)}return v}
  async function thumbnail(file){const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const factor=Math.min(1,800/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*factor));canvas.height=Math.max(1,Math.round(img.height*factor));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',.7)}finally{URL.revokeObjectURL(url)}}
  window.fetch=async(input,options={})=>{
    if(typeof input!=='string'||!input.startsWith(allowedPath))return original(input,options);
    const method=(options.method||'GET').toUpperCase();
    if(input===allowedPath&&method==='GET'){
      if(!configured)return error('共用回報尚未連線，舊紀錄仍保留在此瀏覽器。');
      try{const res=await original(configured+input,{headers:{'X-Report-Token':token()}});if(!res.ok)return res;const shared=await res.json();return new Response(JSON.stringify([...shared,...legacy()]),{status:200,headers:{'Content-Type':'application/json'}})}catch{return error('共用回報暫時無法連線。')}
    }
    const localId=input.slice(allowedPath.length+1);
    if(method==='DELETE'&&legacy().some(x=>x.id===localId)){const records=legacy().filter(x=>x.id!==localId).map(({localOnly,...x})=>x);localStorage.setItem(legacyKey,JSON.stringify(records));return new Response(null,{status:204})}
    if(!configured)return error('共用回報尚未連線，請稍後再試。');
    try{
      if(input===allowedPath&&method==='POST'){
        const form=options.body,photo=form.get('photo');if(!photo)return error('請加入照片。',400);
        const body={lat:Number(form.get('lat')),lng:Number(form.get('lng')),location:String(form.get('location')||''),condition:String(form.get('condition')||''),prediction:String(form.get('prediction')||''),photo:await thumbnail(photo),token:token()};
        return await original(configured+input,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
      }
      if(method==='DELETE')return await original(configured+input,{method,headers:{'X-Report-Token':token()}});
      return await original(configured+input,options)
    }catch{return error('無法連線共用回報，請稍後再試。')}
  };
})();
