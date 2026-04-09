chrome.action.onClicked.addListener(async (tab) => {
  const url = chrome.runtime.getURL('scanner.html');
  await chrome.tabs.create({ url });
});

chrome.runtime.onInstalled.addListener(() => {
  console.log('Facebook Group Tool installed');
});