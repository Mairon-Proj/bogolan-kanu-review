/* Progressive enhancement only. Catalogue and product pages are useful without JS. */
const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('#navigation');
menu?.addEventListener('click', () => {
  const open = menu.getAttribute('aria-expanded') !== 'true';
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('is-open', open);
});
document.addEventListener('keydown', event => {
  if(event.key==='Escape' && menu?.getAttribute('aria-expanded')==='true') {
    nav.classList.remove('is-open'); menu.setAttribute('aria-expanded','false'); menu.focus();
  }
});

const filterButtons = [...document.querySelectorAll('[data-filter]')];
if (filterButtons.length) {
  const cards = [...document.querySelectorAll('#product-grid .product-card')];
  const availability = document.querySelector('#availability');
  const params = new URLSearchParams(location.search);
  let category = ['wall','cushion'].includes(params.get('kategorie')) ? params.get('kategorie') : 'all';
  if (['available','sold','example'].includes(params.get('status'))) availability.value=params.get('status');
  const update = (writeUrl=true) => {
    let count=0;
    cards.forEach(card => {
      card.hidden = !(category==='all' || card.dataset.category===category) || !(availability.value==='all' || card.dataset.availability===availability.value);
      if(!card.hidden) count++;
    });
    filterButtons.forEach(button => button.setAttribute('aria-pressed',String(button.dataset.filter===category)));
    document.querySelector('.results-count').textContent=`${count} ${count===1?'Stück':'Stücke'}${category!=='all' ? ` · ${category==='wall'?'Wandtextilien':'Kissenhüllen'}` : ''}`;
    document.querySelector('.empty-state').hidden=count!==0;
    if(writeUrl) {
      const url=new URL(location.href);
      category==='all' ? url.searchParams.delete('kategorie') : url.searchParams.set('kategorie',category);
      availability.value==='all' ? url.searchParams.delete('status') : url.searchParams.set('status',availability.value);
      history.replaceState(null,'',url);
    }
  };
  filterButtons.forEach(button=>button.addEventListener('click',()=>{category=button.dataset.filter;update();}));
  availability.addEventListener('change',()=>update());
  document.querySelector('[data-reset-filters]')?.addEventListener('click',()=>{category='all';availability.value='all';update();filterButtons[0].focus();});
  update(false);
}

document.querySelectorAll('.gallery-thumb').forEach(button => button.addEventListener('click',()=>{
  const image=document.querySelector('.gallery-photo');
  image.src=button.dataset.gallerySrc; image.removeAttribute('srcset'); image.removeAttribute('sizes');
  image.alt=button.dataset.galleryAlt;
  document.querySelector('#gallery-caption').textContent=button.dataset.galleryCaption;
  document.querySelectorAll('.gallery-thumb').forEach(other=>other.setAttribute('aria-pressed',String(other===button)));
}));

const form=document.querySelector('#enquiry-form');
if(form) {
  const submit=document.querySelector('#submit-enquiry');
  const feedback=document.querySelector('#form-feedback');
  const service=document.querySelector('#service-status');
  let config=null, configAt=0, pending=false, catalogue=[];
  const params=new URLSearchParams(location.search);
  form.elements.reference.value=(params.get('referenz')||'').slice(0,64);
  if(['product','general','sourcing'].includes(params.get('typ'))) form.elements.type.value=params.get('typ');
  if(params.get('referenz')&&!params.get('typ')) form.elements.type.value='product';
  const refRequired = () => {
    const required=form.elements.type.value==='product';
    form.elements.reference.required=required;
    const label=form.querySelector('label[for="reference"]');
    label.textContent=`Produktreferenz${required?' *':' (optional)'}`;
  };
  const showSelected = () => {
    const product=catalogue.find(p=>p.reference===form.elements.reference.value.trim());
    const selected=document.querySelector('#selected-product');
    selected.hidden=!product;
    if(product) selected.textContent=`${product.reference} · ${product.name}${product.demo?' · Demonstrationsstück':''}${product.availability==='sold'?' · verkauft, nur ähnliche Stücke anfragbar':product.availability==='example'?' · Beschaffungsbeispiel':''}`;
  };
  form.elements.type.addEventListener('change',refRequired);
  form.elements.reference.addEventListener('input',showSelected);
  refRequired();
  function notice(message,{success=false,errors={}}={}) {
    feedback.replaceChildren();
    feedback.hidden=false; feedback.classList.toggle('success',success);
    const paragraph=document.createElement('p'); paragraph.textContent=message; feedback.append(paragraph);
    const list=document.createElement('ul');
    Object.entries(errors).forEach(([name,message])=>{
      const field=form.elements.namedItem(name), error=document.getElementById(`${name}-error`);
      if(field && error){field.setAttribute('aria-invalid','true');error.textContent=message;}
      const li=document.createElement('li');
      if(field){const a=document.createElement('a');a.href=`#${name}`;a.textContent=message;li.append(a);}else li.textContent=message;
      list.append(li);
    });
    if(list.childElementCount) feedback.append(list);
    feedback.focus();
  }
  function clearErrors() {
    form.querySelectorAll('[aria-invalid]').forEach(field=>field.removeAttribute('aria-invalid'));
    form.querySelectorAll('.field-error').forEach(field=>field.textContent='');
  }
  function validate() {
    const errors={};
    if(!form.elements.name.value.trim()) errors.name='Bitte deinen Namen eingeben.';
    if(!form.elements.email.value.trim() || !form.elements.email.validity.valid) errors.email='Bitte eine gültige E-Mail-Adresse eingeben.';
    if(form.elements.type.value==='product' && !form.elements.reference.value.trim()) errors.reference='Bitte eine Produktreferenz angeben.';
    const ref=form.elements.reference.value.trim(), product=catalogue.find(p=>p.reference===ref);
    if(ref && catalogue.length && !product) errors.reference='Diese Referenz ist nicht bekannt. Bitte im Katalog prüfen.';
    if(product && product.availability!=='available' && form.elements.type.value==='product') errors.reference='Für verkaufte Stücke und Beispiele bitte „Beschaffungswunsch“ auswählen.';
    if(form.elements.message.value.trim().length<10) errors.message='Bitte eine Nachricht mit mindestens 10 Zeichen eingeben.';
    if(form.elements.quantity.value && !/^[1-9]\d{0,3}$/.test(form.elements.quantity.value.trim())) errors.quantity='Bitte eine ganze Anzahl zwischen 1 und 9999 eingeben.';
    if(!form.elements.privacy.checked) errors.privacy='Bitte den Datenschutzhinweis bestätigen.';
    for(const field of form.querySelectorAll('[maxlength]')) if(field.value.length>Number(field.maxLength)) errors[field.name]=`Bitte höchstens ${field.maxLength} Zeichen eingeben.`;
    return errors;
  }
  async function loadConfig() {
    try {
      const response=await fetch('/bogolan-kanu-review/review-enquiry-config.json',{cache:'no-store',signal:AbortSignal.timeout(10000)});
      if(!response.ok) throw new Error('config unavailable');
      const next=await response.json();
      if(typeof next.enabled!=='boolean'||typeof next.token!=='string') throw new Error('bad config');
      config=next;configAt=Date.now();
      service.replaceChildren();
      const title=document.createElement('strong');
      title.textContent=config.enabled?'Anfragen können gesendet werden.':'Senden ist noch nicht verfügbar.';
      const copy=document.createElement('p');
      copy.textContent=config.enabled?'Wir nutzen deine Angaben ausschließlich zur Bearbeitung deiner unverbindlichen Anfrage.':'Der Versanddienst ist noch nicht eingerichtet. Das Formular verschickt aktuell keine Nachricht.';
      service.append(title,copy);service.classList.toggle('available',config.enabled);
      submit.disabled=!config.enabled;
      submit.textContent=config.enabled?'Unverbindliche Anfrage senden':'Anfrage senden – noch nicht eingerichtet';
      if(config.contactEmail){
        const target=document.querySelector('#contact-alternative');target.replaceChildren();
        const link=document.createElement('a');link.className='text-link';link.href=`mailto:${config.contactEmail}`;link.textContent=config.contactEmail;target.append(link);
      }
      return true;
    }catch{
      config=null;submit.disabled=true;submit.textContent='Senden aktuell nicht verfügbar';
      service.replaceChildren();const strong=document.createElement('strong');strong.textContent='Senden aktuell nicht verfügbar.';
      const p=document.createElement('p');p.textContent='Die Verbindung zum Server konnte nicht hergestellt werden. Bitte später erneut versuchen oder eine angegebene Kontaktadresse verwenden.';service.append(strong,p);return false;
    }
  }
  loadConfig();
  fetch('/bogolan-kanu-review/catalogue.json',{signal:AbortSignal.timeout(10000)}).then(r=>r.ok?r.json():[]).then(data=>{catalogue=Array.isArray(data)?data:[];showSelected();}).catch(()=>{});
  form.addEventListener('input',event=>{
    if(event.target.id){event.target.removeAttribute('aria-invalid');const error=document.getElementById(`${event.target.id}-error`);if(error) error.textContent='';}
  });
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(pending) return;clearErrors();
    const errors=validate();
    if(Object.keys(errors).length){notice('Bitte prüfe die markierten Angaben.',{errors});return;}
    if(!config?.enabled){notice('Senden ist noch nicht verfügbar. Es wurde keine Nachricht versendet. Nutze bitte eine angegebene Kontaktadresse.');return;}
    pending=true;submit.disabled=true;form.setAttribute('aria-busy','true');submit.textContent='Anfrage wird gesendet …';feedback.hidden=true;
    try {
      if(Date.now()-configAt>100*60*1000){const ready=await loadConfig();if(!ready||!config?.enabled) throw new Error('Der Versand ist derzeit nicht verfügbar. Deine Eingaben bleiben erhalten.');submit.disabled=true;submit.textContent='Anfrage wird gesendet …';}
      // Avoid rejecting an unusually fast keyboard submit while retaining server timing protection.
      const delay=2200-(Date.now()-configAt); if(delay>0) await new Promise(resolve=>setTimeout(resolve,delay));
      const body=Object.fromEntries(new FormData(form));body.privacy=form.elements.privacy.checked;body.token=config.token;
      const response=await fetch('/bogolan-kanu-review/api/enquiries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
      let result;try{result=await response.json();}catch{throw new Error('Die Antwort konnte nicht bestätigt werden. Deine Eingaben bleiben erhalten. Bitte später erneut versuchen.');}
      if(!response.ok||result.ok!==true){notice(result.message || 'Die Anfrage konnte nicht gesendet werden. Deine Eingaben bleiben erhalten.',{errors:result.errors||{}});return;}
      notice('Deine Anfrage wurde vom Versanddienst angenommen. Vielen Dank! Sie ist keine Bestellung und verpflichtet dich zu keinem Kauf.',{success:true});
      // Preserve text even after success for transparency and possible follow-up.
    }catch(error){notice(error.name==='TimeoutError'?'Die Bestätigung dauert zu lange. Eine Zustellung ist nicht bestätigt. Deine Eingaben bleiben erhalten. Bitte prüfe vor einem erneuten Versuch, ob deine Anfrage bereits angekommen ist.':error.message==='Failed to fetch'?'Die Anfrage konnte nicht bestätigt werden. Prüfe deine Verbindung. Deine Eingaben bleiben erhalten.':error.message||'Die Anfrage konnte nicht gesendet werden. Deine Eingaben bleiben erhalten.');}
    finally{pending=false;form.removeAttribute('aria-busy');submit.disabled=!config?.enabled;submit.textContent=config?.enabled?'Unverbindliche Anfrage senden':'Senden aktuell nicht verfügbar';}
  });
}
