(() => {
  const home = $('#home'), video = $('#intro');
  const OPEN_AT = 3.4; // השנייה שבה התיק כבר פתוח
  const reveal = () => { home.classList.add('open'); $('#skip').hidden = true; };
  const toEnd = () => {
    video.pause();
    if (video.duration) video.currentTime = video.duration - 0.05;
    reveal();
  };

  document.body.classList.add('athome');
  video.ontimeupdate = () => { if (video.currentTime >= OPEN_AT) reveal(); };
  video.onended = video.onerror = reveal;
  video.play().catch(toEnd);
  setTimeout(() => { if (video.currentTime < 0.1) toEnd(); }, 6000);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) video.onloadedmetadata = toEnd;
  $('#skip').onclick = toEnd;

  $('#choices').onclick = e => {
    const go = e.target.dataset.go;
    if (!go) return;
    view = go;
    save('view', go);
    if (cur) show();
    scrollTo(0, 0);
    home.classList.add('leave');
    setTimeout(() => { home.hidden = true; document.body.classList.remove('athome'); if (cur) audio(); }, 400);
  };
  $('#gohome').onclick = () => {
    home.hidden = false;
    if (ready) yt.pauseVideo();
    document.body.classList.add('athome');
    requestAnimationFrame(() => home.classList.remove('leave'));
  };
})();
