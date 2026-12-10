/* IPTV player – logic without DOM and without network (window.IPTV), see README.md.
   parseInput(text)        address typed or shared → { url, http } or { error }
   parsePlaylist(text,base) M3U/M3U8 text → { channels:[{ name, url, group }], total, skipped } or { stream:true }
   isHls(url)              the address looks like an HLS stream (.m3u8)
   playable(url)           the page (https) may load it: https, or http on localhost (tests, own server)
   initials(name)          up to two letters for the channel badge (no logos: they would come from foreign servers) */
(function(root){
'use strict';
const MAX_CHANNELS=5000;
const MAX_NAME=120;

function parseInput(text){
  const s=String(text||'').trim();
  if(!s)return {error:'errUrl'};
  let u;
  try{ u=new URL(s); }catch(_){ return {error:'errUrl'}; }
  if(!/^https?:$/.test(u.protocol)||!u.hostname)return {error:'errUrl'};
  return {url:u.href,http:u.protocol==='http:'};
}

const isLocal=u=>/^http:\/\/(localhost|127\.0\.0\.1|\[::1\])[:/]/i.test(u);
const playable=u=>/^https:\/\//i.test(u)||isLocal(u);
const isHls=u=>{ try{ return /\.m3u8$/i.test(new URL(u).pathname); }catch(_){ return false; } };

// key="value" pairs of an #EXTINF line (tvg-id, tvg-name, group-title …); values may hold commas
function attrs(s){
  const out={};
  const re=/([A-Za-z0-9_-]+)="([^"]*)"/g;
  let m;
  while((m=re.exec(s)))out[m[1].toLowerCase()]=m[2];
  return out;
}
// The display name follows the first comma that is not inside quotes
function extinfName(s){
  let q=false;
  for(let i=0;i<s.length;i++){
    const c=s[i];
    if(c==='"')q=!q;
    else if(c===','&&!q)return s.slice(i+1);
  }
  return '';
}
const clean=s=>String(s||'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,MAX_NAME);

function nameFromUrl(url){
  try{
    const u=new URL(url);
    const file=decodeURIComponent(u.pathname.split('/').filter(Boolean).pop()||'').replace(/\.(m3u8?|mp4|ts|mpd)$/i,'');
    return clean(file&&!/^(index|playlist|master|live|stream|chunklist|manifest)$/i.test(file)?`${u.hostname} – ${file}`:u.hostname);
  }catch(_){ return 'Stream'; }
}

function parsePlaylist(text,base){
  const src=String(text||'').replace(/^﻿/,'');
  const lines=src.split(/\r\n|\r|\n/);
  // An HLS stream itself (master or media playlist), not a list of channels
  if(/^#EXT-X-(STREAM-INF|TARGETDURATION|MEDIA-SEQUENCE|INDEPENDENT-SEGMENTS)/m.test(src))return {stream:true};
  const channels=[];
  const seen=new Set();
  let total=0,skipped=0,info=null,grp='';
  for(const raw of lines){
    const line=raw.trim();
    if(!line)continue;
    if(line[0]==='#'){
      if(/^#EXTINF:/i.test(line)){
        const body=line.slice(8);
        const a=attrs(body);
        info={name:clean(extinfName(body))||clean(a['tvg-name']),group:clean((a['group-title']||'').split(';')[0])};
      }else if(/^#EXTGRP:/i.test(line))grp=clean(line.slice(8));
      continue;
    }
    // A URL line ends the entry; a relative address only right after #EXTINF (other lines are text, not channels)
    let url;
    const absolute=/^[a-z][a-z0-9+.-]*:/i.test(line);
    if(/\s/.test(line)||(!absolute&&!info)){ info=null; grp=''; continue; }
    try{ url=new URL(line,base||undefined).href; }catch(_){ info=null; grp=''; continue; }
    if(!/^https?:/i.test(url)){ info=null; grp=''; continue; }
    total++;
    if(!playable(url))skipped++;
    else if(!seen.has(url)&&channels.length<MAX_CHANNELS){
      seen.add(url);
      channels.push({name:(info&&info.name)||nameFromUrl(url),url,group:(info&&info.group)||grp||''});
    }
    info=null; grp='';
  }
  return {channels,total,skipped};
}

function initials(name){
  const w=String(name||'').replace(/\([^)]*\)|\[[^\]]*\]/g,' ').split(/[\s\-_.]+/).filter(x=>/[\p{L}\p{N}]/u.test(x));
  if(!w.length)return '?';
  const first=[...w[0]].filter(c=>/[\p{L}\p{N}]/u.test(c));
  if(w.length===1)return first.slice(0,2).join('').toUpperCase();
  const second=[...w[1]].find(c=>/[\p{L}\p{N}]/u.test(c))||'';
  return (first[0]+second).toUpperCase();
}

root.IPTV={parseInput,parsePlaylist,isHls,playable,initials,nameFromUrl,MAX_CHANNELS};
})(typeof window!=='undefined'?window:globalThis);
