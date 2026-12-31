export const BOT_LEVELS = [
  {id:1,label:'100',depth:1,quiescence:0,time:50,tolerance:500,mistakes:.75},
  {id:2,label:'200',depth:1,quiescence:0,time:75,tolerance:350,mistakes:.60},
  {id:3,label:'400',depth:1,quiescence:0,time:120,tolerance:240,mistakes:.45},
  {id:4,label:'600',depth:2,quiescence:0,time:200,tolerance:150,mistakes:.30},
  {id:5,label:'1000',depth:2,quiescence:1,time:350,tolerance:80,mistakes:.20},
  {id:6,label:'1500',depth:3,quiescence:1,time:600,tolerance:40,mistakes:.12},
  {id:7,label:'CM',depth:3,quiescence:2,time:850,tolerance:16,mistakes:.06},
  {id:8,label:'IM',depth:4,quiescence:3,time:1200,tolerance:6,mistakes:.03},
  {id:9,label:'GM',depth:5,quiescence:4,time:1800,tolerance:0,mistakes:0},
];
export const botLevel=value=>BOT_LEVELS.find(level=>level.id===Number(value))||BOT_LEVELS[4];
