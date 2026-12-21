// Mission table and a few constants.
//
// Mission fields:
//   n      mission name              bg    which bgN.jpg to scroll
//   set    two enemy sprites         tu / mn / hv   turret, mine and heavy ship sprites
//   pats   wave patterns this mission can pick from (see pat() in game.js)
//   rate   seconds between waves (smaller = busier)
//   mini   when the mini-boss shows up, in seconds (optional)
//   bt     when the final boss shows up, in seconds (missions without a boss just have len)
//   len    mission length in seconds
//   mb/fb  mini-boss / final boss: sprite key, number of weak points, scale
//   txt    the briefing shown before the mission
//
// The timings are my own guesses and mostly there to be tuned while playtesting.
const MS=[
{n:'FIRST CONTACT',bg:0,set:['e_r1','e_r2'],tu:'pod1',mn:'mine1',hv:'cr1',pats:['line','strafe','line'],rate:2.6,bt:100,len:100,fb:{k:'b1',n:2,s:1.6},txt:'Hostile fighters are probing the orbital defence line. Hold the line, pilot.'},
{n:'CITY IN FLAMES',bg:1,set:['bug_r','i_y'],tu:'pod2',mn:'mine1',hv:'cr1',pats:['line','pin','tur','strafe'],rate:2.4,len:130,txt:'The capital is under siege. Clear every ship from the skyline.'},
{n:'NEBULA RUN',bg:2,set:['bug_g','bug_b'],tu:'pod3',mn:'mine2',hv:'cr2',pats:['line','mine','tur','hvy','pin'],rate:2.2,mini:60,bt:140,len:140,mb:{k:'m1',n:1,s:1.1},fb:{k:'b2',n:3,s:1.5},txt:'Something is hiding in the nebula. Stay sharp.'},
{n:'THE BELT',bg:4,set:['i_g','e_b1'],tu:'pod1',mn:'mine2',hv:'cr2',pats:['rock','rock','strafe','pin','rock'],rate:2,len:150,txt:'Asteroid fields hide an ambush. Keep moving.'},
{n:'VIOLET STORM',bg:3,set:['bug_p','i_p'],tu:'pod3',mn:'mine2',hv:'cr2',pats:['line','pin','tur','hvy','mine'],rate:1.9,mini:70,bt:150,len:150,mb:{k:'m2',n:1,s:1.1},fb:{k:'b3',n:3,s:1.6},txt:'The enemy flagship is close. Link up and strike.'},
{n:'LAST STAND',bg:1,set:['e_y1','bug_b2'],tu:'pod2',mn:'mine1',hv:'cr1',pats:['line','pin','tur','hvy','mine','rock'],rate:1.6,mini:60,bt:170,len:170,mb:{k:'m3',n:1,s:1.1},fb:{k:'b5',n:4,s:1.7},txt:'All forces are committed. End this.'}];
// endless mode uses this entry (index 6). Its sprites and patterns get re-rolled every boss round in game.js
MS.push({n:'ENDLESS',bg:0,set:['e_r1','e_r2'],tu:'pod1',mn:'mine1',hv:'cr1',pats:['line','strafe','pin','tur','mine','hvy','rock'],rate:2.4,txt:'The waves never stop. Bosses arrive in rounds, sometimes in groups. Survive.'});
const R={sin:16,str:14,pin:14,tur:20,mine:15,hvy:30,rock:24},SC={sin:.9,str:.85,pin:.85,tur:.95,mine:.9,hvy:1.25,rock:1},SCR={sin:100,str:100,pin:120,tur:250,mine:150,hvy:500,rock:60};
const POS=[[-.3,-.3],[-.3,.3],[-.36,0],[-.24,0]],SWN={missile:'SEEKER MISSILES',beam:'LANCE BEAM',burst:'NOVA BURST',shield:'MIRROR SHIELD'};

// R = hit radius, SC = draw scale, SCR = score value, per movement type
// POS = where the boss weak points sit (fractions of boss size, from its centre)
// SWN = names of the super weapons shown in the HUD
