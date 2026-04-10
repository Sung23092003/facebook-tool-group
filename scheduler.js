document.addEventListener('DOMContentLoaded', () => {
  const fileInput = document.getElementById('fileInput');
  const uploadArea = document.getElementById('uploadArea');
  const fileInfo = document.getElementById('fileInfo');
  const filename = document.getElementById('filename');
  const lineCount = document.getElementById('lineCount');
  const btnRemove = document.getElementById('btnRemove');
  const previewSection = document.getElementById('previewSection');
  const previewContent = document.getElementById('previewContent');

  const scheduleMode = document.getElementById('scheduleMode');
  const postDate = document.getElementById('postDate');
  const postTime = document.getElementById('postTime');
  const intervalMinutes = document.getElementById('intervalMinutes');
  const singleTimeGroup = document.getElementById('singleTimeGroup');
  const timeGroup = document.getElementById('timeGroup');
  const intervalGroup = document.getElementById('intervalGroup');

  const groupList = document.getElementById('groupList');
  const btnSelectAll = document.getElementById('btnSelectAll');
  const btnDeselectAll = document.getElementById('btnDeselectAll');

  const btnStartSchedule = document.getElementById('btnStartSchedule');
  const btnCancelSchedule = document.getElementById('btnCancelSchedule');
  const btnClearSchedule = document.getElementById('btnClearSchedule');

  const postCountEl = document.getElementById('postCount');
  const selectedGroupCountEl = document.getElementById('selectedGroupCount');
  const postedCountEl = document.getElementById('postedCount');
  const pendingPostCountEl = document.getElementById('pendingPostCount');
  const timelineList = document.getElementById('timelineList');
  const logContainer = document.getElementById('logContainer');

  const scanUploadArea = document.getElementById('scanUploadArea');
  const keywordFileInput = document.getElementById('keywordFileInput');
  const keywordFileInfo = document.getElementById('keywordFileInfo');
  const keywordFilename = document.getElementById('keywordFilename');
  const btnRemoveKeyword = document.getElementById('btnRemoveKeyword');
  const btnScanGroup = document.getElementById('btnScanGroup');

  const btnClearGroups = document.getElementById('btnClearGroups');

  const imageUploadArea = document.getElementById('imageUploadArea');
  const imageInput = document.getElementById('imageInput');
  const imagePreviewList = document.getElementById('imagePreviewList');
  
  let posts = [];
  let schedules = [];
  let keywords = [];
  let selectedImages = []; // Stores base64 data strings
  
  const selectedGroups = new Set();
  let isScheduled = false;
  let postedCount = 0;

  postDate.valueAsDate = new Date();

  // File Upload Listeners
  if (uploadArea && fileInput) {
    uploadArea.addEventListener('click', (e) => {
      e.stopPropagation();
      fileInput.click();
    });
  }

  if (scanUploadArea && keywordFileInput) {
    scanUploadArea.addEventListener('click', (e) => {
      e.stopPropagation();
      keywordFileInput.click();
    });
  }

  if (imageUploadArea && imageInput) {
    imageUploadArea.addEventListener('click', () => imageInput.click());
    
    imageInput.addEventListener('change', (e) => {
      if (e.target.files.length > 0) {
        handleImageFiles(e.target.files);
      }
    });
  }

  function handleImageFiles(files) {
    Array.from(files).forEach(file => {
      if (!file.type.startsWith('image/')) return;
      
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64 = e.target.result;
        selectedImages.push(base64);
        renderImagePreviews();
      };
      reader.readAsDataURL(file);
    });
  }

  function renderImagePreviews() {
    imagePreviewList.innerHTML = '';
    selectedImages.forEach((src, index) => {
      const item = document.createElement('div');
      item.className = 'image-preview-item';
      item.innerHTML = `
        <img src="${src}" />
        <button class="remove-img" data-index="${index}">✕</button>
      `;
      imagePreviewList.appendChild(item);
    });

    document.querySelectorAll('.remove-img').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const index = parseInt(e.target.getAttribute('data-index'));
        selectedImages.splice(index, 1);
        renderImagePreviews();
      });
    });
  }
  
  if (uploadArea) {
    uploadArea.addEventListener('dragover', (e) => {
      e.preventDefault();
      uploadArea.classList.add('dragover');
    });
    
    uploadArea.addEventListener('dragleave', () => {
      uploadArea.classList.remove('dragover');
    });
    
    uploadArea.addEventListener('drop', (e) => {
      e.preventDefault();
      uploadArea.classList.remove('dragover');
      const files = e.dataTransfer.files;
      if (files.length > 0 && files[0].name.endsWith('.txt')) {
        handleFile(files[0]);
      } else {
        addLog('Vui lòng chọn file .txt', 'error');
      }
    });
  }

  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleFile(e.target.files[0]);
    }
  });

  function handleFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target.result;
      
      // Regex to find content inside quotes following "Nội dung" (case and accent insensitive)
      // Matches: Nội dung: "..." or Noi dung 1: "..." etc.
      const regex = /(?:Nội dung|Noi dung|NOI DUNG|NỘI DUNG)\s*\d*\s*:\s*"([\s\S]*?)"/gi;
      let match;
      posts = [];
      
      while ((match = regex.exec(content)) !== null) {
        if (match[1]) posts.push(match[1].trim());
      }

      // If no matches found with the specific label, fallback to old newline behavior
      if (posts.length === 0) {
        posts = content.split('\n\n')
          .map(post => post.trim())
          .filter(post => post.length > 0);
      }
      
      filename.textContent = file.name;
      lineCount.textContent = `${posts.length} bài viết`;
      fileInfo.style.display = 'flex';
      
      previewContent.value = posts.join('\n\n---\n\n');
      previewSection.style.display = 'block';
      
      updateStats();
      addLog(`Đã tải ${posts.length} bài viết từ file`, 'success');
    };
    reader.readAsText(file);
  }

  btnRemove.addEventListener('click', () => {
    posts = [];
    fileInput.value = '';
    fileInfo.style.display = 'none';
    previewSection.style.display = 'none';
    updateStats();
    addLog('Đã xóa file', 'info');
  });

  scheduleMode.addEventListener('change', () => {
    const mode = scheduleMode.value;
    singleTimeGroup.style.display = mode === 'once' ? 'block' : 'none';
    timeGroup.style.display = mode === 'interval' ? 'block' : 'block';
    intervalGroup.style.display = mode === 'interval' ? 'block' : 'none';
  });

  // Default layout for single interval-only mode
  scheduleMode.dispatchEvent(new Event('change'));

  scanUploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    scanUploadArea.classList.add('dragover');
  });
  
  scanUploadArea.addEventListener('dragleave', () => {
    scanUploadArea.classList.remove('dragover');
  });
  
  scanUploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    scanUploadArea.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) {
      handleKeywordFile(e.dataTransfer.files[0]);
    }
  });

  keywordFileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleKeywordFile(e.target.files[0]);
    }
  });

  function handleKeywordFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      keywords = e.target.result.split('\n')
        .map(k => k.trim())
        .filter(k => k.length > 0);
      
      keywordFilename.textContent = file.name;
      keywordFileInfo.style.display = 'flex';
      addLog(`Đã tải ${keywords.length} từ khóa để quét group`, 'info');
    };
    reader.readAsText(file);
  }

  btnRemoveKeyword.addEventListener('click', () => {
    keywords = [];
    keywordFileInput.value = '';
    keywordFileInfo.style.display = 'none';
    addLog('Đã xóa file từ khóa', 'info');
  });

  btnClearGroups.addEventListener('click', () => {
    if (confirm('Bạn có chắc chắn muốn xóa toàn bộ danh sách group?')) {
      chrome.storage.local.set({ groups: [] }, () => {
        selectedGroups.clear();
        loadGroups();
        updateStats();
        addLog('Đã xóa toàn bộ group đã lưu', 'warning');
      });
    }
  });

  btnScanGroup.addEventListener('click', startScanGroups);

  async function startScanGroups() {
    btnScanGroup.disabled = true;
    addLog('Bắt đầu quét group...', 'info');
    
    let allScannedGroups = [];
    const seenIds = new Set();

    if (keywords.length === 0) {
      // Default mode: Joined groups
      const url = 'https://www.facebook.com/groups/joins/?nav_source=tab&ordering=viewer_added';
      const results = await scanUrl(url, 'scrapePersonalGroups');
      allScannedGroups = results;
    } else {
      // Keyword mode
      for (const keyword of keywords) {
        addLog(`Đang quét cho từ khóa: ${keyword}...`, 'info');
        const searchUrl = `https://www.facebook.com/groups/search/groups?q=${encodeURIComponent(keyword)}&filters=eyJteV9ncm91cHM6MCI6IntcIm5hbWVcIjpcIm15X2dyb3Vwc1wiLFwiYXJnc1wiOlwiXCJ9In0%3D`;
        const results = await scanUrl(searchUrl, 'scrapeSearchGroups');
        
        results.forEach(g => {
          if (!seenIds.has(g.id)) {
            seenIds.add(g.id);
            allScannedGroups.push(g);
          }
        });
      }
    }

    // Save to local storage
    chrome.storage.local.set({ groups: allScannedGroups }, () => {
      addLog(`Đã quét xong. Tìm thấy ${allScannedGroups.length} groups. Dữ liệu được lưu trong Storage của Chrome.`, 'success');
      loadGroups(true); // Load and select all
      btnScanGroup.disabled = false;
    });
  }

  async function scanUrl(url, action) {
    try {
      // Focus the new tab as requested
      const tab = await chrome.tabs.create({ url, active: true });
      
      // Wait for page to load initial items
      await new Promise(r => setTimeout(r, 6000));
      
      const response = await chrome.tabs.sendMessage(tab.id, { action });
      // We keep the tab open for a moment so user can see it, then close
      setTimeout(() => chrome.tabs.remove(tab.id), 1000);
      return response.groups || [];
    } catch (err) {
      addLog(`Lỗi khi quét ${url}: ${err.message}`, 'error');
      return [];
    }
  }

  function deleteGroup(groupId) {
    chrome.storage.local.get(['groups'], (result) => {
      let groups = result.groups || [];
      groups = groups.filter(g => g.id !== groupId);
      chrome.storage.local.set({ groups }, () => {
        selectedGroups.delete(groupId);
        loadGroups();
        updateStats();
        addLog(`Đã xóa group ${groupId}`, 'info');
      });
    });
  }

  loadGroups();
  
  btnSelectAll.addEventListener('click', () => {
    document.querySelectorAll('.group-checkbox').forEach(cb => {
      cb.checked = true;
      selectedGroups.add(cb.value);
    });
    updateStats();
    addLog('Đã chọn tất cả groups', 'info');
  });

  btnDeselectAll.addEventListener('click', () => {
    document.querySelectorAll('.group-checkbox').forEach(cb => cb.checked = false);
    selectedGroups.clear();
    updateStats();
    addLog('Đã bỏ chọn tất cả groups', 'info');
  });

  btnStartSchedule.addEventListener('click', startSchedule);
  btnCancelSchedule.addEventListener('click', cancelSchedule);
  btnClearSchedule.addEventListener('click', clearSchedule);

  function loadGroups(selectAll = false) {
    chrome.storage.local.get(['groups'], (result) => {
      const groups = result.groups || [];
      if (groups.length === 0) {
        groupList.innerHTML = '<p class="empty-message">Chưa có group nào. Vui lòng quét group trước.</p>';
        return;
      }

      groupList.innerHTML = groups.map(group => `
        <div class="group-item" style="display: flex; justify-content: space-between; align-items: center; padding: 5px; border-bottom: 1px solid #eee;">
          <div style="display: flex; align-items: center; gap: 5px;">
            <input type="checkbox" class="group-checkbox" value="${group.id}" id="group_${group.id}" ${selectAll ? 'checked' : ''}>
            <label for="group_${group.id}">${group.name || group.id}</label>
          </div>
          <button class="btn-delete-small" data-id="${group.id}" style="background: none; border: none; color: #ff4d4f; cursor: pointer; padding: 5px;">✕</button>
        </div>
      `).join('');

      if (selectAll) {
        selectedGroups.clear();
        groups.forEach(g => selectedGroups.add(g.id));
        updateStats();
      }

      document.querySelectorAll('.group-checkbox').forEach(cb => {
        cb.addEventListener('change', () => {
          if (cb.checked) {
            selectedGroups.add(cb.value);
          } else {
            selectedGroups.delete(cb.value);
          }
          updateStats();
        });
      });

      document.querySelectorAll('.btn-delete-small').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          const id = btn.getAttribute('data-id');
          deleteGroup(id);
        });
      });
    });
  }

  function startSchedule() {
    if (posts.length === 0) {
      addLog('Vui lòng upload nội dung bài viết trước', 'error');
      return;
    }

    if (selectedGroups.size === 0) {
      addLog('Vui lòng chọn ít nhất một group', 'error');
      return;
    }

    isScheduled = true;
    btnStartSchedule.disabled = true;
    btnCancelSchedule.disabled = false;

    const mode = scheduleMode.value;
    schedules = [];

    if (mode === 'once' || mode === 'interval') {
      const date = postDate.value;
      const time = postTime.value;
      const startDateTime = new Date(`${date}T${time}`);
      let currentStartTime = startDateTime.getTime();
      const interval = mode === 'interval' ? parseInt(intervalMinutes.value) * 60 * 1000 : 0;

      // For each post in the file, schedule it for ALL selected groups
      const groupArray = Array.from(selectedGroups);
      posts.forEach((post, postIdx) => {
        groupArray.forEach((groupId, groupIdx) => {
          // Calculate time so it distributes with intervals
          const totalIndex = postIdx * groupArray.length + groupIdx;
          schedules.push({
            post: post,
            groups: [groupId],
            images: [...selectedImages],
            scheduledTime: currentStartTime + (totalIndex * interval),
            status: 'pending',
            postIndex: postIdx
          });
        });
      });
    }

    renderTimeline();
    addLog(`Đã lên lịch ${schedules.length} bài đăng`, 'success');

    startPosting();
  }

  function startPosting() {
    const checkAndPost = async () => {
      if (!isScheduled) return;

      const now = Date.now();
      
      // Check if any post is currently being processed
      const isCurrentlyProcessing = schedules.some(s => s.status === 'processing');
      
      if (!isCurrentlyProcessing) {
        // Pick the oldest pending item that is due
        const nextTask = schedules
          .filter(s => s.status === 'pending' && s.scheduledTime <= now)
          .sort((a, b) => a.scheduledTime - b.scheduledTime)[0];

        if (nextTask) {
          nextTask.status = 'processing';
          updateStats();
          renderTimeline();
          await postToGroup(nextTask);
        }
      }

      updateStats();

      // Continue checking
      if (schedules.some(s => s.status === 'pending' || s.status === 'processing')) {
        setTimeout(checkAndPost, 3000); 
      } else {
        if (isScheduled) {
          addLog('Đã hoàn thành tất cả bài đăng!', 'success');
          btnStartSchedule.disabled = false;
          btnCancelSchedule.disabled = true;
        }
      }
    };

    checkAndPost();
  }

  async function postToGroup(schedule) {
    addLog(`Đang chuẩn bị đăng bài lên group ${schedule.groups[0]}...`, 'info');

    try {
      // 1. Open and focus the tab
      const tab = await chrome.tabs.create({
        url: `https://www.facebook.com/groups/${schedule.groups[0]}`,
        active: true
      });

      // 2. Wait for page to load
      addLog('Đang nạp trang group...', 'info');
      await new Promise(r => setTimeout(r, 7000));

      // 4. Send message to post content (content.js is auto-injected by manifest)
      addLog('Bắt đầu tự động nhập nội dung và đăng bài...', 'info');
      const response = await chrome.tabs.sendMessage(tab.id, { 
        action: 'postContentToGroup',
        content: schedule.post,
        images: schedule.images
      });

      if (response && response.success) {
        schedule.status = 'posted';
        postedCount++;
        addLog(`Đã đăng bài thành công lên group ${schedule.groups[0]}`, 'success');
        // Close tab after success
        setTimeout(() => chrome.tabs.remove(tab.id), 2000);
      } else {
        throw new Error(response ? response.error : 'Không nhận được phản hồi từ content script');
      }
      
      renderTimeline();
    } catch (err) {
      schedule.status = 'failed';
      addLog(`Lỗi khi đăng bài lên group ${schedule.groups[0]}: ${err.message}`, 'error');
      renderTimeline();
      // Also close tab on failure to clean up
      if (tab) chrome.tabs.remove(tab.id);
    }
  }

  function cancelSchedule() {
    isScheduled = false;
    schedules.forEach(s => {
      if (s.status === 'pending') s.status = 'cancelled';
      if (s.status === 'processing') s.status = 'cancelled'; // Also cancel processing ones if possible
    });
    btnStartSchedule.disabled = false;
    btnCancelSchedule.disabled = true;
    renderTimeline();
    addLog('Đã hủy lịch đăng', 'warning');
  }

  function clearSchedule() {
    posts = [];
    schedules = [];
    selectedImages = [];
    renderImagePreviews();
    selectedGroups.clear();
    postedCount = 0;
    fileInput.value = '';
    fileInfo.style.display = 'none';
    previewSection.style.display = 'none';
    document.querySelectorAll('.group-checkbox').forEach(cb => cb.checked = false);
    updateStats();
    timelineList.innerHTML = '';
    addLog('Đã xóa lịch đăng', 'info');
  }

  function renderTimeline() {
    const sorted = [...schedules].sort((a, b) => a.scheduledTime - b.scheduledTime);
    
    timelineList.innerHTML = sorted.map(s => {
      const time = new Date(s.scheduledTime).toLocaleString('vi-VN');
      const content = s.post.substring(0, 50) + (s.post.length > 50 ? '...' : '');
      let statusText = s.status;
      if (s.status === 'pending') statusText = 'Chờ đăng';
      if (s.status === 'processing') statusText = 'Đang xử lý';
      if (s.status === 'posted') statusText = 'Đã đăng';
      if (s.status === 'failed') statusText = 'Lỗi';

      return `
        <div class="timeline-item">
          <span class="time">${time}</span>
          <span class="content">${content}</span>
          <span class="status ${s.status}">${statusText}</span>
        </div>
      `;
    }).join('');
  }

  function updateStats() {
    postCountEl.textContent = posts.length;
    selectedGroupCountEl.textContent = selectedGroups.size;
    postedCountEl.textContent = postedCount;
    pendingPostCountEl.textContent = schedules.filter(s => s.status === 'pending').length;
  }

  function addLog(message, type = 'info') {
    const time = new Date().toLocaleTimeString('vi-VN');
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    entry.innerHTML = `<span class="timestamp">[${time}]</span> ${message}`;
    logContainer.appendChild(entry);
    logContainer.scrollTop = logContainer.scrollHeight;
  }
});