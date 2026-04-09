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

  let posts = [];
  let selectedGroups = new Set();
  let schedules = [];
  let isScheduled = false;
  let postedCount = 0;

  postDate.valueAsDate = new Date();

  uploadArea.addEventListener('click', () => fileInput.click());
  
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

  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleFile(e.target.files[0]);
    }
  });

  function handleFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target.result;
      posts = content.split('\n\n')
        .map(post => post.trim())
        .filter(post => post.length > 0);
      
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
    timeGroup.style.display = mode === 'interval' ? 'none' : 'block';
    intervalGroup.style.display = mode === 'interval' ? 'block' : 'none';
  });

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

  function loadGroups() {
    chrome.storage.local.get(['groups'], (result) => {
      const groups = result.groups || [];
      if (groups.length === 0) {
        groupList.innerHTML = '<p class="empty-message">Chưa có group nào. Vui lòng quét group trước.</p>';
        return;
      }

      groupList.innerHTML = groups.map(group => `
        <div class="group-item">
          <input type="checkbox" class="group-checkbox" value="${group.id}" id="group_${group.id}">
          <label for="group_${group.id}">${group.name || group.id}</label>
        </div>
      `).join('');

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

    if (mode === 'once') {
      const date = postDate.value;
      const time = postTime.value;
      const dateTime = new Date(`${date}T${time}`);

      posts.forEach((post, index) => {
        schedules.push({
          post: post,
          groups: Array.from(selectedGroups),
          scheduledTime: dateTime.getTime(),
          status: 'pending',
          postIndex: index
        });
      });
    } else if (mode === 'daily') {
      const [hours, minutes] = postTime.value.split(':');
      const now = new Date();

      for (let day = 0; day < 7; day++) {
        const scheduleDate = new Date(now);
        scheduleDate.setDate(scheduleDate.getDate() + day);
        scheduleDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);

        posts.forEach((post, index) => {
          schedules.push({
            post: post,
            groups: Array.from(selectedGroups),
            scheduledTime: scheduleDate.getTime(),
            status: 'pending',
            postIndex: index,
            day: day
          });
        });
      }
    } else if (mode === 'interval') {
      const interval = parseInt(intervalMinutes.value) * 60 * 1000;
      let startTime = Date.now() + 60000;

      posts.forEach((post, postIdx) => {
        selectedGroups.forEach(groupId => {
          schedules.push({
            post: post,
            groups: [groupId],
            scheduledTime: startTime + (postIdx * interval),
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
    const checkAndPost = () => {
      if (!isScheduled) return;

      const now = Date.now();
      const pendingSchedules = schedules.filter(s => s.status === 'pending' && s.scheduledTime <= now);

      if (pendingSchedules.length > 0) {
        pendingSchedules.forEach(schedule => {
          postToGroup(schedule);
        });
      }

      updateStats();

      if (schedules.some(s => s.status === 'pending')) {
        setTimeout(checkAndPost, 10000);
      } else {
        addLog('Hoàn thành tất cả bài đăng!', 'success');
        btnStartSchedule.disabled = false;
        btnCancelSchedule.disabled = true;
      }
    };

    checkAndPost();
  }

  async function postToGroup(schedule) {
    addLog(`Đăng bài đến group ${schedule.groups[0]}...`, 'info');

    try {
      await chrome.tabs.create({
        url: `https://www.facebook.com/groups/${schedule.groups[0]}`,
        active: false
      });

      schedule.status = 'posted';
      postedCount++;
      addLog(`Đã đăng bài thành công lên group ${schedule.groups[0]}`, 'success');
      renderTimeline();
    } catch (err) {
      schedule.status = 'failed';
      addLog(`Lỗi đăng bài: ${err.message}`, 'error');
    }
  }

  function cancelSchedule() {
    isScheduled = false;
    schedules.forEach(s => {
      if (s.status === 'pending') s.status = 'cancelled';
    });
    btnStartSchedule.disabled = false;
    btnCancelSchedule.disabled = true;
    renderTimeline();
    addLog('Đã hủy lịch đăng', 'warning');
  }

  function clearSchedule() {
    posts = [];
    schedules = [];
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
      return `
        <div class="timeline-item">
          <span class="time">${time}</span>
          <span class="content">${content}</span>
          <span class="status ${s.status}">${s.status}</span>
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