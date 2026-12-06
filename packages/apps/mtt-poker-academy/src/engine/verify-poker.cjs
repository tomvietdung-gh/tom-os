const assert = require('node:assert/strict');
const {test} = require('node:test');
const {deck,evaluate,compare,potLayers,Game,chooseBot} = require('./poker.cjs');
const rank = s => evaluate(s.split(' '));
const play = (g,...moves) => moves.forEach(v => g.act(...(Array.isArray(v)?v:[v])));
const randomFrom = n => () => {
  n = (1664525*n + 1013904223) >>> 0;
  return n / 4294967296;
};
test('all hand classes in order, wheel, two trips, flush comparison', () => {
  const classes = ['As Kd 9c 8h 6s','As Ad 9c 8h 6s','As Ad 9c 9h 6s','As Ad 9c Ah 6s','As 2d 3c 4h 5s',
    'As Ks 9s 8s 6s','As Ad 9c Ah 9s','As Ad 9c Ah Ac','As Ks Qs Js Ts'];
  classes.forEach((s,i)=>assert.equal(rank(s)[0],i));
  assert.deepEqual(rank('As 2d 3c 4h 5s Jh Kc'),[4,5]);
  assert.deepEqual(rank('As Ad Ac Ks Kd Kc 2h'),[6,14,13]);
  assert(compare(rank('2s 8s 9s Ts Js Ad Jc'),rank('2d 7d 9d Td Jd As Jh'))>0);
  assert(compare(rank('As Ad 8s 7s 4s 2d Qh'),rank('Ah Ac 8s 7s 4s 2d Jh'))>0);
  assert.throws(()=>rank('As As 3c 4h 5s'));
});
test('deck has 52 unique valid cards',()=>assert.equal(new Set(deck(randomFrom(15))).size,52));
test('heads-up turn order, blind and ante, then four streets',()=>{
  const g=new Game({stacks:[3000,3000],ante:10});
  assert.equal(g.turn,0);assert.equal(g.small,0);assert.equal(g.big,1);assert.equal(g.pot,170);
  assert.equal(g.legal().call,50);assert.equal(g.legal().min,200);
  play(g,'call','check');assert.equal(g.street,1);assert.equal(g.turn,1);assert.equal(g.board.length,3);
  play(g,'check','check');assert.equal(g.street,2);assert.equal(g.board.length,4);
  play(g,'check','check');assert.equal(g.street,3);assert.equal(g.board.length,5);
  play(g,'check','check');assert.equal(g.done,true);assert.equal(g.showdown,true);
  assert.equal(g.seats[0].stack+g.seats[1].stack,6000);
});
test('raise increments and invalid commands',()=>{
  const g=new Game({stacks:[3000,3000],ante:0});
  assert.throws(()=>g.act('raise',199));assert.throws(()=>g.act('raise',300.5));
  assert.throws(()=>g.act('check'));assert.throws(()=>g.act('raise',3001));
  play(g,['raise',270]);assert.equal(g.legal().min,440);
  play(g,['raise',470]);assert.equal(g.legal().min,670);
  play(g,'fold');assert.equal(g.done,true);assert.equal(g.showdown,false);
  assert.deepEqual(g.payouts.map(x=>[x.amount,x.refund]),[[540,false],[200,true]]);
});
test('three all-ins produce separate winners and refund excess',()=>{
  const pack=['As','Ks','Qs','Ad','Kd','Qd','2c','3h','4h','9s','5c','Jd','6c','2d'].reverse();
  const g=new Game({stacks:[300,100,200],sb:5,bb:10,ante:0,pack});
  play(g,'shove','shove','shove');
  assert.equal(g.done,true);assert.equal(g.board.length,5);assert(g.showdown);
  assert.deepEqual(g.payouts.map(x=>[x.amount,x.winners,x.refund]),[[300,[1],false],[200,[2],false],[100,[0],true]]);
  assert.deepEqual(g.seats.map(p=>p.stack),[100,300,200]);
});
test('three contested pots: short stacks cannot win higher layers',()=>{
  const layers=potLayers([50,100,200,200].map((total,id)=>({id,total,folded:id===2})));
  assert.deepEqual(layers.map(x=>[x.amount,x.eligible]),[[200,[0,1,3]],[150,[1,3]],[200,[3]]]);
});
test('single short raise does not reopen, two cumulative short raises can',()=>{
  let g=new Game({stacks:[1200,220,1200,1200],sb:50,bb:100,ante:0});
  play(g,['raise',200],'call','shove','call');
  assert.equal(g.turn,3);assert.equal(g.legal().call,20);assert.equal(g.legal().raise,false);assert.equal(g.legal().shove,false);
  g=new Game({stacks:[1200,240,300,1200],sb:50,bb:100,ante:0});
  play(g,['raise',200],'call','shove','shove');
  assert.equal(g.turn,3);assert.equal(g.legal().min,400);assert.equal(g.legal().raise,true);
});
test('odd chip to next eligible winner clockwise from button',()=>{
  const pack=['2s','3s','4s','2d','3d','4d','2c','As','Ks','Qs','5c','Js','6c','Ts'].reverse();
  const g=new Game({stacks:[5,5,5],sb:1,bb:2,ante:1,pack});
  play(g,'fold','shove','shove');
  assert(g.showdown);assert.deepEqual(g.payouts.map(x=>x.winners),[[1,2],[1,2]]);
  assert.deepEqual(g.seats.map(p=>p.stack),[4,6,5]);
});
test('heads-up transition avoids same player BB twice',()=>{
  const g=new Game({stacks:[200,0,200],button:0,previousBig:0});
  assert.equal(g.button,0);assert.equal(g.big,2);
});
test('bot sees only its two cards, revealed community cards and public bets',()=>{
  const g=new Game({stacks:[3000,3000]});play(g,'call');
  const view=g.botView(), action=chooseBot(view,()=>.15);
  assert.deepEqual(view.hole,g.seats[1].hole);
  assert(!('deck' in view) && !('seats' in view) && !('hero' in view));
  [g.seats[0].hole[0],g.deck[0]]=[g.deck[0],g.seats[0].hole[0]];
  assert.deepEqual(g.botView(),view);
  assert.deepEqual(chooseBot(g.botView(),()=>.15),action);
});
test('2,000 seeded games: legal actions, unique cards and conservation of chips',()=>{
  const choices=g=>{
    const l=g.legal();
    return [l.check&&['check'],l.fold&&['fold'],l.call&&['call'],l.shove&&['shove'],l.raise&&[l.kind,l.min]].filter(Boolean);
  };
  const random=randomFrom(93458);
  for(let i=0;i<2000;i++){
    const stacks=Array.from({length:i%3===0?2:4},()=>10+Math.floor(random()*1600));
    const g=new Game({stacks,random,ante:i%2?Math.floor(random()*25):0,styles:['Maniac','TAG','Calling Station']});
    let actions=0;
    while(!g.done) {
      assert(actions++<150);
      const legal=choices(g);
      const move=g.turn&&i%2?chooseBot(g.botView(),random):legal[Math.floor(random()*legal.length)];
      g.act(...move);
      if(!g.done)assert.equal(g.pot+g.seats.reduce((n,p)=>n+p.stack,0),stacks.reduce((a,b)=>a+b,0));
    }
    assert.equal(g.seats.reduce((n,p)=>n+p.stack,0),stacks.reduce((a,b)=>a+b,0));
    assert.equal(g.payouts.reduce((n,p)=>n+p.amount,0),g.pot);
    const visible=g.seats.flatMap(p=>p.hole).concat(g.board);
    assert.equal(new Set(visible).size,visible.length);
  }
});
