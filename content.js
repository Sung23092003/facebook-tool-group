// Inject script manually when tab is created
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url && tab.url.includes('facebook.com/groups')) {
    // Inject content script
    chrome.scripting.executeScript({
      target: { tabId: tabId },
      files: ['content.js']
    }).catch(() => {});
  }
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Content script: received', request.action);
  
  if (request.action === 'scrapeGroups') {
    const groups = [];
    const seenIds = new Set();
    
    // Find all group cards - using the class provided by user
    // The main container is: x9f619 x193iq5w x1miatn0 xsfy40s x1gan7if x1mfogq2
    const groupCards = document.querySelectorAll('div.x9f619.x193iq5w');
    
    console.log('Found group cards:', groupCards.length);
    
    groupCards.forEach(card => {
      // Find group link
      const groupLink = card.querySelector('a[href*="/groups/"]:not([href*="?__tn__"])');
      if (!groupLink) return;
      
      const match = groupLink.href.match(/facebook\.com\/groups\/([^/?]+)/);
      if (!match) return;
      
      const groupId = match[1];
      if (seenIds.has(groupId)) return;
      seenIds.add(groupId);
      
      // Get group name
      let name = groupLink.textContent.trim();
      if (!name) {
        const nameEl = card.querySelector('[dir="auto"]');
        if (nameEl) name = nameEl.textContent.trim();
      }
      
      // Check for join button
      const joinBtn = card.querySelector('[role="button"]');
      const hasJoinButton = joinBtn && joinBtn.textContent.includes('Tham gia');
      
      if (name || groupId) {
        groups.push({ 
          id: groupId, 
          name: name || groupId,
          hasJoin: hasJoinButton
        });
      }
    });
    
    console.log('Scraped groups:', groups.length);
    sendResponse({ groups: groups });
    return true;
  }

  if (request.action === 'joinGroup') {
    // Find join buttons
    const joinButtons = document.querySelectorAll('[role="button"]');
    console.log('Total buttons:', joinButtons.length);
    
    let joined = false;
    joinButtons.forEach(btn => {
      const text = btn.textContent.trim();
      if (text === 'Tham gia' && !btn.closest('[aria-disabled="true"]')) {
        try {
          btn.click();
          console.log('Clicked join button');
          joined = true;
        } catch(e) {
          console.log('Click error:', e.message);
        }
      }
    });
    
    sendResponse({ success: joined });
    return true;
  }
  
  return true;
});