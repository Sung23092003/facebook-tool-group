chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Content script: received', request.action);
  
  if (request.action === 'autoJoinOnSearch') {
    let joined = 0;
    let scrollAttempts = 0;
    const maxScrollsWithoutChange = 5; 
    let lastItemCount = 0;
    let noChangeCount = 0;

    console.log("Starting auto join and dynamic scroll...");

    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    const checkAndCloseModals = () => {
      // Find the dialog by checking header text or aria-label
      const questionsText = ['Câu hỏi dành cho người tham gia', 'Membership Questions', 'Câu hỏi tham gia nhóm'];
      
      const dialogs = document.querySelectorAll('div[role="dialog"]');
      dialogs.forEach(dialog => {
        const dialogText = dialog.textContent || '';
        const ariaLabel = dialog.getAttribute('aria-label') || '';
        
        const isQuestionsDialog = questionsText.some(t => dialogText.includes(t) || ariaLabel.includes(t));
        
        if (isQuestionsDialog) {
          console.log('Detected membership questions dialog, attempting to close...');
          const closeBtn = dialog.querySelector('div[aria-label="Đóng"], div[aria-label="Close"], div[role="button"][aria-label*="Close"], div[role="button"][aria-label*="Đóng"]');
          if (closeBtn) {
            closeBtn.click();
            console.log('Closed membership questions dialog');
          }
        }
      });
      
      // Also check headers directly as fallback
      const headers = document.querySelectorAll('h2');
      headers.forEach(h2 => {
        const text = h2.textContent;
        if (questionsText.some(t => text.includes(t))) {
          const dialog = h2.closest('div[role="dialog"]');
          if (dialog) {
             // Already handled by dialog check if it has role="dialog"
             // But if it doesn't, we can try to find a close button nearby
             const closeBtn = dialog.querySelector('div[aria-label="Đóng"], div[aria-label="Close"]');
             if (closeBtn) closeBtn.click();
          }
        }
      });
    };

    const processPage = async () => {
      // Check if scanner was stopped
      // Note: We'd need a way to check if scanning is still active, but content.js 
      // is independent once started. We'll rely on the tab still being open.
      
      console.log(`Step ${scrollAttempts + 1}: Processing current view...`);
      checkAndCloseModals();

      const allButtons = document.querySelectorAll('div[role="button"], div[role="none"]');
      let foundInThisStep = 0;

      for (const btn of allButtons) {
        if (!btn.dataset.clicked) {
          const text = btn.textContent.trim().toLowerCase();
          const isJoinBtn = (text === 'tham gia' || text === 'join' || text === 'tham gia nhóm' || text === 'join group') && !btn.closest('[aria-disabled="true"]');
          
          if (isJoinBtn) {
            try {
              btn.click();
              btn.dataset.clicked = 'true';
              joined++;
              foundInThisStep++;
              console.log('Clicked group join button number ' + joined);
              
              await sleep(1000); // Wait for modal
              checkAndCloseModals();
            } catch(e) {
              console.log('Click error:', e);
            }
          }
        }
      }

      // Robust Scroll
      const lastHeight = document.body.scrollHeight;
      console.log('Scrolling down to load more content...');
      
      window.scrollTo(0, lastHeight);
      document.documentElement.scrollTop = lastHeight;
      // Scroll a bit more to trigger some lazy loaders
      window.scrollBy(0, 500);
      
      // Dispatch scroll events to fool lazy loaders
      window.dispatchEvent(new Event('scroll'));
      
      // Wait longer in case of background throttling or slow loading
      const waitTime = document.hidden ? 4000 : 2500;
      await sleep(waitTime);

      const newHeight = document.body.scrollHeight;
      const currentItemCount = document.querySelectorAll('div[role="button"]').length;

      if (newHeight === lastHeight && currentItemCount === lastItemCount) {
        noChangeCount++;
        console.log(`No new content found. Attempt ${noChangeCount}/${maxScrollsWithoutChange}`);
      } else {
        noChangeCount = 0;
        lastItemCount = currentItemCount;
        console.log('New content loaded, continuing...');
      }

      scrollAttempts++;

      // Safety and Completion check
      if (noChangeCount < maxScrollsWithoutChange && scrollAttempts < 100) {
        await processPage();
      } else {
        console.log("Finished joining. Total joined:", joined);
        sendResponse({ success: true, joinedCount: joined });
      }
    };

    processPage();
    return true; 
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