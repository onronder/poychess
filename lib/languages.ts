export const languages = [
  {code:'en',name:'English'}, {code:'tr',name:'Türkçe'},
  {code:'es',name:'Español'}, {code:'fr',name:'Français'},
  {code:'de',name:'Deutsch'}, {code:'it',name:'Italiano'},
  {code:'pt',name:'Português'}, {code:'ru',name:'Русский'},
  {code:'uk',name:'Українська'}, {code:'ar',name:'العربية'},
  {code:'fa',name:'فارسی'}, {code:'he',name:'עברית'},
  {code:'hi',name:'हिन्दी'}, {code:'bn',name:'বাংলা'},
  {code:'ur',name:'اردو'}, {code:'zh-CN',name:'简体中文'},
  {code:'zh-TW',name:'繁體中文'}, {code:'ja',name:'日本語'},
  {code:'ko',name:'한국어'}, {code:'id',name:'Bahasa Indonesia'},
  {code:'ms',name:'Bahasa Melayu'}, {code:'vi',name:'Tiếng Việt'},
  {code:'th',name:'ไทย'}, {code:'nl',name:'Nederlands'},
  {code:'pl',name:'Polski'}, {code:'ro',name:'Română'},
  {code:'hu',name:'Magyar'}, {code:'cs',name:'Čeština'},
  {code:'sv',name:'Svenska'}, {code:'da',name:'Dansk'},
  {code:'no',name:'Norsk'}, {code:'fi',name:'Suomi'},
] as const;
export type Language = typeof languages[number]['code'];
export const isLanguage=(value:unknown):value is Language=>typeof value==='string'&&languages.some(item=>item.code===value);
export const languageDirection=(language:Language):'ltr'|'rtl'=>['ar','fa','he','ur'].includes(language)?'rtl':'ltr';
