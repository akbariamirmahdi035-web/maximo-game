export function runLoadingSequence(onStartAssetLoad) {
  const slide1 = document.getElementById('slide-1');
  const slide2 = document.getElementById('slide-2');
  const slide3 = document.getElementById('slide-3');
  const flashEl = document.getElementById('flash-overlay');
  const loadingUI = document.getElementById('loading-ui');
  const mainMenu = document.getElementById('main-menu');
  const barFill = document.getElementById('gtasa-bar');
  const percentEl = document.getElementById('load-percent');
  const stageTextEl = document.getElementById('load-stage-text');
  const tipBox = document.getElementById('tip-box');
  const tipTextEl = document.getElementById('tip-text');

  const tips = [
    'روی گوشی‌های ضعیف کیفیت را روی «کم» و روی گوشی‌های قوی روی «بالا (سنگین)» قرار دهید.',
    'به پژو ۴۰۵ نزدیک شوید تا دکمه سوار شدن ظاهر شود؛ درِ ماشین باز می‌شود و داخل می‌نشینید.',
    'هنگام رانندگی دکمه «🚘 داخل کابین» را بزنید تا فرمان و دست‌ها را از داخل ۴۰۵ ببینید.',
    'در بلوار شمال به سی‌وسه‌پل و زاینده‌رود و در غرب به میدان و برج آزادی می‌رسید.'
  ];

  if (onStartAssetLoad) onStartAssetLoad();
  slide1.classList.add('active', 'animating');

  let progress = 0, sw2 = false, sw3 = false, tipIdx = 0;
  const tipTimer = setInterval(() => {
    tipIdx = (tipIdx + 1) % tips.length;
    tipBox.style.opacity = '0';
    setTimeout(() => { tipTextEl.textContent = tips[tipIdx]; tipBox.style.opacity = '1'; }, 300);
  }, 3200);

  const loadTimer = setInterval(() => {
    progress = Math.min(100, progress + (progress < 85 ? 0.9 + Math.random() * 0.5 : 1.15 + Math.random() * 0.5));
    barFill.style.width = progress.toFixed(1) + '%';
    percentEl.textContent = Math.floor(progress) + '%';

    if (progress >= 24 && progress < 44) stageTextEl.textContent = 'لود سی‌وسه‌پل و آب زاینده‌رود...';
    if (progress >= 44 && !sw2) {
      sw2 = true;
      slide2.classList.add('active', 'animating');
      setTimeout(() => slide1.classList.remove('active'), 1100);
      stageTextEl.textContent = 'لود بافت آسفالت، برج آزادی و میلاد...';
    }
    if (progress >= 68 && progress < 85) stageTextEl.textContent = 'آماده‌سازی پژو ۴۰۵ و کنترل‌های لمسی...';
    if (progress >= 85 && !sw3) {
      sw3 = true;
      flashEl.classList.add('flash');
      slide3.classList.add('active', 'animating');
      setTimeout(() => slide2.classList.remove('active'), 1100);
      stageTextEl.textContent = 'ورود به شهر ماکسیمو...';
    }
    if (progress >= 100) {
      clearInterval(loadTimer);
      clearInterval(tipTimer);
      stageTextEl.textContent = 'آماده!';
      setTimeout(() => {
        loadingUI.classList.add('hidden');
        mainMenu.classList.add('visible');
        setTimeout(() => { slide3.classList.remove('animating'); slide3.classList.add('menu-idle'); }, 1500);
      }, 500);
    }
  }, 85);
}
