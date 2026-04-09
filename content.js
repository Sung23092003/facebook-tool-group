chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'scrapeGroups') {
    const groups = [];
    const seenIds = new Set();

    // Try different selectors to find group cards
    const selectors = [
      '[data-virtualized="false"]',
      '[role="article"]',
      'div[aria-label][role="group"]',
      'div.x1n2onr6'
    ];

    const groupCards = document.querySelectorAll('[role="article"]');
    
    groupCards.forEach(card => {
      const groupLink = card.querySelector('a[href*="/groups/"]:not([href*="?__tn__"])');
      if (groupLink) {
        const match = groupLink.href.match(/facebook\.com\/groups\/([a-zA-Z0-9._-]+)/);
        if (match && match[1]) {
          const groupId = match[1];
          if (!seenIds.has(groupId)) {
            seenIds.add(groupId);
            
            let name = '';
            const nameEl = card.querySelector('[dir="auto"]') || card.querySelector('h3');
            if (nameEl) name = nameEl.textContent.trim();
            
            // Check for join button
            let hasJoin = false;
            const joinBtn = card.querySelector('[role="button"]');
            if (joinBtn && joinBtn.textContent.includes('Tham gia')) {
              hasJoin = true;
            }
            
            groups.push({ id: groupId, name: name || groupId, hasJoin: hasJoin });
          }
        }
      }
    });

    console.log('Scraped groups:', groups.length);
    sendResponse({ groups: groups });
  }

  if (request.action === 'joinGroup') {
    const { index } = request;
    
    // Find all join buttons
    const joinButtons = document.querySelectorAll('[role="button"]');
    let clicked = false;
    
    joinButtons.forEach(btn => {
      const text = btn.textContent.toLowerCase();
      if (text.includes('tham gia') && !text.includes('đã')) {
        try {
          btn.click();
          clicked = true;
          console.log('Clicked join button');
        } catch (e) {
          console.log('Error:', e);
        }
      }
    });
    
    sendResponse({ success: clicked });
  }

  return true;
});