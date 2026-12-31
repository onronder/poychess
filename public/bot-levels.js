export const BOT_LEVELS = [
  {id:1,label:'100',depth:1,time:80,tolerance:220},
  {id:2,label:'200',depth:1,time:120,tolerance:150},
  {id:3,label:'400',depth:2,time:200,tolerance:90},
  {id:4,label:'600',depth:2,time:350,tolerance:40},
  {id:5,label:'1000',depth:3,time:600,tolerance:8},
  {id:6,label:'1500',depth:4,time:900,tolerance:4},
  {id:7,label:'CM',depth:4,time:1300,tolerance:2},
  {id:8,label:'IM',depth:5,time:1800,tolerance:1},
  {id:9,label:'GM',depth:6,time:2500,tolerance:0},
];
export const botLevel=value=>BOT_LEVELS.find(level=>level.id===Number(value))||BOT_LEVELS[4];
