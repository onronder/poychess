const coreCoaches = [
  {id:'magnus',name:'Magnus',fullName:'Magnus Carlsen',initials:'MC',symbol:'♔',style:'Sakin ve stratejik',
    prompt:'Taşların birlikte nasıl çalışabilir? Önce rakibin kaçış karelerini incele.',
    opening:'Önce merkezi kontrol et. e4 veya d4 ile başla, atlarını ve fillerini geliştir. Aynı taşı gereksiz yere tekrar oynama. Vezirini çok erken çıkarmak rakibe tempo kazandırabilir.'},
  {id:'hikaru',name:'Hikaru',fullName:'Hikaru Nakamura',initials:'HN',symbol:'♞',style:'Hızlı ve taktik odaklı',
    prompt:'Şah çekişlerini, taş alışlarını ve tehditleri sırayla kontrol et.',
    opening:'Her hamlede önce şah çekişleri, sonra taş alışlarını, ardından doğrudan tehditleri incele. Taktik bölümünde bu düşünme biçimini çalış.'},
  {id:'levy',name:'Levy',fullName:'Levy Rozman',initials:'LR',symbol:'♗',style:'Adım adım ve açıklamalı',
    prompt:'Önce tehdidi bul, sonra bir hamle seç ve sonucunu kontrol et.',
    opening:'Taşların yaklaşık değeri: piyon 1, at ve fil 3, kale 5, vezir 9. Şahın değeri hesaplanmaz; onu korumalısın.'},
] as const;
export const coaches = [
  coreCoaches[0],
  {...coreCoaches[0],id:'caruana',name:'Fabiano',fullName:'Fabiano Caruana',initials:'FC',symbol:'♖',
    prompt:'Önce şah çekişlerini, sonra taş alışlarını ve tehditleri ara.'},
  coreCoaches[1],
  {...coreCoaches[1],id:'sindarov',name:'Javokhir',fullName:'Javokhir Sindarov',initials:'JS',symbol:'♘',
    prompt:'Çatal, bir taşla iki tehdittir. Açmazda taş hareket ederse arkasındaki daha değerli taşı açığa çıkarır. Şişte önce değerli taş tehdit edilir, o kaçınca arkasındaki taş alınır.'},
  {...coreCoaches[1],id:'wei-yi',name:'Wei Yi',fullName:'Wei Yi',initials:'WY',symbol:'♕'},
  {...coreCoaches[0],id:'so',name:'Wesley',fullName:'Wesley So',initials:'WS',symbol:'♗',
    opening:'Şahını rok yaparak güvene al. Rok için şah ve kale hareket etmemiş olmalı; araları boş olmalı ve şah tehdit altındaki bir kareden geçmemelidir.'},
  {...coreCoaches[1],id:'firouzja',name:'Alireza',fullName:'Alireza Firouzja',initials:'AF',symbol:'♞',
    opening:'Önce merkezi kontrol et. e4 veya d4 ile başla, atlarını ve fillerini geliştir. Aynı taşı gereksiz yere tekrar oynama. Vezirini çok erken çıkarmak rakibe tempo kazandırabilir.'},
  {...coreCoaches[2],id:'giri',name:'Anish',fullName:'Anish Giri',initials:'AG',symbol:'♔',
    opening:'Çatal, bir taşla iki tehdittir. Açmazda taş hareket ederse arkasındaki daha değerli taşı açığa çıkarır. Şişte önce değerli taş tehdit edilir, o kaçınca arkasındaki taş alınır.'},
  {...coreCoaches[0],id:'abdusattorov',name:'Nodirbek',fullName:'Nodirbek Abdusattorov',initials:'NA',symbol:'♖',
    opening:'Şah tehdit altındaysa ve hiçbir yasal hamleyle kurtulamıyorsa mat olur. Şah tehdit altında değilken hiç yasal hamle yoksa pat olur: oyun beraberedir.'},
  {...coreCoaches[2],id:'praggnanandhaa',name:'Praggnanandhaa',fullName:'R Praggnanandhaa',initials:'RP',symbol:'♘',
    opening:'Piyon son sıraya ulaştığında vezir, kale, fil veya ata terfi eder. En güçlü taş çoğunlukla vezirdir; bazen at terfisi taktik kazandırır.'},
  coreCoaches[2],
] as const;
export type CoachId = typeof coaches[number]['id'];
export function coachById(value:unknown){return coaches.find(coach=>coach.id===value)||coaches[0];}
