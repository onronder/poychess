import { isLanguage, type Language } from './languages.ts';
import tr from './locales/tr.json' with { type: 'json' };
import en from './locales/en.json' with { type: 'json' };
export type Messages = Record<string,string>;
const catalogs:Partial<Record<Language,Messages>>={tr,en};
// Native Node tests need JSON attributes; Vite serves browser JSON as JavaScript modules.
const jsonImportOptions=typeof window==='undefined'?{with:{type:'json'}}:undefined;
const loaders:Record<Exclude<Language,'tr'|'en'>,()=>Promise<{default:Messages}>>= {
  'es':()=>import('./locales/es.json',jsonImportOptions),
  'fr':()=>import('./locales/fr.json',jsonImportOptions),
  'de':()=>import('./locales/de.json',jsonImportOptions),
  'it':()=>import('./locales/it.json',jsonImportOptions),
  'pt':()=>import('./locales/pt.json',jsonImportOptions),
  'ru':()=>import('./locales/ru.json',jsonImportOptions),
  'uk':()=>import('./locales/uk.json',jsonImportOptions),
  'ar':()=>import('./locales/ar.json',jsonImportOptions),
  'fa':()=>import('./locales/fa.json',jsonImportOptions),
  'he':()=>import('./locales/he.json',jsonImportOptions),
  'hi':()=>import('./locales/hi.json',jsonImportOptions),
  'bn':()=>import('./locales/bn.json',jsonImportOptions),
  'ur':()=>import('./locales/ur.json',jsonImportOptions),
  'zh-CN':()=>import('./locales/zh-CN.json',jsonImportOptions),
  'zh-TW':()=>import('./locales/zh-TW.json',jsonImportOptions),
  'ja':()=>import('./locales/ja.json',jsonImportOptions),
  'ko':()=>import('./locales/ko.json',jsonImportOptions),
  'id':()=>import('./locales/id.json',jsonImportOptions),
  'ms':()=>import('./locales/ms.json',jsonImportOptions),
  'vi':()=>import('./locales/vi.json',jsonImportOptions),
  'th':()=>import('./locales/th.json',jsonImportOptions),
  'nl':()=>import('./locales/nl.json',jsonImportOptions),
  'pl':()=>import('./locales/pl.json',jsonImportOptions),
  'ro':()=>import('./locales/ro.json',jsonImportOptions),
  'hu':()=>import('./locales/hu.json',jsonImportOptions),
  'cs':()=>import('./locales/cs.json',jsonImportOptions),
  'sv':()=>import('./locales/sv.json',jsonImportOptions),
  'da':()=>import('./locales/da.json',jsonImportOptions),
  'no':()=>import('./locales/no.json',jsonImportOptions),
  'fi':()=>import('./locales/fi.json',jsonImportOptions),
};
const pending:Partial<Record<Language,Promise<void>>>={};
const ids=Object.keys(en);
const keys:Record<string,string>=Object.fromEntries(Object.entries(tr).map(([id,text])=>[text,id]));
const englishKeys:Record<string,string>=Object.fromEntries(Object.entries(en).map(([id,text])=>[text,id]));
export function validateCatalog(messages:unknown):messages is Messages {
  if(!messages||typeof messages!=='object')return false;
  const value=messages as Messages;
  return Object.keys(value).length===ids.length&&ids.every(id=>typeof value[id]==='string'&&value[id].trim()&&
    JSON.stringify((value[id].match(/\{[a-z]+\}/g)||[]).sort())===JSON.stringify(((en as Messages)[id].match(/\{[a-z]+\}/g)||[]).sort()));
}
export async function loadLocale(language:Language):Promise<void> {
  if(!isLanguage(language))throw new Error('Unsupported language');
  if(catalogs[language]||language==='tr'||language==='en')return;
  if(!pending[language])pending[language]=loaders[language]().then(module=>{
    if(!validateCatalog(module.default))throw new Error('Incomplete language catalog');
    catalogs[language]=module.default;
  }).finally(()=>{delete pending[language];});
  return pending[language];
}
export function translate(text:string,language:Language,values:Record<string,string|number>={}):string {
  const trimmed=text.trim();
  const id=keys[trimmed]||englishKeys[trimmed];
  if(id){const value=((catalogs[language]||en) as Messages)[id]||(en as Messages)[id];return text.replace(trimmed,value.replace(/\{([a-z]+)\}/g,(match,key)=>String(values[key]??match)));}
  // Saved/online results use a stable Turkish server representation. Translate
  // only recognized result formats; never run replacements over player names.
  const result=trimmed.match(/^(Beyaz|Siyah) (şah mat ile kazandı\.|süre ile kazandı\.|kazandı\. Rakibi terk etti\.|kazandı\. Oyunu terk ettin\.)$/);
  if(result)return translate('{color} '+result[2],language,{color:translate(result[1],language)});
  return text;
}
