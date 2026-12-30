'use strict';
window.Birds={
  start({$,tr,catalogEntry,catalogRow,show}){
    const player=$('birdAudio'),mic=$('birdMic'),stop=$('birdStop'),open=$('birdOpen');
    const run=$('birdRun'),clear=$('birdClear'),status=$('birdStatus'),list=$('birdList');
    let file,recorder,timer,worker,version=0;
    function finish(message){
      worker?.terminate();
      worker=null;
      run.disabled=false;
      status.textContent=message;
    }
    function reset(){
      version++;
      finish('');
      player.pause();
      if(player.src)URL.revokeObjectURL(player.src);
      player.removeAttribute('src');
      player.load();
      file=null;
      list.replaceChildren();
      run.hidden=player.hidden=clear.hidden=true;
    }
    function select(blob){
      reset();
      if(!blob.size||blob.size>25000000){
        status.textContent=tr('Leere Datei oder größer als 25 MB.','Empty file or larger than 25 MB.');
        return;
      }
      file=blob;
      player.src=URL.createObjectURL(blob);
      run.hidden=player.hidden=clear.hidden=false;
    }
    open.onclick=()=>$('birdFile').click();
    $('birdFile').onchange=event=>{
      const input=event.target;
      if(input.files[0])select(input.files[0]);
      input.value='';
    };
    clear.onclick=reset;
    Tools.dropFiles(files=>{
      const first=files[0];
      if(!first)return;
      if(first.type.startsWith('audio/')||/\.(wav|mp3|m4a|ogg|webm)$/i.test(first.name)){
        show();select(first);
      }else{
        const transfer=new DataTransfer();
        transfer.items.add(first);
        $('gallery').files=transfer.files;
        $('gallery').dispatchEvent(new Event('change'));
      }
    },{paste:'image',when:()=>!mic.disabled});
    function end(){
      clearInterval(timer);
      if(recorder?.state==='recording')recorder.stop();
      recorder?.stream.getTracks().forEach(track=>track.stop());
      recorder=null;
      stop.hidden=true;
      mic.hidden=mic.disabled=open.disabled=false;
    }
    stop.onclick=end;
    window.Birds.leave=()=>{
      player.pause();
      if(mic.disabled&&!recorder)version++;
      end();
    };
    window.addEventListener('pagehide',window.Birds.leave);
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden&&mic.disabled)window.Birds.leave();
    });
    mic.onclick=async()=>{
      reset();
      const session=version;
      mic.disabled=open.disabled=true;
      let stream;
      try{
        stream=await Tools.getMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
        if(version!==session){stream.getTracks().forEach(track=>track.stop());return;}
        const chunks=[],capture=recorder=new MediaRecorder(stream);
        capture.ondataavailable=e=>chunks.push(e.data);
        capture.onstop=()=>{
          if(session!==version)return;
          end();
          select(new Blob(chunks,{type:capture.mimeType}));
        };
        capture.onerror=()=>{
          if(session!==version)return;
          version++;
          end();
          status.textContent=tr('Aufnahme fehlgeschlagen.','Recording failed.');
        };
        capture.start();
        mic.hidden=true;
        stop.hidden=false;
        const started=Date.now();
        const tick=()=>{
          const seconds=Math.floor((Date.now()-started)/1000);
          status.textContent=tr('Aufnahme · ','Recording · ')+seconds+' / 15 s';
          if(seconds>=15)end();
        };
        timer=setInterval(tick,250);
        tick();
      }catch(error){
        stream?.getTracks().forEach(track=>track.stop());
        if(session!==version)return;
        end();
        status.textContent=Tools.mediaError(error,'mic').message;
      }
    };
    const modelChoice=$('soundModel');
    modelChoice.onchange=()=>{
      const perch=modelChoice.value==='perch';
      $('birdCredit').hidden=perch;
      $('perchInfo').hidden=$('perchCredit').hidden=!perch;
      if(!mic.disabled){
        version++;
        list.replaceChildren();
        finish('');
      }
    };
    modelChoice.onchange();
    run.onclick=async()=>{
      const perch=modelChoice.value==='perch';
      const rate=perch?32000:48000;
      const engine=perch?'Perch 2.0':'BirdNET';
      const session=version;
      list.replaceChildren();
      player.pause();
      run.disabled=true;
      status.textContent=tr('Audio wird gelesen …','Reading audio …');
      const fail=()=>finish(engine+tr(' nicht verfügbar. Verbindung und Speicher prüfen.',' unavailable. Check connection and storage.'));
      let decoded;
      try{
        decoded=await new OfflineAudioContext(1,1,rate).decodeAudioData(await file.arrayBuffer());
      }catch{
        if(version===session)finish(tr('Audio nicht lesbar. Bitte WAV oder MP3 versuchen.','Cannot read audio. Try WAV or MP3.'));
        return;
      }
      if(session!==version)return;
      const samples=new Float32Array(Math.min(decoded.length,rate*15));
      for(let c=0;c<decoded.numberOfChannels;c++){
        const channel=decoded.getChannelData(c);
        for(let i=0;i<samples.length;i++)samples[i]+=channel[i]/decoded.numberOfChannels;
      }
      try{
        const task=worker=new Worker('bird-worker.js');
        task.onerror=fail;
        task.onmessage=async({data})=>{
          if(session!==version)return;
          if(data.ask){
            const ok=await Tools.confirm(perch?tr('Perch 2.0 von Hugging Face laden (ca. 414 MB)? Auf Handys kann der Tab bei Speichermangel schließen.','Download Perch 2.0 from Hugging Face (about 414 MB)? On phones the tab may close if memory runs low.'):tr('BirdNET von Hugging Face laden (ca. 53 MB)? Nur nichtkommerziell.','Download BirdNET from Hugging Face (about 53 MB)? Non-commercial use only.'));
            if(session!==version)return;
            if(!ok)return finish('');
            Tools.diag.log(engine+' download');
            status.textContent=engine+tr(' lädt …',' loading …');
            task.postMessage({perch,samples,confirmed:true});
          }else if(data.bytes)status.textContent=Tools.fmt(data.bytes/1e6,1)+(perch?' / 414 MB':' / 53 MB');
          else if(data.ready)status.textContent=tr('Stimmen werden verglichen …','Comparing sounds …');
          else if(data.failed){
            Tools.diag.log(engine+' failed',data.failed);
            fail();
          }else{
            for(const {name,title,de,start} of data.results){
              const play=document.createElement('button');
              play.className='btn';
              play.textContent=tr('Anhören ab ','Listen from ')+Tools.fmt(start,1)+' s';
              play.onclick=()=>{
                player.currentTime=start;
                player.play().catch(()=>Tools.toast(tr('Wiedergabe fehlgeschlagen.','Playback failed.')));
              };
              const item=catalogEntry(catalogRow(name,de||title,title));
              item.querySelector('.panel-info').prepend(play);
              list.append(item);
            }
            finish((data.results.length?tr('Mögliche Arten','Possible species'):tr('Keine klare Stimme erkannt.','No clear call detected.'))+(data.kept?'':tr(' · Offline-Speicherung fehlgeschlagen',' · Offline storage failed')));
          }
        };
        task.postMessage({perch,samples});
      }catch{fail();}
    };
  }
};
