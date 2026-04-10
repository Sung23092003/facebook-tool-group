document.addEventListener('DOMContentLoaded', function() {
  console.log('Scanner loaded');
  
  const uploadArea = document.getElementById('uploadArea');
  const fileInput = document.getElementById('fileInput');
  const filename = document.getElementById('filename');
  const lineCount = document.getElementById('lineCount');
  const btnRemove = document.getElementById('btnRemove');
  const previewSection = document.getElementById('previewSection');
  const previewContent = document.getElementById('previewContent');

  const autoJoin = document.getElementById('autoJoin');
  const delayTime = document.getElementById('delayTime');
  const maxGroups = document.getElementById('maxGroups');

  const btnStartScan = document.getElementById('btnStartScan');
  const btnStopScan = document.getElementById('btnStopScan');
  const btnClearData = document.getElementById('btnClearData');

  const totalGroupsEl = document.getElementById('totalGroups');
  const joinedCountEl = document.getElementById('joinedCount');
  const pendingCountEl = document.getElementById('pendingCount');
  const errorCountEl = document.getElementById('errorCount');
  const progressBar = document.getElementById('progressBar');
  const progressText = document.getElementById('progressText');
  const logContainer = document.getElementById('logContainer');

  let groups = [];
  let isScanning = false;
  let currentIndex = 0;
  let joinedCount = 0;
  let errorCount = 0;
  let currentTabId = null;
  let isSearchMode = false;

  function addLog(msg, type) {
    const time = new Date().toLocaleTimeString('vi-VN');
    const entry = document.createElement('div');
    entry.className = 'log-entry ' + (type || 'info');
    entry.innerHTML = '<span class="timestamp">[' + time + ']</span> ' + msg;
    logContainer.appendChild(entry);
    logContainer.scrollTop = logContainer.scrollHeight;
  }

  function updateStats() {
    totalGroupsEl.textContent = groups.length;
    joinedCountEl.textContent = joinedCount;
    pendingCountEl.textContent = Math.max(0, groups.length - currentIndex);
    errorCountEl.textContent = errorCount;
    var progress = groups.length > 0 ? (currentIndex / groups.length) * 100 : 0;
    progressBar.style.width = progress + '%';
    
    if (currentIndex >= groups.length && groups.length > 0) {
      progressText.textContent = 'Hoàn thành ' + groups.length + '/' + groups.length;
      progressBar.style.width = '100%';
    } else if (isScanning) {
      progressText.textContent = 'Đang xử lý ' + (currentIndex + 1) + '/' + groups.length;
    } else {
      progressText.textContent = currentIndex > 0 ? 'Đã dừng ở ' + currentIndex + '/' + groups.length : 'Chưa bắt đầu';
    }
  }

  uploadArea.addEventListener('click', function() { fileInput.click(); });
  
  uploadArea.addEventListener('dragover', function(e) { e.preventDefault(); uploadArea.classList.add('dragover'); });
  uploadArea.addEventListener('dragleave', function() { uploadArea.classList.remove('dragover'); });
  uploadArea.addEventListener('drop', function(e) {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) handleFile(e.dataTransfer.files[0]);
  });

  fileInput.addEventListener('change', function(e) {
    if (e.target.files.length > 0) handleFile(e.target.files[0]);
  });

  function handleFile(file) {
    addLog('Đang đọc file: ' + file.name, 'info');
    
    var reader = new FileReader();
    reader.onerror = function() { addLog('Lỗi đọc file', 'error'); };
    reader.onload = function(e) {
      var content = e.target.result;
      var rawLines = content.split('\n');
      
      var keywords = [];
      var directLinks = [];
      
      for (var i = 0; i < rawLines.length; i++) {
        var line = rawLines[i].trim();
        if (line.length === 0) continue;
        
        // Check if it's a direct group link
        if (line.indexOf('facebook.com/groups/') > -1) {
          var match = line.match(/facebook\.com\/groups\/([a-zA-Z0-9._-]+)/);
          if (match && match[1]) {
            directLinks.push({ id: match[1], url: 'https://www.facebook.com/groups/' + match[1] });
          }
        } else {
          // It's a keyword
          keywords.push(line);
        }
      }
      
      if (keywords.length > 0) {
        isSearchMode = true;
        groups = keywords;
        addLog('Nhận diện ' + keywords.length + ' từ khóa tìm kiếm: ' + keywords.join(', '), 'info');
        addLog('Nhận diện ' + directLinks.length + ' link group trực tiếp', 'info');
      } else {
        isSearchMode = false;
        groups = directLinks;
        addLog('Nhận diện ' + groups.length + ' link group', 'info');
      }
      
      filename.textContent = file.name;
      lineCount.textContent = (isSearchMode ? groups.length + ' từ khóa' : groups.length + ' groups');
      document.getElementById('fileInfo').style.display = 'flex';
      
      if (isSearchMode) {
        previewContent.value = 'Tìm kiếm: ' + groups.join(', ');
      } else {
        previewContent.value = groups.map(function(g) { return g.url; }).join('\n');
      }
      previewSection.style.display = 'block';
      updateStats();
      addLog('Đã tải dữ liệu thành công', 'success');
    };
    reader.readAsText(file);
  }

  btnRemove.addEventListener('click', function() {
    groups = [];
    isSearchMode = false;
    fileInput.value = '';
    document.getElementById('fileInfo').style.display = 'none';
    previewSection.style.display = 'none';
    updateStats();
    addLog('Đã xóa file', 'info');
  });

  btnStartScan.addEventListener('click', startScan);
  btnStopScan.addEventListener('click', stopScan);
  btnClearData.addEventListener('click', clearData);

  async function startScan() {
    if (groups.length === 0) {
      addLog('Chưa có dữ liệu. Vui lòng upload file trước', 'error');
      return;
    }
    
    isScanning = true;
    currentIndex = 0;
    joinedCount = 0;
    errorCount = 0;
    btnStartScan.disabled = true;
    btnStopScan.disabled = false;
    updateStats();
    
    if (isSearchMode) {
      // Search mode - search each keyword and join groups
      addLog('Chế độ tìm kiếm: sẽ tìm kiếm từng từ khóa trên Facebook', 'info');
      await processNextKeyword();
    } else {
      // Direct link mode
      addLog('Bắt đầu xử lý các group từ file', 'info');
      if (autoJoin.checked) processNextGroup();
    }
  }

  async function processNextKeyword() {
    if (!isScanning || currentIndex >= groups.length) {
      isScanning = false;
      btnStartScan.disabled = false;
      btnStopScan.disabled = true;
      updateStats();
      addLog('Hoàn thành! Đã join ' + joinedCount + ' groups', 'success');
      return;
    }

    var keyword = groups[currentIndex];
    updateStats();
    addLog('Đang tìm kiếm: "' + keyword + '"', 'info');
    
    var searchUrl = 'https://www.facebook.com/groups/search/groups_home/?q=' + encodeURIComponent(keyword);
    
    try {
      // Create tab and inject script manually
      // Create tab in background to not interrupt user
      var tab = await chrome.tabs.create({ url: searchUrl, active: false });
      currentTabId = tab.id;
      addLog('Đã mở trang tìm kiếm (chạy ngầm): ' + keyword, 'info');
      addLog('Đợi 5 giây để trang tải trong nền...', 'info');
      
      // Wait longer for background tab to load
      await new Promise(resolve => setTimeout(resolve, 5000));
      
      // Inject content script manually
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });
      addLog('Đã inject script', 'info');
      
      // Wait a bit more for script to initialize
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Try to auto-join and scroll from search results
      try {
        addLog('Đang tìm và tự động click Tham gia, kết hợp cuộn trang...', 'info');
        var result = await chrome.tabs.sendMessage(tab.id, { action: 'autoJoinOnSearch' });
        
        if (result && result.success) {
          addLog('Đã click Tham gia ' + result.joinedCount + ' groups từ kết quả tìm kiếm', 'success');
          joinedCount += result.joinedCount;
        } else {
          addLog('Không tìm thấy groups để tham gia cho: ' + keyword, 'warning');
        }
      } catch (scrapeErr) {
        addLog('Lỗi quét: ' + scrapeErr.message, 'warning');
      }
      
      // Close search tab
      chrome.tabs.remove(tab.id);
      
    } catch (err) {
      errorCount++;
      addLog('Lỗi: ' + err.message, 'error');
    }
    
    currentIndex++;
    if (isScanning) {
      var nextDelay = parseInt(delayTime.value) * 1000 * 2;
      setTimeout(processNextKeyword, nextDelay);
    }
  }

  function stopScan() {
    isScanning = false;
    btnStartScan.disabled = false;
    btnStopScan.disabled = true;
    addLog('Đã dừng quét', 'warning');
  }

  function clearData() {
    groups = [];
    isSearchMode = false;
    currentIndex = 0;
    joinedCount = 0;
    errorCount = 0;
    currentTabId = null;
    fileInput.value = '';
    document.getElementById('fileInfo').style.display = 'none';
    previewSection.style.display = 'none';
    updateStats();
    logContainer.innerHTML = '';
    addLog('Đã xóa tất cả dữ liệu', 'info');
  }

  function processNextGroup() {
    if (!isScanning || currentIndex >= groups.length) {
      isScanning = false;
      btnStartScan.disabled = false;
      btnStopScan.disabled = true;
      updateStats();
      addLog('Hoàn thành! Đã join ' + joinedCount + ' groups', 'success');
      return;
    }

    var group = groups[currentIndex];
    updateStats();
    addLog('Đang xử lý: ' + group.id, 'info');

    chrome.tabs.create({ url: group.url, active: false }).then(function() {
      joinedCount++;
      addLog('Đã mở group: ' + group.id, 'success');
    }).catch(function(err) {
      errorCount++;
      addLog('Lỗi: ' + err.message, 'error');
    });

    currentIndex++;
    setTimeout(processNextGroup, parseInt(delayTime.value) * 1000);
  }

  addLog('Sẵn sàng - upload file txt chứa từ khóa hoặc link group', 'info');
});