'use strict';
(() => {
  const el = id => document.getElementById(id);
  const video = el('video');
  const photo = document.createElement('canvas');
  const overlay = el('overlay');
  const labels = {
    neutral: 'Neutral expression', happy: 'Smiling', surprised: 'Surprised expression',
    sad: 'Sad-looking expression', angry: 'Angry-looking expression',
    fearful: 'Fear-like expression', disgusted: 'Disgust-like expression'
  };
  let token = 0, stream, ready, timer, expiry, permissionTimeout, lastSeen;
  let previous, smooth, streak, winner, busy = false;
  function resetScores() { previous = smooth = null; streak = 0; winner = ''; }
  function message(title, hint, score = '') {
    if (el('result').textContent !== title) el('result').textContent = title;
    el('hint').textContent = hint;
    el('score').textContent = score;
    el('score').hidden = !score;
  }
  function clear() {overlay.getContext('2d').clearRect(0,0,overlay.width,overlay.height);}
  function stop(reason = 'The camera is off. Start a new session when you’re ready.') {
    ++token;
    clearTimeout(timer); clearTimeout(expiry); clearTimeout(permissionTimeout);
    stream?.getTracks().forEach(track => track.stop()); stream = null;
    video.pause(); video.srcObject = null;
    photo.width = photo.height = 1;
    clear(); resetScores(); el('live').hidden = true; el('welcome').hidden = false;
    el('start').disabled = false; el('notice').textContent = reason;
    message('Look into the mirror','Face the camera so your whole face is visible.');
  }
  function models() {
    if (!ready) ready = (async () => {
      // CPU avoids a WebGL driver or GPU requirement on the exhibit PC.
      await faceapi.tf.setBackend('cpu');
      const nets = {tiny_face_detector_model: faceapi.nets.tinyFaceDetector,
                    face_landmark_68_tiny_model: faceapi.nets.faceLandmark68TinyNet,
                    face_expression_model: faceapi.nets.faceExpressionNet};
      for (const [name,net] of Object.entries(nets)) {
        const m = window.MIRROR_MODELS[name];
        const bytes = Uint8Array.from(atob(m.data), x=>x.charCodeAt(0));
        net.loadFromWeightMap(faceapi.tf.io.decodeWeights(bytes.buffer,m.spec));
      }
    })().catch(e=>{ ready=null; throw e; });
    return ready;
  }
  function frame() {
    const w = video.videoWidth, h = video.videoHeight;
    if (!w || !h || video.readyState < 2) return false;
    const factor = Math.min(1, 640/Math.max(w,h));
    const width=Math.round(w*factor), height=Math.round(h*factor);
    if (photo.width!==width || photo.height!==height) {photo.width=width;photo.height=height;}
    photo.getContext('2d').drawImage(video,0,0,width,height);
    return true;
  }
  function box(b) {
    const rect = overlay.getBoundingClientRect();
    const dpr = Math.min(2,window.devicePixelRatio || 1);
    overlay.width = Math.round(rect.width*dpr); overlay.height = Math.round(rect.height*dpr);
    const g = overlay.getContext('2d'); g.scale(dpr,dpr);
    const f = Math.min(rect.width/photo.width,rect.height/photo.height);
    const x=(rect.width-photo.width*f)/2+(photo.width-b.x-b.width)*f;
    const y=(rect.height-photo.height*f)/2+b.y*f;
    g.strokeStyle='#163b47';g.lineWidth=5;g.strokeRect(x,y,b.width*f,b.height*f);
    g.strokeStyle='#ffe2a9';g.lineWidth=2.5;g.strokeRect(x,y,b.width*f,b.height*f);
  }
  function overlaps(a,b) {
    const w=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x));
    const h=Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
    return w*h/(a.width*a.height+b.width*b.height-w*h)>.32;
  }
  async function scan(id) {
    if (id!==token) return;
    if (busy) { timer=setTimeout(()=>scan(id),100); return; }
    busy=true;
    try {
      if (!frame()) {
        clear(); resetScores();
        if (performance.now()-lastSeen>15000) stop('The camera stopped providing video. Please try again.');
        return;
      }
      const faces=await faceapi.detectAllFaces(photo,new faceapi.TinyFaceDetectorOptions({inputSize:320,scoreThreshold:.44}));
      if (id!==token) return;
      if (faces.length!==1) {
        clear(); resetScores();
        message(faces.length?'One face at a time':'Look into the mirror',
                faces.length?'Take turns so the mirror can follow one expression.':'Move into the light and face the camera.');
        if (faces.length) lastSeen=performance.now();
        else if (performance.now()-lastSeen>15000) stop('The camera is off. Tap Start mirror to begin again.');
        return;
      }
      lastSeen=performance.now();
      const b=faces[0].box;
      if (previous && !overlaps(previous,b)) resetScores();
      previous=b; box(b);
      if (Math.min(b.width,b.height)<55) {resetScores();message('Come a little closer','Keep your whole face in view.');return;}
      const crops=await faceapi.extractFaces(photo,faces);
      if (id!==token) return;
      const marks=await faceapi.detectFaceLandmarksTiny(crops[0]);
      if (id!==token) return;
      const aligned=marks.align(faces[0].box);
      const [face]=await faceapi.extractFaces(photo,[aligned]);
      if (id!==token) return;
      const scores=await faceapi.recognizeFaceExpressions(face);
      if (id!==token) return;
      if (!smooth) smooth={};
      for (const k of Object.keys(labels)) smooth[k]=smooth[k]===undefined?scores[k]:.45*smooth[k]+.55*scores[k];
      const [first,second]=Object.keys(labels).sort((a,b)=>smooth[b]-smooth[a]);
      if (first===winner) streak++; else {winner=first;streak=1;}
      if (streak<2 || smooth[first]<.45 || smooth[first]-smooth[second]<.12) {
        message('Comparing expressions', 'Closest patterns: '+labels[first].toLowerCase()+' and '+labels[second].toLowerCase()+'. Hold your expression for a moment.');
      } else {
        message(labels[first],'Try a different expression and watch what changes.',
                'Pattern match · '+Math.round(smooth[first]*100)+'%');
      }
    } catch (e) {
      console.error(e);
      if (id===token) stop('The mirror could not read the picture. Please restart the session.');
    } finally {
      busy=false;
      if (id===token) timer=setTimeout(()=>scan(id),140);
    }
  }
  async function start() {
    if (el('start').disabled) return;
    const id=++token;
    el('start').disabled=true;el('notice').textContent='Opening the camera…';
    permissionTimeout=setTimeout(()=>{if(id===token) stop('Camera permission timed out. Tap Start mirror to try again.');},30000);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('context');
      const camera=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'user'},width:{ideal:960},height:{ideal:720}}});
      if (id!==token) {camera.getTracks().forEach(t=>t.stop());return;}
      stream=camera;
      stream.getVideoTracks()[0].addEventListener('ended',()=>{if(id===token)stop('Camera disconnected. Reconnect it and try again.');});
      video.srcObject=camera;
      await Promise.all([video.play(),models()]);
      if(id!==token) return;
      clearTimeout(permissionTimeout);lastSeen=performance.now();resetScores();
      el('welcome').hidden=true;el('live').hidden=false;el('end').focus({preventScroll:true});
      expiry=setTimeout(()=>{if(id===token)stop('Session finished. The camera is off.');},90000);
      scan(id);
    } catch(e) {
      if(id!==token)return;
      const reasons={NotAllowedError:'Camera access is blocked. Allow the camera in browser or system settings and try again.',
        NotFoundError:'Connect a webcam, then tap Start mirror.',NotReadableError:'The camera is busy. Close other camera apps and try again.'};
      stop(reasons[e.name] || (e.message==='context'?'Open this exhibit locally in Firefox or Chromium, or use the kiosk launcher.':'The mirror could not start. Check the camera and exhibit files.'));
      console.error(e);
    }
  }
  el('start').onclick=start;el('end').onclick=()=>stop();
  el('full').hidden=!document.fullscreenEnabled;
  el('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{el('full').hidden=true;}};
  document.addEventListener('fullscreenchange',()=>{el('full').textContent=document.fullscreenElement?'Exit full screen':'Full screen';});
  window.addEventListener('pagehide',()=>stop());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
})();
