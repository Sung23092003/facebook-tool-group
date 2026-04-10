chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Content script: received', request.action);
  
  if (request.action === 'autoJoinOnSearch') {
    let joined = 0;
    let attempts = 0;
    const maxAttempts = 5; // Scroll down 5 times
    const itemClasses = 'x1n2onr6 x1ja2u2z x1jx94hy xw5cjc7 x1dmpuos x1vsv7so xau1kf4 x9f619 xh8yej3 x6ikm8r x10wlt62 xquyuld'.split(' ').join('.');
    
    console.log("Starting auto join and scroll...");
    
    const clickAndScroll = () => {
      // Find all item containers
      const items = document.querySelectorAll(`div.${itemClasses}`);
      console.log('Found group items:', items.length);
      
      items.forEach(item => {
        // Find join buttons inside each item
        const btns = item.querySelectorAll('div[role="none"], div[role="button"]');
        
        btns.forEach(btn => {
          if (!btn.dataset.clicked) {
            const textMatches = btn.textContent.includes('Tham gia') || btn.textContent.includes('Join');
            if (textMatches) {
              try {
                btn.click();
                btn.dataset.clicked = 'true';
                joined++;
                console.log('Clicked group join button');
              } catch(e) {
                console.log('Click error:', e);
              }
            }
          }
        });
      });
      
      // Scroll down
      window.scrollTo(0, document.body.scrollHeight);
      attempts++;
      
      if (attempts < maxAttempts) {
        // Wait for new items to load, then do it again
        setTimeout(clickAndScroll, 2000); 
      } else {
        // Done with scrolling
        sendResponse({ success: true, joinedCount: joined });
      }
    };
    
    clickAndScroll();
    return true; // Keep message channel open for async response
  }

  if (request.action === 'scrapeGroups') {
    const groups = [];
    const seenIds = new Set();
    
    const groupCards = document.querySelectorAll('div.x9f619.x193iq5w');
    groupCards.forEach(card => {
      const groupLink = card.querySelector('a[href*="/groups/"]:not([href*="?__tn__"])');
      if (!groupLink) return;
      
      const match = groupLink.href.match(/facebook\.com\/groups\/([^/?]+)/);
      if (!match) return;
      
      const groupId = match[1];
      if (seenIds.has(groupId)) return;
      seenIds.add(groupId);
      
      let name = groupLink.textContent.trim();
      if (!name) {
        const nameEl = card.querySelector('[dir="auto"]');
        if (nameEl) name = nameEl.textContent.trim();
      }
      
      const joinBtn = card.querySelector('[role="button"]');
      const hasJoinButton = joinBtn && joinBtn.textContent.includes('Tham gia');
      
      if (name || groupId) {
        groups.push({ id: groupId, name: name || groupId, hasJoin: hasJoinButton });
      }
    });
    
    sendResponse({ groups: groups });
    return true;
  }

  if (request.action === 'joinGroup') {
    const joinButtons = document.querySelectorAll('[role="button"]');
    let joined = false;
    joinButtons.forEach(btn => {
      const text = btn.textContent.trim();
      if (text === 'Tham gia' && !btn.closest('[aria-disabled="true"]')) {
        try {
          btn.click();
          joined = true;
        } catch(e) {}
      }
    });
    sendResponse({ success: joined });
    return true;
  }
  
  return true;
});