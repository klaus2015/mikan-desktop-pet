/* Activation window logic. Talks to the main process through licAPI. */
(function () {
  const keyEl = document.getElementById('key');
  const goEl = document.getElementById('go');
  const msgEl = document.getElementById('msg');

  function say(text, kind) {
    msgEl.textContent = text || '';
    msgEl.className = 'msg' + (kind ? ' ' + kind : '');
  }

  async function submit() {
    const key = keyEl.value.trim();
    if (!key) { say('请先粘贴许可证密钥', 'err'); keyEl.focus(); return; }

    goEl.disabled = true;
    say('正在验证…');
    try {
      const res = await window.licAPI.activate(key);
      if (res.ok) {
        say('激活成功，谢谢！', 'ok');
        setTimeout(() => window.licAPI.done(), 700);
      } else {
        say(res.message || '激活失败', 'err');
        goEl.disabled = false;
      }
    } catch (err) {
      say('激活时出错：' + err.message, 'err');
      goEl.disabled = false;
    }
  }

  goEl.addEventListener('click', submit);
  keyEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
  document.getElementById('close').addEventListener('click', () => window.licAPI.quit());
  document.getElementById('buy').addEventListener('click', (e) => {
    e.preventDefault();
    window.licAPI.buy();
  });
  keyEl.focus();
})();
