const q = (s) => document.querySelector(s);
const startBtn = q('#startBtn');
const stopBtn = q('#stopBtn');
const cssOut = q('#cssOut');
const xpathOut = q('#xpathOut');
const elTag = q('#elTag');
const elText = q('#elText');
const preferData = q('#preferData');
const preferAria = q('#preferAria');
const useNth = q('#useNth');

function withActiveTab(fn) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) fn(tabs[0].id);
  });
}

function sendToContent(type, payload = {}) {
  withActiveTab((tabId) => chrome.tabs.sendMessage(tabId, { type, ...payload }));
}

function updateUI(payload = {}) {
  const { tag = '—', text = '—', css = '', xpath = '' } = payload;
  elTag.textContent = tag;
  elText.textContent = text;
  cssOut.value = css;
  xpathOut.value = xpath;
}

startBtn.addEventListener('click', () => {
  sendToContent('WEI_START', {
    options: {
      preferData: preferData.checked,
      preferAria: preferAria.checked,
      useNth: useNth.checked
    }
  });
});

stopBtn.addEventListener('click', () => sendToContent('WEI_STOP'));

Array.from(document.querySelectorAll('button[data-copy]')).forEach((btn) => {
  btn.addEventListener('click', async () => {
    const sel = btn.getAttribute('data-copy');
    const val = q(sel).value;
    try {
      await navigator.clipboard.writeText(val);
      btn.textContent = 'Copiado!';
      setTimeout(() => (btn.textContent = btn.textContent.includes('XPath') ? 'Copiar XPath' : 'Copiar CSS'), 1000);
    } catch (e) {
      console.error(e);
    }
  });
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'WEI_UPDATE') {
    updateUI(msg.payload);
  } else if (msg.type === 'WEI_LAST') {
    updateUI(msg.payload);
  }
});

// Al abrir el popup, pedir el último elemento capturado
sendToContent('WEI_GET_LAST');