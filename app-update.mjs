const updateButton = document.getElementById('checkAppUpdate');
const updateStatus = document.getElementById('appUpdateStatus');
const dailyForm = document.getElementById('dailyTaskForm');

function announce(message) {
  updateStatus.hidden = false;
  updateStatus.textContent = message;
}

updateButton.addEventListener('click', async () => {
  if (dailyForm.dataset.saveState === 'saving') {
    announce('请等打卡保存完成后再更新。');
    return;
  }
  updateButton.disabled = true;
  announce('正在检查更新…');
  try {
    const stamp = Date.now().toString();
    const workerUrl = new URL('./sw.js', location.href);
    workerUrl.searchParams.set('check', stamp);
    const response = await fetch(workerUrl, {cache: 'no-store'});
    if (!response.ok) throw new Error('Update unavailable');

    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) await registration.update();
    if (dailyForm.dataset.saveState === 'saving' || dailyForm.dataset.dirty === 'true' && !window.confirm('有未保存的打卡内容。现在重新加载吗？')) {
      announce('已取消重新加载。');
      return;
    }
    const current = new URL(location.href);
    current.searchParams.set('refresh', stamp);
    announce('正在重新加载…');
    location.replace(current);
  } catch {
    announce('暂时无法更新，请检查网络后重试。');
  } finally {
    updateButton.disabled = false;
  }
});
