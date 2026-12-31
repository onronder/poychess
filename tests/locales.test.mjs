import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {languages,isLanguage,languageDirection} from '../lib/languages.ts';
import {validateProfile} from '../lib/profile.ts';
import {loadLocale,translate,validateCatalog} from '../lib/i18n.ts';
const base=JSON.parse(readFileSync(new URL('../lib/locales/en.json',import.meta.url),'utf8'));
test('exactly 32 distinct languages are accepted by profiles',()=>{
  assert.equal(languages.length,32);assert.equal(new Set(languages.map(l=>l.code)).size,32);
  for(const {code} of languages){assert.ok(isLanguage(code));assert.equal(validateProfile({displayName:'Player',country:'TR',language:code}).language,code);}
  for(const bad of ['xx','en-US','../../secret','',null,42])assert.equal(isLanguage(bad),false);
  assert.equal(validateProfile({displayName:'Player',country:'TR',language:'unknown'}),null);
});
test('all 32 catalogs fully translate the same messages and preserve parameters',async()=>{
  for(const {code} of languages){
    const data=JSON.parse(readFileSync(new URL(`../lib/locales/${code}.json`,import.meta.url),'utf8'));
    assert.ok(validateCatalog(data),code+' must have all messages and placeholders');
    assert.deepEqual(Object.keys(data).sort(),Object.keys(base).sort());
    await loadLocale(code);
    const result=translate('Beyaz şah mat ile kazandı.',code);
    assert.ok(!result.includes('{'));assert.ok(result.includes(translate('Beyaz',code)));
    assert.equal(translate('Oda kodunu kopyala {code}',code,{code:'ABC234'}).includes('ABC234'),true);
    assert.equal(translate('{square} {color} {piece}',code,{square:'e4',color:translate('Beyaz',code),piece:translate('piyon',code)}).includes('e4'),true);
    assert.equal(translate('Some player’s name',code),'Some player’s name');
    if(code!=='en'&&code!=='tr')assert.notEqual(translate('İlk hamlenden önce',code),base[Object.keys(base).find(id=>base[id]==='Before your first move')],code+' must not use English fallback');
  }
});
test('malformed catalogs cannot hide missing content or dropped placeholders',()=>{
  const missing={...base};delete missing.m000;assert.equal(validateCatalog(missing),false);
  const empty={...base,m000:''};assert.equal(validateCatalog(empty),false);
  const id=Object.keys(base).find(k=>base[k].includes('{code}'));
  assert.equal(validateCatalog({...base,[id]:'Copy code'}),false);
});
test('only four selected languages are right-to-left',()=>{
  assert.deepEqual(languages.filter(l=>languageDirection(l.code)==='rtl').map(l=>l.code),['ar','fa','he','ur']);
});
