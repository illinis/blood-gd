'use strict';

// Use the same stable troop keys as manual positions. Only the Blood
// preview owns the compact IDs used during a battle.
const Squads=(()=>{
  const board=$('#squad-board'), strip=$('#squad-place');
  const plans=[null,null], files=[[],[]], selected=[0,0];
  const filter=$('#squad-filter'), shape=$('#squad-shape');
  let team=0, placing=false;
  const number=n=>String(n).padStart(2,'0');
  const name=n=>'Squad '+number(n);
  const names=['Assault soldier','Marksman','Mounted scout','Rifleman','AT rifleman','Mounted rifleman',
    'Machine gunner','Motorcycle','Medium tank','Bazooka team','Heavy tank','Light tank','Signalman',
    'Armoured car','Tank destroyer','Assault gun','Half-track','Officer','Mortar','Medic'];
  const label=a=>names[a.kind]+' #'+(Number(a.key.split('-')[1])+1);
  const current=()=>files[team].find(f=>f.id===selected[team]);
  function nextNumber(used) {
    let n=1;
    while(used.has(n)) n++;
    return n;
  }

  function preview() {
    const byKey=[new Map(),new Map()], assigned=new Map();
    state.fill(0,membersAt,squadsAt);
    for(const a of actors) {
      byKey[a.side].set(a.key,a);
      a.file=null;
    }
    let serial=0;
    for(let t=0;t<2;t++) {
      files[t]=[];
      const plan=plans[t];
      if(!plan) continue;
      const present=key=>byKey[t].has(key);
      // A reduced roster drops only the missing people. Newly added troops
      // remain available for automatic grouping.
      for(const key of plan.independent) {
        if(!present(key)) plan.independent.delete(key);
        else state[membersAt+2*byKey[t].get(key).j]=-1;
      }
      for(const file of plan.groups) {
        file.keys=file.keys.filter(present);
        if(!file.keys.length) continue;
        serial++;
        file.keys.forEach((key,rank)=>{
          const a=byKey[t].get(key), p=membersAt+2*a.j;
          state[p]=serial;
          state[p+1]=rank;
          assigned.set(a,file);
        });
      }
      plan.groups=plan.groups.filter(f=>f.keys.length);
    }
    simulate(3);
    const used=plans.map(plan=>new Set(plan?.groups.map(f=>f.id)));
    for(let n=0;n<state[0];n++) {
      const q=squadsAt+n*squadStride, list=[];
      for(let rank=0;rank<5 && state[q+rank];rank++) list.push(actors[state[q+rank]-1]);
      const t=list[0].side, saved=assigned.get(list[0]);
      const id=saved?.id??nextNumber(used[t]);
      used[t].add(id);
      const file={id,list,shape:saved?.shape??'loose'};
      files[t].push(file);
      for(const a of list) a.file=file;
    }
    for(const side of files) side.sort((a,b)=>a.id-b.id);
  }

  // Editing or positioning freezes this army's current groups. The other
  // army remains automatic until the player edits it separately.
  function save() {
    const groups=files[team].filter(f=>f.list.length).map(f=>({
      id:f.id,shape:f.shape,keys:f.list.map(a=>a.key)
    }));
    const independent=new Set(actors.filter(a=>a.side===team).map(a=>a.key));
    for(const f of groups) for(const key of f.keys) independent.delete(key);
    plans[team]={groups,independent};
    preview();
  }

  function portrait(a,size=48) {
    const image=document.createElement('canvas');
    image.width=image.height=size;
    Troops.portrait(image,a.side,a.kind);
    return image;
  }

  function choose(id) {
    selected[team]=id;
    filter.value='all';
    $('#squad-roster').scrollTop=0;
    render(true);
  }

  function change(side) {
    team=side;
    board.classList.toggle('blue',team===0);
    board.classList.toggle('red',team===1);
    for(const button of all('[data-army]')) button.setAttribute('aria-pressed',Number(button.dataset.army)===team);
    filter.replaceChildren(new Option('All troops','all'),new Option('Independent','solo'));
    const kinds=new Set(actors.filter(a=>a.side===team).map(a=>a.kind));
    for(const kind of kinds) filter.add(new Option(types[kind][0],kind));
    choose(current()?.id??files[team][0]?.id??0);
  }

  function open() {
    stopBuilding();
    closeEditor();
    clearSelection();
    board.showModal();
    change(team);
  }

  function render(scroll=false) {
    const active=current(), entries=files[team], list=$('#squad-list'), menu=$('#squad-switch');
    $('#squad-total').textContent=entries.length+(entries.length===1?' squad':' squads');
    $('#squad-auto').disabled=!plans[team];
    $('#squad-new').disabled=!active;
    $('#squad-disband').disabled=!active;
    $('#squad-position').disabled=!active;
    $('#squad-name').textContent=active?name(active.id):'New squad';
    $('#squad-size').textContent=(active?.list.length??0)+' / 5';
    shape.value=active?.shape??'loose';
    shape.disabled=!active;
    const top=list.scrollTop;
    list.replaceChildren();
    menu.replaceChildren();
    if(!active) menu.add(new Option('New squad','0'));
    for(const f of entries) {
      const button=document.createElement('button');
      const title=name(f.id);
      button.className='sq-row';
      button.setAttribute('aria-pressed',f===active);
      button.setAttribute('aria-label',title+', '+f.list.length+' troops');
      button.innerHTML='<span>'+title+'</span><i></i><small>'+f.list.length+'/5</small>';
      for(const a of f.list) button.querySelector('i').append(portrait(a,32));
      button.onclick=()=>choose(f.id);
      list.append(button);
      menu.add(new Option(title+' · '+f.list.length+'/5',f.id));
    }
    if(!entries.length) list.textContent='Choose troops from the roster to form a squad.';
    menu.value=String(active?.id??0);
    const row=list.querySelector('[aria-pressed=true]');
    list.scrollTop=top;
    if(scroll && row) row.scrollIntoView({block:'nearest'});
    const slots=$('#squad-slots');
    slots.replaceChildren();
    for(let rank=0;rank<5;rank++) {
      const a=active?.list[rank];
      const box=document.createElement('div');
      box.className='sq-slot';
      slots.append(box);
      if(!a) {
        box.classList.add('vacant');
        box.textContent='+';
        continue;
      }
      const lead=document.createElement('button');
      const text=label(a);
      lead.title=rank?'Make '+text+' leader':text+' leads this squad';
      lead.setAttribute('aria-pressed',rank===0);
      lead.setAttribute('aria-label',lead.title);
      lead.className='sq-member';
      lead.append(portrait(a,64));
      const caption=document.createElement('span');
      caption.textContent=text;
      lead.append(caption);
      if(!rank) {
        box.classList.add('leader');
        lead.insertAdjacentHTML('beforeend','<b>Leader</b>');
      } else lead.onclick=()=>{
        active.list.splice(rank,1);
        active.list.unshift(a);
        save();
        render();
      };
      const remove=document.createElement('button');
      remove.textContent='×';
      remove.setAttribute('aria-label','Detach '+text);
      remove.title='Detach '+text;
      remove.className='sq-detach';
      remove.onclick=()=>{
        active.list.splice(rank,1);
        if(!active.list.length) selected[team]=0;
        save();
        render();
      };
      box.append(lead,remove);
    }
    rosterList();
  }

  function rosterList() {
    const roster=$('#squad-roster'), active=current(), full=active?.list.length===5;
    const tip=$('#squad-tip');
    tip.textContent=full?'Full squad. Use × to free a slot or tap a portrait to change leader.':
      active?'Tap a portrait to choose the leader. Use + to transfer a troop.':
      'Choose a leader from the roster, then add up to four more troops.';
    const top=roster.scrollTop;
    roster.replaceChildren();
    const available=actors.filter(a=>a.side===team && (!active || a.file!==active) &&
      (filter.value==='all' || (filter.value==='solo'?!a.file:a.kind===Number(filter.value))));
    available.sort((a,b)=>Number(!!a.file)-Number(!!b.file));
    for(const a of available) {
      const button=document.createElement('button');
      button.className='sq-recruit';
      const info=a.file?name(a.file.id):'Independent';
      button.title=(full?'Squad full':'Transfer '+label(a))+' · '+info;
      button.setAttribute('aria-label','Add '+label(a)+' from '+info);
      button.disabled=full;
      button.append(portrait(a));
      button.insertAdjacentHTML('beforeend','<span>'+label(a)+'<small>'+info+'</small></span><b>+</b>');
      button.onclick=()=>{
        let dest=current();
        if(!dest) {
          const id=nextNumber(new Set(files[team].map(f=>f.id)));
          dest={id,shape:'loose',list:[]};
          files[team].push(dest);
          selected[team]=id;
        }
        if(a.file) a.file.list.splice(a.file.list.indexOf(a),1);
        dest.list.push(a);
        save();
        render(true);
      };
      roster.append(button);
    }
    if(!available.length) roster.textContent='No other troops match this filter.';
    roster.scrollTop=top;
  }

  function stop() {
    placing=false;
    ghostSpots=null;
    strip.hidden=true;
    $('.map-tools').hidden=false;
  }

  function position(file) {
    if(!file) return;
    if(board.open) board.close();
    team=file.list[0].side;
    selected[team]=file.id;
    placing=true;
    ghostSpots=null;
    strip.hidden=false;
    $('.map-tools').hidden=true;
    strip.className='steel '+sides[team].toLowerCase();
    $('#placing-name').textContent=sides[team]+' · '+name(file.id);
    $('#squad-prev').disabled=$('#squad-next').disabled=files[team].length<2;
    select(file.list);
    $('#hint span').textContent='Tap ground to deploy';
  }

  function cycle(delta) {
    const list=files[team], index=list.indexOf(current());
    position(list[(index+delta+list.length)%list.length]);
  }

  function plan(x,y) {
    if((x>0)!==!!team) return null;
    return SquadPlacement.plan(selection,x,y,current().shape);
  }

  // Preview the same corrected slots used on release. Use ground points
  // so the preview follows changing slopes and camera orientation.
  let ghostSpots=null;
  function hover(point) {
    ghostSpots=point && Math.abs(point.x)<=fieldX && Math.abs(point.y)<=fieldY
      ? plan(point.x,point.y) : null;
  }

  function drawPlacement() {
    if(!placing || !selection.length) return;
    if(!drag && ghostSpots) {
      ctx.save();
      for(const [n,spot] of ghostSpots.entries()) {
        const [u,v]=screenAt(spot.x,spot.y);
        ctx.beginPath();
        ctx.ellipse(u,v,10,5,0,0,Math.PI*2);
        ctx.fillStyle=team?'#b44436ad':'#366692ad';
        ctx.fill();
        ctx.lineWidth=1.5;
        ctx.strokeStyle=n?'#fff2c6':'#ffc361';
        ctx.stroke();
        ctx.fillStyle=ctx.strokeStyle;
        ctx.fillRect(Math.round(u)-1,Math.round(v)-1,3,3);
      }
      ctx.restore();
    }
    // Visible above the troops even when the file overlaps another
    // formation. Gold marks the leader, white marks the remaining slots.
    selection.forEach((a,n)=>{
      if(a.occluded) return;
      const top=a.sy-(a.muzzle?25:largeUnit(a.kind)?40:33);
      ctx.fillStyle='#24180e';
      for(let r=0;r<5;r++) ctx.fillRect(a.sx-6+r,top+r,13-2*r,3);
      ctx.fillStyle=n?'#fff7dc':'#ffbd42';
      for(let r=0;r<5;r++) ctx.fillRect(a.sx-5+r,top+r+1,11-2*r,1);
      if(!n) {
        ctx.fillStyle='#24180e'; ctx.fillRect(a.sx-6,top-4,13,4);
        ctx.fillStyle='#ffbd42'; ctx.fillRect(a.sx-5,top-3,11,2);
      }
    });
  }

  function place(x,y) {
    const spots=plan(x,y);
    if(!spots) {
      $('#hint span').textContent=(x>0)!==!!team?'Use your own half':'Find open ground';
      previewShelters();
      anchorFlags();
      return;
    }
    // Lock this squad before moving so the proximity pass cannot pick
    // different teammates when the destination is near another squad.
    save();
    selection.forEach((a,i)=>coord(a,spots[i].x,spots[i].y));
    previewShelters();
    anchorFlags();
    for(const a of selection) custom[team].set(a.key,{x:a.x,y:a.y});
    updateHUD();
    position(current());
    $('#hint span').textContent='Placed · Pick next squad';
    tone(365);
  }

  function setup() {
    $('#squads').onclick=open;
    $('#squad-close').onclick=()=>board.close();
    for(const button of all('[data-army]')) button.onclick=()=>change(+button.dataset.army);
    $('#squad-new').onclick=()=>choose(0);
    $('#squad-switch').onchange=e=>choose(+e.target.value);
    $('#squad-disband').onclick=()=>{
      const old=files[team].indexOf(current());
      files[team].splice(old,1);
      save();
      choose((files[team][old]||files[team].at(-1))?.id??0);
    };
    $('#squad-auto').onclick=()=>{
      plans[team]=null;
      preview();
      choose(files[team][0]?.id??0);
    };
    filter.onchange=()=>{
      $('#squad-roster').scrollTop=0;
      rosterList();
    };
    shape.onchange=()=>{
      current().shape=shape.value;
      save();
      $('#squad-auto').disabled=false;
    };
    $('#squad-position').onclick=()=>position(current());
    $('#squad-prev').onclick=()=>cycle(-1);
    $('#squad-next').onclick=()=>cycle(1);
    $('#squad-done').onclick=clearSelection;
    $('#squad-back').onclick=open;
  }

  function reset() {
    plans.fill(null);
    selected.fill(0);
    team=0;
  }

  return {setup,preview,position,place,plan,hover,drawPlacement,stop,reset,get placing(){return placing;}};
})();
