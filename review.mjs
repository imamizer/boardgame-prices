import {safeUrl,imageSources,LANGUAGE_LABELS,STOCK_LABELS} from './catalogue.mjs';
const $=id=>document.getElementById(id), key='kutu-radari-review-v1';
let data,queue=[],draft={},limit=20;
function el(tag,text){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;}
function field(label,input){const node=el('label',label);node.append(input);return node;}
function select(options){const node=el('select');for(const [value,label] of options){const o=el('option',label);o.value=value;node.append(o);}return node;}
function payload(){return {schema_version:1,decisions:Object.values(draft).sort((a,b)=>a.product_id-b.product_id)};}
function editionLabel(row){return `E${row.edition_id} · ${row.name} [${row.language}]`;}
function persist(){localStorage.setItem(key,JSON.stringify(draft));renderDraft();}
function renderDraft(){
  $('draft-count').textContent=Object.keys(draft).length;$('download').disabled=!Object.keys(draft).length;
  $('review-json').value=JSON.stringify(payload(),null,2);$('draft-list').replaceChildren();
  for(const decision of Object.values(draft)){
    const p=el('p',`P${decision.product_id} → ${decision.edition_id?'E'+decision.edition_id:decision.new_name+' ['+decision.language+']'}`);
    const remove=el('button','Taslak kararı kaldır');remove.type='button';remove.onclick=()=>{delete draft[decision.product_id];persist();render();};p.append(remove);$('draft-list').append(p);
  }
}
function card(product){
  const node=el('article');node.className='review-item';node.dataset.productId=product.product_id;
  const image=el('img');image.src=imageSources(product)[0]||'icon.svg';image.alt=product.name;image.loading='lazy';image.onerror=()=>{image.onerror=null;image.src='icon.svg';};
  const body=el('div');body.append(el('h2',product.name),el('small',`P${product.product_id} · ${product.store} · ${STOCK_LABELS[product.availability]||product.availability} · Kaynak dili: ${product.language||'belirtilmemiş'}`));
  const link=el('a','Mağazadaki ilanı incele');link.href=safeUrl(product.url);link.target='_blank';link.rel='noopener noreferrer';body.append(link);
  const fields=el('div');fields.className='review-fields';
  const target=el('input');target.setAttribute('list','edition-options');target.placeholder='Mevcut oyun adı veya E numarası; yeni oyun için boş bırak';target.setAttribute('aria-label',`P${product.product_id} mevcut oyun`);
  const targetField=field('Mevcut oyun sürümü',target);targetField.className='review-target';
  const name=el('input');name.value=product.name;const language=select([['','Dil seç'],['TR','Türkçe'],['EN','İngilizce']]);
  language.value=/türkçe/i.test(product.language||product.name)?'TR':/ingilizce|İngilizce/i.test(product.language||product.name)?'EN':'';
  const type=select([['unknown','Belirtilmemiş'],['game','Ana oyun'],['expansion','Ek paket'],['bundle','Set'],['accessory','Aksesuar'],['tcg','TCG']]);type.value=product.product_type||'unknown';
  fields.append(targetField,field('Yeni oyun adı',name),field('Yeni oyun dili',language),field('Tür',type));body.append(fields);
  const note=el('small');const save=el('button',draft[product.product_id]?'Taslak seçimini güncelle':'Seçimi taslağa ekle');save.type='button';
  const previous=draft[product.product_id];if(previous){if(previous.edition_id){target.value=editionLabel(data.rows.find(r=>r.edition_id===previous.edition_id));}else{name.value=previous.new_name;language.value=previous.language;type.value=previous.product_type;}}
  target.oninput=()=>{name.disabled=language.disabled=type.disabled=!!target.value.trim();};target.oninput();
  save.onclick=()=>{try{
    let decision={product_id:product.product_id,fingerprint:product.fingerprint};
    if(target.value.trim()){
      const row=data.rows.find(r=>editionLabel(r)===target.value||'E'+r.edition_id===target.value.trim());if(!row)throw Error('Önerilerden geçerli bir mevcut sürüm seç.');decision.edition_id=row.edition_id;
    }else{if(!name.value.trim()||!language.value)throw Error('Yeni oyun için ad ve dil seç.');Object.assign(decision,{new_name:name.value.trim(),language:language.value,product_type:type.value});}
    draft[product.product_id]=decision;persist();save.textContent='Taslak seçimini güncelle';note.textContent='Taslağa eklendi. Veritabanına uygulamak için üstteki GitHub adımını tamamla.';
  }catch(error){note.textContent=error.message;}};
  body.append(save,note);node.append(image,body);return node;
}
function render(){const query=$('queue-search').value.toLocaleLowerCase('tr');const found=queue.filter(p=>(p.name+' '+p.store+' P'+p.product_id).toLocaleLowerCase('tr').includes(query));$('queue-status').textContent=`${queue.length} ilan eşleştirme bekliyor · ${found.length} sonuç`;$('review-list').replaceChildren(...found.slice(0,limit).map(card));$('queue-more').hidden=found.length<=limit;}
$('queue-search').oninput=()=>{limit=20;render();};$('queue-more').onclick=()=>{limit+=20;render();};
$('show-json').onclick=()=>{$('review-json').hidden=!$('review-json').hidden;};
$('download').onclick=()=>{const blob=new Blob([JSON.stringify(payload(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='kutu-radari-onay.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
try{
  const response=await fetch('data/catalog.json',{cache:'no-store'});if(!response.ok)throw Error('Katalog alınamadı.');data=await response.json();
  if(!Array.isArray(data.review_queue))throw Error('Eşleştirme kuyruğu henüz yayınlanmadı; sonraki katalog yayını sonrasında yenile.');
  queue=data.review_queue;try{draft=JSON.parse(localStorage.getItem(key)||'{}');}catch{draft={};}
  const valid=new Map(queue.map(p=>[p.product_id,p.fingerprint]));draft=Object.fromEntries(Object.entries(draft).filter(([id,d])=>valid.get(Number(id))===d.fingerprint&&(!d.edition_id||data.rows.some(r=>r.edition_id===d.edition_id))));
  for(const row of [...data.rows].sort((a,b)=>a.name.localeCompare(b.name,'tr'))){const option=el('option');option.value=editionLabel(row);$('edition-options').append(option);}
  persist();render();
}catch(error){$('queue-status').textContent=error.message;$('download').disabled=true;}
