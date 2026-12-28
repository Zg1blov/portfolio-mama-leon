'use strict';
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const icon = (id,cls='') => `<svg aria-hidden="true" class="icon ${cls}"><use href="#${id}"/></svg>`;
const menu = $('#menu');
function toggleMenu(show) {
  $('#nav').classList.toggle('open',show);
  menu.setAttribute('aria-expanded',show);
}
menu.onclick = () => toggleMenu(!$('#nav').classList.contains('open'));
document.addEventListener('click', e => {
  if(!menu.contains(e.target)) toggleMenu(false);
  if(!e.composedPath().includes($('#booking')) && !e.target.closest('[data-book],#edit,.estimate button')) closePicker();
});
function swipe(el,move) {
  let point;
  el.addEventListener('touchstart', e => point=e.touches[0],{passive:true});
  el.addEventListener('touchend', e=>{
    if(!point) return;
    const dx=e.changedTouches[0].clientX-point.clientX, dy=e.changedTouches[0].clientY-point.clientY;
    if(Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)*1.5) move(dx<0?1:-1);
    point=null;
  },{passive:true});
}
const slides=$$('.slides img');
let current=0;
function showSlide(n){
  current=(n+slides.length)%slides.length;
  slides.forEach((s,i)=>{
    s.classList.toggle('active',i===current);
    s.setAttribute('aria-hidden',i!==current);
    $('.dots').children[i].setAttribute('aria-current',i===current);
  });
}
slides.forEach((slide,i)=>{
  const dot=document.createElement('button');
  dot.setAttribute('aria-label',slide.alt);
  dot.onclick=()=>showSlide(i);
  $('.dots').append(dot);
});
showSlide(0);
$('.hero .next').onclick=()=>showSlide(current+1);
$('.hero .prev').onclick=()=>showSlide(current-1);
swipe($('.hero'),d=>showSlide(current+d));

const day = 86400000;
function today(){
  const now=new Date();
  return Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
}
const fullDate = new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const formatDate = time => fullDate.format(time).replace(/\sг\.$/,'');
const plural=new Intl.PluralRules('ru');
const count=(n,one,few,many)=>n+' '+({one,few,many})[plural.select(n)];
const guestsLabel=n=>count(n,'гость','гостя','гостей');
const roomsLabel=n=>count(n,'номер','номера','номеров');
const price=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,' ')+' ₽';
let arrival=today(), departure=arrival+day, guests=2, filtered=false;
const nights=()=>(departure-arrival)/day;
const duration=()=>count(nights(),'ночь','ночи','ночей');
const fields=$$('.field'), picker=$('#picker');
let selected=-1, month;
function sync(){
  if(arrival<today())arrival=today();
  if(departure<=arrival)departure=arrival+day;
  const labels=[formatDate(arrival),formatDate(departure),guestsLabel(guests)];
  fields.forEach((b,i)=>b.querySelector('strong').textContent=labels[i]);
  if(filtered) renderRooms();
}
function closePicker(){
  selected=-1;
  fields.forEach(b=>b.setAttribute('aria-expanded',false));
  picker.hidden=true;
}
function positionPicker(){
  if(selected<0) return;
  picker.style.left=Math.max(0,Math.min(fields[selected].offsetLeft,$('#booking').clientWidth-picker.offsetWidth))+'px';
}
window.addEventListener('resize',positionPicker);
function openPicker(i){
  sync();
  selected=i;
  fields.forEach((b,k)=>b.setAttribute('aria-expanded',i===k));
  picker.hidden=false;
  positionPicker();
  if(i===2) renderGuests();
  else{
    month=new Date(i?departure:arrival);
    month.setUTCDate(1);
    renderCalendar();
  }
}
fields.forEach((b,i)=>b.onclick=()=>{
  if(i===selected){closePicker();return}
  openPicker(i);
  $('#booking').scrollIntoView({block:'start'});
});
function renderCalendar(){
  const year=month.getUTCFullYear(), m=month.getUTCMonth();
  const first=+month, last=Date.UTC(year,m+1,0);
  const min=selected===0?today():arrival+day;
  const name=month.toLocaleDateString('ru-RU',{month:'long',timeZone:'UTC'});
  const title=name[0].toUpperCase()+name.slice(1)+' '+year;
  let html=`<div class="month"><button aria-label="Предыдущий месяц" ${first<=min?'disabled':''}>${icon('chevron','left')}</button>
    <span aria-live="polite">${title}</span><button aria-label="Следующий месяц">${icon('chevron','right')}</button></div>
    <div class="week">${'Пн Вт Ср Чт Пт Сб Вс'.split(' ').map(s=>'<span>'+s+'</span>').join('')}`;
  for(let i=0;i<(month.getUTCDay()+6)%7;i++)html+='<i></i>';
  for(let t=first;t<=last;t+=day){
    const type=t===arrival||t===departure?'mark':t>arrival&&t<departure?'range':'';
    html+=`<button data-date="${t}" class="${type}" aria-label="${selected?'Выезд':'Заезд'}, ${formatDate(t)}" ${t<min?'disabled':''}>${new Date(t).getUTCDate()}</button>`;
  }
  picker.innerHTML=html+'</div>';
  $$('.month button').forEach((btn,i)=>btn.onclick=()=>{
    month.setUTCMonth(m+(i?1:-1));renderCalendar();
    $$('.month button')[i].focus({preventScroll:true});
  });
  $$('.week button').forEach(btn=>btn.onclick=()=>{
    if(selected===0){
      arrival=+btn.dataset.date;
      if(departure<=arrival) departure=arrival+day;
      openPicker(1);
      fields[1].focus({preventScroll:true});
    }else{
      departure=+btn.dataset.date;
      sync();closePicker();fields[2].focus({preventScroll:true});
    }
  });
}
function renderGuests(){
  picker.innerHTML=`<div class="stepper"><b>Гости</b><button aria-label="Уменьшить число гостей">−</button><strong aria-live="polite"></strong><button aria-label="Добавить гостя">+</button></div>
    <p></p><button class="btn">Готово</button>`;
  const [minus,plus]=$$('.stepper button');
  function change(n){
    guests+=n;
    $('.stepper strong').textContent=guests;
    minus.disabled=guests<=1;
    $('#picker p').textContent=guests>2?'Для вашей группы потребуется минимум '+roomsLabel(Math.ceil(guests/2))+'.':'В одном номере могут разместиться до двух гостей.';
    sync();
  }
  change(0);
  minus.onclick=()=>change(-1);plus.onclick=()=>change(1);
  $('#picker .btn').onclick=()=>{closePicker();$('#find').focus({preventScroll:true})};
}
function begin(){
  toggleMenu(false);
  openPicker(0);
  fields[0].focus({preventScroll:true});
  $('#booking').scrollIntoView({block:'start'});
}
$$('[data-book]').forEach(button=>button.onclick=begin);
sync();

const rooms=[
  ['single','Одноместный стандарт',4920,'Односпальная кровать','Для поездки в одиночку. У окна можно поработать за столом, а в прихожей есть шкаф для вещей.'],
  ['standard','Двухместный стандарт',5640,'Одна большая кровать','Комната с большим окном, двуспальной кроватью и рабочим местом. В прихожей есть шкаф для одежды.'],
  ['twin','Стандарт с двумя кроватями',5640,'Две раздельные кровати','Подойдёт для друзей и коллег. В номере две односпальные кровати, письменный стол и шкаф.'],
  ['comfort','Комфорт',5640,'Большая кровать и ванна','Двухместный номер с мягким изголовьем. В собственной ванной комнате можно принять ванну после прогулки.'],
  ['superior','Улучшенный',6480,'Одна большая кровать','Просторная комната для двоих с мягкой мебелью, двуспальной кроватью и рабочим местом.'],
  ['suite','Де Люкс',7800,'Большая кровать · 28,7 м²','Просторный номер с зоной отдыха, двуспальной кроватью и большой ванной. Подходит для отдыха вдвоём.']
].map(([img,name,rate,bed,info],i)=>({img,name,rate,bed,info,capacity:i?2:1}));
function renderRooms(){
  $('#results').innerHTML=filtered?`<span>${formatDate(arrival)} — ${formatDate(departure)} · ${duration()} · ${guestsLabel(guests)} · ${roomsLabel(Math.ceil(guests/2))}</span><button id="edit">Изменить</button><button id="reset">Все номера</button>`:'';
  if(filtered){
    $('#edit').onclick=begin;
    $('#reset').onclick=()=>{filtered=false;renderRooms()};
  }
  $('#cards').replaceChildren();
  rooms.forEach(room=>{
    if(filtered && guests>1 && room.capacity===1) return;
    const btn=document.createElement('button');
    btn.className='card';
    btn.innerHTML=`<span><img loading="lazy" src="assets/${room.img}.webp" alt=""></span><h3>${room.name}</h3>
      <span class="meta">${guestsLabel(room.capacity)} · ${room.bed}</span>
      <span class="cost"><span><b>${price(filtered?room.rate*nights()*Math.ceil(guests/room.capacity):room.rate)}</b> ${filtered?'за '+duration():'/ сутки'}</span><em>Подробнее</em></span>`;
    btn.onclick=()=>showRoom(room);
    $('#cards').append(btn);
  });
}
renderRooms();
$('#find').onclick=()=>{
  closePicker();filtered=true;sync();
  $('#rooms').scrollIntoView({block:'start'});
};
const roomModal=$('#room');
function showRoom(room){
  sync();
  const party=room.capacity===1 && !filtered ? 1:guests;
  const quantity=Math.ceil(party/room.capacity);
  const stay=formatDate(arrival)+' — '+formatDate(departure);
  const message=`Здравствуйте! Подскажите, пожалуйста, есть ли свободные номера категории «${room.name}» на даты ${stay}? Нас интересует размещение на ${duration()} (гостей — ${party}, номеров — ${quantity}). Какая будет стоимость и как подтвердить бронирование?`;
  $('#detail').innerHTML=`<img src="assets/${room.img}.webp" alt="${room.name}">
    <div class="room-info"><h2 id="roomname">${room.name}</h2>
    <p>${room.info}</p><p class="meta">Завтрак, Wi-Fi, телевизор, сейф, фен и халаты.</p>
    <div class="estimate">${stay}<br>${guestsLabel(party)} · ${roomsLabel(quantity)} · ${duration()}
    <b>От ${price(room.rate*quantity*nights())} за весь срок</b>
    <button>Изменить условия</button></div>
    <p class="meta">Письмо откроется в вашей почтовой программе. Отправьте его и дождитесь подтверждения цены и наличия мест от отеля.</p>
    <a class="btn" href="mailto:hotel@mamaleone.ru?subject=${encodeURIComponent('Бронирование — '+room.name)}&body=${encodeURIComponent(message)}">Подготовить письмо</a>
    <a class="textlink" href="tel:+79214700428">Позвонить +7 (921) 470-04-28</a></div>`;
  $('.estimate button').onclick=()=>{roomModal.close();guests=party;begin()};
  roomModal.showModal();
  roomModal.scrollTop=0;
}

const photos=[
 ['green','Спальня с изумрудным изголовьем'],['reception','Стойка регистрации'],['decor','Уголок для отдыха'],
 ['hall','Коридор отеля'],['classic','Одноместный номер'],['lounge','Гостиная'],['hero','Двухместный номер'],
 ['billiards','Бильярдный зал'],['suite','Номер «Де Люкс»']
];
const lightbox=$('#lightbox');
let photo=0;
function showPhoto(n){
  photo=(n+photos.length)%photos.length;
  const [file,name]=photos[photo];
  $('#lightbox img').src='assets/'+file+'.webp';
  $('#lightbox img').alt=name;
  $('figcaption').textContent=name+' · '+(photo+1)+' из '+photos.length;
}
photos.forEach(([file,name],i)=>{
  const b=document.createElement('button');
  b.innerHTML=`<img loading="lazy" src="assets/${file}.webp" alt="${name}">`;
  b.onclick=()=>{showPhoto(i);lightbox.showModal()};
  $('.photos').append(b);
});
$('#lightbox .prev').onclick=()=>showPhoto(photo-1);
$('#lightbox .next').onclick=()=>showPhoto(photo+1);
swipe(lightbox,d=>showPhoto(photo+d));
$$('dialog').forEach(d=>{
  d.querySelector('.close').onclick=()=>d.close();
  d.onclick=e=>{if(e.target===d)d.close()};
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(selected>=0)fields[selected].focus({preventScroll:true});
    closePicker();toggleMenu(false);
  }
  if(lightbox.open && ['ArrowLeft','ArrowRight'].includes(e.key))showPhoto(photo+(e.key==='ArrowRight'?1:-1));
});
