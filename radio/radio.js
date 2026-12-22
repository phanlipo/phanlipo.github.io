/* Radio – logic without DOM and without network (window.Radio), see README.md.
   parseInput(text)          address typed by the user → { url, playlist } or { error }; "player.x.de/a.mp3" gets https://,
                             http:// becomes https:// (the page is https, browsers block anything else)
   parsePlaylist(text,base)  M3U or PLS text → [{ name, url }] (name '' if the file has none)
   nameFromUrl(url)          fallback name: file name, else host */
(function(root){
'use strict';
const MAX_STATIONS=200,MAX_NAME=80;
// Addresses stations publish that redirect to http:// (blocked on an https page) → the same stream over https
const HTTPS_STREAMS={
  'player.ffn.de/radiobollerwagen.mp3':'https://stream.ffn.de/radiobollerwagen/mp3-192/',
  'player.ffn.de/radiobollerwagen.m3u':'https://stream.ffn.de/radiobollerwagen/mp3-192/'
};
const clean=s=>String(s||'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,MAX_NAME);
const toHttps=u=>{ if(u.protocol==='http:')u.protocol='https:'; return HTTPS_STREAMS[u.host+u.pathname]||u.href; };

function parseInput(text){
  let s=String(text||'').trim();
  if(!s||/\s/.test(s))return {error:'errUrl'};
  if(!/^[a-z][a-z0-9+.-]*:\/\//i.test(s))s='https://'+s;
  let u;
  try{ u=new URL(s); }catch(_){ return {error:'errUrl'}; }
  if(!/^https?:$/.test(u.protocol)||!u.hostname.includes('.'))return {error:'errUrl'};
  const url=toHttps(u);
  return {url,playlist:/\.(m3u|pls)$/i.test(new URL(url).pathname)};
}

function parsePlaylist(text,base){
  const out=[],seen=new Set();
  const add=(addr,name)=>{
    let u;
    try{ u=new URL(addr,base||undefined); }catch(_){ return; }
    if(!/^https?:$/.test(u.protocol))return;
    const url=toHttps(u);
    if(seen.has(url)||out.length>=MAX_STATIONS)return;
    seen.add(url); out.push({name:clean(name),url});
  };
  const lines=String(text||'').replace(/^\uFEFF/,'').split(/\r\n|\r|\n/).map(l=>l.trim());
  if(lines.some(l=>/^\[playlist\]$/i.test(l))){
    const files=new Map(),titles=new Map();
    for(const l of lines){
      const m=/^(File|Title)(\d+)\s*=\s*(.*)$/i.exec(l);
      if(m)(m[1].toLowerCase()==='file'?files:titles).set(+m[2],m[3]);
    }
    for(const [n,f] of files)add(f,titles.get(n));
    return out;
  }
  let name=null;
  for(const l of lines){
    if(!l)continue;
    if(l[0]==='#'){ const m=/^#EXTINF:[^,]*,(.*)$/i.exec(l); if(m)name=m[1]; continue; }
    // Relative addresses only right after #EXTINF: other lines are text (e.g. an error page), not stations
    if(!/\s/.test(l)&&(/^https?:\/\//i.test(l)||(name!=null&&base)))add(l,name);
    name=null;
  }
  return out;
}

function nameFromUrl(url){
  const u=new URL(url);
  let file=u.pathname.split('/').filter(Boolean).pop()||'';
  try{ file=decodeURIComponent(file); }catch(_){}
  return clean(file.replace(/\.(mp3|aac|m4a|ogg|opus|m3u8?|pls)$/i,''))||u.hostname;
}

root.Radio={parseInput,parsePlaylist,nameFromUrl,clean,MAX_STATIONS,MAX_NAME};
})(typeof window!=='undefined'?window:globalThis);
