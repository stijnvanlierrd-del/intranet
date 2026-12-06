const MAGISTER = 'https://sgtongerlo.magister.net/magister/#/vandaag';

chrome.action.onClicked.addListener(() => {
  void chrome.tabs.query({ url: 'https://sgtongerlo.magister.net/*' }).then((tabs) => {
    const hit = tabs[0];
    if (hit?.id !== undefined) {
      void chrome.tabs.update(hit.id, { active: true });
      if (hit.windowId !== undefined) void chrome.windows.update(hit.windowId, { focused: true });
    } else {
      void chrome.tabs.create({ url: MAGISTER });
    }
  });
});
