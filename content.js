chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (window !== window.top) return;
  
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
      
      const headers = document.querySelectorAll('h2');
      headers.forEach(h2 => {
        const text = h2.textContent;
        if (questionsText.some(t => text.includes(t))) {
          const dialog = h2.closest('div[role="dialog"]');
          if (dialog) {
             const closeBtn = dialog.querySelector('div[aria-label="Đóng"], div[aria-label="Close"]');
             if (closeBtn) closeBtn.click();
          }
        }
      });
    };

    const processPage = async () => {
      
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
              
              await sleep(1000); 
              checkAndCloseModals();
            } catch(e) {
              console.log('Click error:', e);
            }
          }
        }
      }

      const lastHeight = document.body.scrollHeight;
      console.log('Scrolling down to load more content...');
      
      window.scrollTo(0, lastHeight);
      document.documentElement.scrollTop = lastHeight;
      window.scrollBy(0, 500);
      
      window.dispatchEvent(new Event('scroll'));
      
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

  if (request.action === 'scrapePersonalGroups') {
    const groups = [];
    const seenIds = new Set();
    let scrolls = 0;

    const scrape = async () => {
      const items = document.querySelectorAll('div.x1jx94hy.x1obq294.x5a5i1n.xde0f50.x15x8krk.x1olyfxc.x9f619.x78zum5.xdt5ytf.x1qughib.xyamay9.xv54qhq.x1l90r2v.xf7dkkf');
      
      items.forEach(item => {
        const link = item.querySelector('a[role="link"]');
        if (!link) return;
        
        const href = link.href;
        const name = link.textContent.trim();
        const match = href.match(/facebook\.com\/groups\/([^/?]+)/);
        if (match) {
          const id = match[1];
          if (!seenIds.has(id)) {
            seenIds.add(id);
            groups.push({ id, name, url: href });
          }
        }
      });

      if (scrolls < 10) {
        window.scrollTo(0, document.body.scrollHeight);
        scrolls++;
        setTimeout(scrape, 1500);
      } else {
        sendResponse({ groups });
      }
    };

    scrape();
    return true;
  }

  if (request.action === 'scrapeSearchGroups') {
    const groups = [];
    const seenIds = new Set();
    let scrolls = 0;

    const scrape = async () => {
      const items = document.querySelectorAll('div.x1n2onr6.x1ja2u2z.x1jx94hy.xw5cjc7.x1dmpuos.x1vsv7so.xau1kf4.x9f619.xh8yej3.x6ikm8r.x10wlt62.xquyuld');
      
      items.forEach(item => {
        const link = item.querySelector('a[aria-hidden="true"]');
        if (!link) return;
        
        const href = link.href;
        const name = link.textContent.trim();
        const match = href.match(/facebook\.com\/groups\/([^/?]+)/);
        if (match) {
          const id = match[1];
          if (!seenIds.has(id)) {
            seenIds.add(id);
            groups.push({ id, name, url: href });
          }
        }
      });

      if (scrolls < 10) {
        window.scrollTo(0, document.body.scrollHeight);
        scrolls++;
        setTimeout(scrape, 1500);
      } else {
        sendResponse({ groups });
      }
    };

    scrape();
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

  if (request.action === 'postContentToGroup') {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    const waitFor = async (getter, timeout = 8000, interval = 250) => {
      const start = Date.now();
      while (Date.now() - start < timeout) {
        const result = getter();
        if (result) return result;
        await sleep(interval);
      }
      return null;
    };

    const getActiveComposerDialog = () => {
      const dialogs = Array.from(document.querySelectorAll('div[role="dialog"]')).filter(d => d.offsetParent !== null);
      if (dialogs.length === 0) return null;

      for (let i = dialogs.length - 1; i >= 0; i--) {
        const dialog = dialogs[i];
        const text = (dialog.textContent || '').toLowerCase();
        if (text.includes('đăng') || text.includes('post')) {
          return dialog;
        }
      }

      return dialogs[dialogs.length - 1];
    };

    const post = async () => {
      try {
        const postAreas = document.querySelectorAll('div[role="button"]');
        let postArea = null;
        for (const area of postAreas) {
          const areaText = area.textContent.toLowerCase();
          if (areaText.includes('bạn viết gì đi') || 
              areaText.includes('bạn đang nghĩ gì') || 
              areaText.includes('tạo bài viết') || 
              areaText.includes('write something') || 
              areaText.includes('tạo bài viết công khai')) {
            postArea = area;
            break;
          }
        }

        if (!postArea) {
          postArea = document.querySelector('[aria-label*="nh gì"], [aria-label*="nh bài viết"], [aria-label*="Write something"], [aria-label*="Create a public post"]');
        }

        if (!postArea) throw new Error('Could not find Create Post area');
        
        postArea.scrollIntoView({ block: 'center' });
        await sleep(1000);
        postArea.click();

        await sleep(4000);
        
          if (request.images && request.images.length > 0) {
            console.log('Uploading images:', request.images.length);
            
            const base64ToFile = (base64, filename) => {
              const arr = base64.split(',');
              const mimeMatch = arr[0].match(/data:(.*?);base64/);
              const mime = mimeMatch ? mimeMatch[1] : 'image/png';
              const bstr = atob(arr[1]);
              let n = bstr.length;
              const u8arr = new Uint8Array(n);
              while (n--) {
                u8arr[n] = bstr.charCodeAt(n);
              }
              return new File([u8arr], filename, { type: mime });
            };

            const composerDialog = getActiveComposerDialog();

            let imageBtn = composerDialog
              ? composerDialog.querySelector('div[aria-label="Ảnh/video"], div[aria-label="Photo/Video"], [aria-label*="nh/video"], [aria-label*="nh/Video"], [aria-label*="photo/video"], [aria-label*="Photo/Video"]')
              : null;

            if (!imageBtn) {
              imageBtn = document.querySelector('div[aria-label="Ảnh/video"], div[aria-label="Photo/Video"], [aria-label*="nh/video"], [aria-label*="nh/Video"], [aria-label*="photo/video"], [aria-label*="Photo/Video"]');
            }

            if (!imageBtn) {
              const iconImg = document.querySelector('img[src*="8_VnccIZfRa.webp"]');
              if (iconImg) imageBtn = iconImg.closest('div[role="button"]');
            }

            if (imageBtn) {
              imageBtn.click();
              await sleep(1200);
            }

            const imageInput = await waitFor(() => {
              const activeDialog = getActiveComposerDialog();
              const scope = activeDialog || document;
              const fileInputs = Array.from(scope.querySelectorAll('input[type="file"]'));

              return fileInputs.find(i => {
                const accept = (i.getAttribute('accept') || '').toLowerCase();
                return accept.includes('image') || accept.includes('photo') || accept.includes('video');
              }) || fileInputs[0] || null;
            }, 8000, 250);

            const dropZone = (() => {
              const activeDialog = getActiveComposerDialog();
              if (!activeDialog) return null;
              return activeDialog.querySelector('[class*="x1s85apg"], [aria-label*="nh/video"], [aria-label*="nh/Video"], [aria-label*="photo/video"], [aria-label*="Photo/Video"], div[role="textbox"]');
            })();

            if (imageInput) {
              try {
                const dataTransfer = new DataTransfer();
                for (let i = 0; i < request.images.length; i++) {
                  const file = base64ToFile(request.images[i], `image_${i}.png`);
                  dataTransfer.items.add(file);
                }

                const nativeInputFilesSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'files')?.set;
                if (nativeInputFilesSetter) {
                  nativeInputFilesSetter.call(imageInput, dataTransfer.files);
                } else {
                  imageInput.files = dataTransfer.files;
                }

                imageInput.dispatchEvent(new Event('change', { bubbles: true }));
                imageInput.dispatchEvent(new Event('input', { bubbles: true }));
                
                if (dropZone) {
                  dropZone.dispatchEvent(new DragEvent('dragenter', {
                    bubbles: true,
                    cancelable: true,
                    dataTransfer: dataTransfer
                  }));
                  dropZone.dispatchEvent(new DragEvent('dragover', {
                    bubbles: true,
                    cancelable: true,
                    dataTransfer: dataTransfer
                  }));

                  const dropEvent = new DragEvent('drop', {
                    bubbles: true,
                    cancelable: true,
                    dataTransfer: dataTransfer
                  });
                  dropZone.dispatchEvent(dropEvent);
                  console.log('Simulated drop on zone');
                }

                console.log('Images attached via input and drop simulation');
                await sleep(6000);
              } catch (fileErr) {
                console.error('Error attaching images:', fileErr);
              }
            } else {
              console.warn('Could not find file input for image upload in active composer');
            }
          }

        let editor = null;
        const textboxes = document.querySelectorAll('div[role="textbox"], div[contenteditable="true"]');
        
        for (const tb of textboxes) {
          const placeholder = tb.getAttribute('aria-placeholder') || tb.textContent || '';
          if (placeholder.includes('Viết bình luận') || placeholder.includes('Write a comment')) continue;
          
          if (tb.closest('div[role="dialog"]')) {
            editor = tb;
            break;
          }
          if (!editor) editor = tb;
        }

        if (!editor) throw new Error('Could not find editor textbox');

        const text = request.content;
        editor.focus();
        await sleep(1000);

        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(editor);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
        
        await sleep(500);
        
        const lines = text.split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
          if (lines[i]) {
            document.execCommand('insertText', false, lines[i]);
          }
          if (i < lines.length - 1) {
            const eventNames = ['keydown', 'keypress', 'keyup'];
            for (const name of eventNames) {
              const event = new KeyboardEvent(name, {
                key: 'Enter', code: 'Enter', keyCode: 13, which: 13,
                bubbles: true, cancelable: true
              });
              editor.dispatchEvent(event);
            }
            document.execCommand('insertText', false, '\n');
            await sleep(100);
          }
        }
        
        editor.dispatchEvent(new Event('input', { bubbles: true }));
        await sleep(2000);

        let finalPostBtn = null;
        const activeDialog = editor.closest('div[role="dialog"]');
        if (activeDialog) {
          const dialogBtns = activeDialog.querySelectorAll('div[role="button"]');
          for (const b of dialogBtns) {
            const bLabel = b.getAttribute('aria-label') || '';
            const bText = b.textContent.trim();
            if (bLabel === 'Đăng' || bLabel === 'Post' || bText === 'Đăng' || bText === 'Post') {
              finalPostBtn = b;
              break;
            }
          }
        }

        if (!finalPostBtn) {
          const btns = document.querySelectorAll('div[role="button"]');
          for (const b of btns) {
            const bLabel = b.getAttribute('aria-label') || '';
            const bText = b.textContent.trim();
            if (bLabel === 'Đăng' || bLabel === 'Post' || bText === 'Đăng' || bText === 'Post') {
              if (b.offsetWidth < 100) continue; 
              finalPostBtn = b;
              break;
            }
          }
        }

        if (!finalPostBtn) throw new Error('Could not find post button');
        
        await sleep(2000);
        finalPostBtn.click();
        
        await sleep(5000);
        sendResponse({ success: true });
      } catch (err) {
        sendResponse({ success: false, error: err.message });
      }
    };

    post();
    return true;
  }
  
  return true;
});