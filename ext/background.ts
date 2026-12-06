function openApp(path = 'vandaag') {
  const base = chrome.runtime.getURL('app/index.html');
  void chrome.tabs.query({}).then((tabs) => {
    const hit = tabs.find((t) => t.url?.startsWith(base));
    const url = `${base}#/${path}`;
    if (hit?.id !== undefined) {
      void chrome.tabs.update(hit.id, { active: true, url });
      if (hit.windowId !== undefined) void chrome.windows.update(hit.windowId, { focused: true });
    } else {
      void chrome.tabs.create({ url });
    }
  });
}

chrome.action.onClicked.addListener(() => openApp());

chrome.runtime.onMessage.addListener((msg: { type?: string; path?: string }) => {
  if (msg?.type === 'openApp') openApp(msg.path);
});
