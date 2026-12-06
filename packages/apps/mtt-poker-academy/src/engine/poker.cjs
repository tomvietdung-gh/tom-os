(function (root) {
  'use strict';
  const ranks = '23456789TJQKA', suits = 'cdhs';
  const categories = ['Bài cao','Một đôi','Hai đôi','Bộ ba','Sảnh','Thùng','Cù lũ','Tứ quý','Thùng phá sảnh'];
  const streets = ['Preflop','Flop','Turn','River'];
  const actions = {fold:'Fold',check:'Check',call:'Call',bet:'Bet',raise:'Raise',shove:'All-in'};
  const profiles = {
    Nit:{loose:.24,aggression:.58,bluff:.02},
    TAG:{loose:.40,aggression:.74,bluff:.11},
    LAG:{loose:.56,aggression:.85,bluff:.23},
    'Calling Station':{loose:.72,aggression:.26,bluff:.025},
    Maniac:{loose:.75,aggression:.97,bluff:.42}
  };
  function deck(random = Math.random) {
    const cards = [...suits].flatMap(s => [...ranks].map(r => r+s));
    for (let i=cards.length-1;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      [cards[i],cards[j]]=[cards[j],cards[i]];
    }
    return cards;
  }
  function compare(a,b) {
    for(let i=0;i<Math.max(a.length,b.length);i++) {
      const diff=(a[i]??0)-(b[i]??0);
      if(diff) return diff;
    }
    return 0;
  }
  function evaluate(cards) {
    if(cards.length<5 || cards.length>7 || new Set(cards).size!==cards.length || cards.some(c=>!(/^[2-9TJQKA][cdhs]$/).test(c))) throw Error('Cần 5–7 lá bài hợp lệ, khác nhau.');
    const bySuit = Object.fromEntries([...suits].map(s=>[s,[]]));
    const counts = Array(15).fill(0);
    for(const [r,s] of cards) { const n=ranks.indexOf(r)+2; counts[n]++; bySuit[s].push(n); }
    const values=Array.from({length:13},(_,i)=>14-i).filter(n=>counts[n]);
    const groups=n=>values.filter(v=>counts[v]===n);
    function straight(ns) {
      const set=new Set(ns);
      if(set.has(14)) set.add(1);
      for(let high=14;high>=5;high--) if([0,1,2,3,4].every(i=>set.has(high-i))) return high;
      return 0;
    }
    const flush=Object.values(bySuit).find(ns=>ns.length>=5);
    const sf=flush && straight(flush);
    if(sf) return [8,sf];
    const [quad]=groups(4), trips=groups(3), pairs=groups(2), topTrip=trips[0];
    if(quad) return [7,quad,values.find(v=>v!==quad)];
    if(topTrip && (trips[1] || pairs[0])) return [6,topTrip,Math.max(trips[1]||0,pairs[0]||0)];
    if(flush) return [5,...flush.sort((a,b)=>b-a).slice(0,5)];
    const st=straight(values); if(st) return [4,st];
    if(topTrip) return [3,topTrip,...values.filter(v=>v!==topTrip).slice(0,2)];
    if(pairs.length>=2) return [2,...pairs.slice(0,2),values.find(v=>!pairs.slice(0,2).includes(v))];
    if(pairs.length) return [1,pairs[0],...values.filter(v=>v!==pairs[0]).slice(0,3)];
    return [0,...values.slice(0,5)];
  }
  function potLayers(seats) {
    let lower=0;
    return [...new Set(seats.map(p=>p.total).filter(Boolean))].sort((a,b)=>a-b).map(level=>{
      const contributors=seats.filter(p=>p.total>=level);
      const amount=(level-lower)*contributors.length;
      lower=level;
      return {amount,contributors:contributors.map(p=>p.id),eligible:contributors.filter(p=>!p.folded).map(p=>p.id)};
    });
  }
  class Game {
    constructor({stacks=[3000,3000,2000,1200],sb=50,bb=100,ante=10,button=-1,previousBig=-1,random=Math.random,pack,styles=['TAG','LAG','Nit']}={}) {
      if(stacks.length<2 || stacks.filter(n=>n>0).length<2 || !stacks.every(n=>Number.isSafeInteger(n)&&n>=0) || !Number.isSafeInteger(stacks.reduce((a,b)=>a+b,0)) || ![sb,bb,ante].every(Number.isSafeInteger) || sb<1 || bb<sb || ante<0) throw Error('Stack hoặc blinds/ante không hợp lệ.');
      this.sb=sb; this.bb=bb; this.ante=ante; this.styles=styles;
      this.seats=stacks.map((stack,id)=>({id,stack,startingStack:stack,style:styles[(id-1+styles.length)%styles.length],hole:[],folded:stack===0,street:0,total:0,acted:null}));
      this.deck=pack?[...pack]:deck(random);
      this.board=[]; this.street=0; this.done=false; this.log=[]; this.payouts=[]; this.high=bb; this.increment=bb;
      this.button=this.next(button,p=>!p.folded);
      const headsUp=this.live().length===2;
      if(headsUp && this.next(this.button,p=>!p.folded)===previousBig) this.button=previousBig;
      this.small=headsUp?this.button:this.next(this.button,p=>!p.folded);
      this.big=this.next(this.small,p=>!p.folded);
      for(let round=0;round<2;round++) {
        for(let offset=1;offset<=this.seats.length;offset++) {
          const p=this.seats[(this.button+offset)%this.seats.length];
          if(!p.folded) p.hole.push(this.deck.pop());
        }
      }
      for(const p of this.live()) this.pay(p,ante,false);
      this.pay(this.seats[this.small],sb);
      this.pay(this.seats[this.big],bb);
      this.advance(this.big);
    }
    get pot() { return this.seats.reduce((sum,p)=>sum+p.total,0); }
    live() { return this.seats.filter(p=>!p.folded); }
    next(start,predicate) {
      for(let step=1;step<=this.seats.length;step++) {
        const i=(start+step)%this.seats.length;
        if(predicate(this.seats[i])) return i;
      }
      return -1;
    }
    pay(p,n,intoStreet=true) {
      const paid=Math.min(n,p.stack);
      p.stack-=paid; p.total+=paid;
      if(intoStreet) p.street+=paid;
      return paid;
    }
    price(p) {
      return this.live().some(q=>q.id!==p.id&&q.stack>0)?this.high:Math.max(0,...this.live().filter(q=>q.id!==p.id).map(q=>q.street));
    }
    pending(p) { return !p.folded && p.stack>0 && (p.street<this.price(p) || (p.acted===null && this.live().some(q=>q.id!==p.id&&q.stack>0))); }
    legal() {
      if(this.done || this.turn<0) return null;
      const p=this.seats[this.turn];
      const due=Math.max(0,this.price(p)-p.street);
      const max=p.street+p.stack, min=this.high+this.increment;
      const raiseRights=p.acted===null || this.high-p.acted>=this.increment;
      const canRaise=raiseRights && max>this.high && this.live().some(q=>q.id!==p.id && q.stack>Math.max(0,this.high-q.street));
      return {fold:due>0,check:!due,call:due?Math.min(due,p.stack):0,kind:this.high?'raise':'bet',min,max,raise:canRaise&&max>=min,shove:canRaise||(due>=p.stack&&due>0)};
    }
    act(type,target) {
      const l=this.legal();
      if(!l) throw Error('Ván đã kết thúc.');
      const p=this.seats[this.turn], oldHigh=this.high;
      let paid=0;
      if(type==='fold' && l.fold) p.folded=true;
      else if(type==='check' && l.check) { /* no chips move */ }
      else if(type==='call' && l.call) paid=this.pay(p,l.call);
      else if((type===l.kind && l.raise && Number.isSafeInteger(target) && target>=l.min && target<=l.max) || (type==='shove' && l.shove)) {
        paid=this.pay(p,type==='shove'?p.stack:target-p.street);
        if(p.street>oldHigh) {
          const increase=p.street-oldHigh;
          if(increase>=this.increment) this.increment=increase;
          this.high=p.street;
        }
      } else throw Error('Hành động hoặc mức cược không hợp lệ.');
      p.acted=type==='check' && this.high===0?-this.increment:this.high;
      this.log.push({id:p.id,street:streets[this.street],type,paid,to:p.street});
      this.advance(p.id);
    }
    advance(from) {
      if(this.live().length===1) return this.finish(false);
      this.turn=this.next(from,p=>this.pending(p));
      while(this.turn===-1) {
        if(this.street===3) return this.finish(true);
        this.street++;
        this.deck.pop();
        const n=this.street===1?3:1;
        for(let i=0;i<n;i++) this.board.push(this.deck.pop());
        this.high=0; this.increment=this.bb;
        for(const p of this.seats) {p.street=0;p.acted=null;}
        this.turn=this.next(this.button,p=>this.pending(p));
      }
    }
    finish(showdown) {
      this.done=true; this.turn=-1; this.showdown=showdown;
      const live=this.live();
      this.handRanks=Object.fromEntries(showdown?live.map(p=>[p.id,evaluate([...p.hole,...this.board])]):[]);
      this.payouts=potLayers(this.seats).map(layer=>{
        const refund=layer.contributors.length===1;
        let winners=refund?layer.contributors:showdown?layer.eligible:[live[0].id];
        if(!winners.length) throw Error('Pot không có người đủ điều kiện.');
        if(showdown&&!refund) {
          const best=winners.reduce((a,b)=>compare(this.handRanks[a],this.handRanks[b])>=0?a:b);
          winners=winners.filter(id=>compare(this.handRanks[id],this.handRanks[best])===0);
        }
        const order=id=>(id-this.button-1+this.seats.length)%this.seats.length;
        winners.sort((a,b)=>order(a)-order(b));
        winners.forEach((id,i)=>{this.seats[id].stack+=Math.floor(layer.amount/winners.length)+(i<layer.amount%winners.length?1:0);});
        return {amount:layer.amount,winners,eligible:layer.eligible,refund};
      });
    }
    botView() {
      const p=this.seats[this.turn];
      if(!p || p.id===0) throw Error('Chưa tới lượt bot.');
      return {hole:[...p.hole],board:[...this.board],pot:this.pot,stack:p.stack,style:p.style,legal:{...this.legal()},
        opponents:this.live().length-1,onButton:p.id===this.button,aggression:this.log.filter(e=>e.street===streets[this.street]&&['bet','raise','shove'].includes(e.type)).length};
    }
  }
  function chooseBot(view, random=Math.random) {
    const {hole,board,pot,style,legal:l,opponents}=view, p=profiles[style]||profiles.TAG;
    const [a,b]=hole.map(c=>ranks.indexOf(c[0])+2).sort((x,y)=>y-x);
    let strength;
    if(!board.length) {
      strength=a===b?.59+(a-2)*.027:(a-2)*.036+(b-2)*.022+(hole[0][1]===hole[1][1]?.09:0)+(a-b<=2?.055:0);
    } else {
      const made=evaluate([...hole,...board]), boardMax=Math.max(...board.map(c=>ranks.indexOf(c[0])+2));
      const hasPair=hole.some(c=>board.some(d=>d[0]===c[0])) || a===b;
      strength=made[0]===0?.14+(a>=13?.1:0):made[0]===1?(hasPair?(made[1]>=boardMax?.63:.47):.22):.66+made[0]*.035;
      if(board.length<5 && [...suits].some(s=>hole.some(c=>c[1]===s)&&[...hole,...board].filter(c=>c[1]===s).length===4)) strength=Math.max(strength,.49);
      if(board.length===5 && compare(made,evaluate(board))===0) strength=.24;
    }
    const pressure=l.call/(pot+l.call||1), multi=(opponents-1)*.045, chance=random();
    const pos=view.onButton?.025:0, resistance=Math.max(0,view.aggression-1)*.045;
    const value=strength>.71+(1-p.loose)*.055+multi+pressure*.12+resistance-pos;
    const bluff=strength<.53 && chance<p.bluff/opponents && pressure<.33 && view.aggression<2;
    if((value&&chance<p.aggression || bluff) && (l.raise||l.shove)) {
      if(l.raise) {
        const target=Math.min(l.max,Math.max(l.min,l.min+Math.floor(pot*(board.length?(value?.38:.28):.25))));
        return target===l.max?['shove']:[l.kind,target];
      }
      if(value) return ['shove'];
    }
    if(l.check) return ['check'];
    if(l.call && strength>=.31+pressure*.83+multi+resistance-p.loose*.24-pos) return ['call'];
    return ['fold'];
  }
  const api={deck,evaluate,compare,potLayers,Game,chooseBot,profiles,categories,streets,actions};
  if(typeof module!=='undefined') module.exports=api;
  root.Poker=api;
})(globalThis);
