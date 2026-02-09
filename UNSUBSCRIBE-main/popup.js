function showStatus(message, type) {
  const status = document.getElementById('status');
  status.textContent = message;
  status.className = type;
  status.style.display = 'block';
}

document.getElementById('manual').addEventListener('click', async () => {
  showStatus('Injecting manual selector...', 'info');
  
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  
  if (!tab.url.includes('youtube.com')) {
    showStatus('Please open YouTube first!', 'error');
    return;
  }

  chrome.scripting.executeScript({
    target: { tabId: tab.id },
    function: manualUnsubscribe
  });
  
  showStatus('Manual mode activated! Check the YouTube page.', 'success');
});

document.getElementById('unsubAll').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  
  if (!tab.url.includes('youtube.com/feed/channels')) {
    showStatus('Please go to youtube.com/feed/channels first!', 'error');
    return;
  }

  chrome.scripting.executeScript({
    target: { tabId: tab.id },
    function: unsubscribeAll
  });
  
  showStatus('Unsubscribing started! Check the page.', 'success');
  setTimeout(() => window.close(), 1000);
});

function manualUnsubscribe() {
  const existing = document.getElementById('unsub-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'unsub-overlay';
  overlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0,0,0,0.85);
    z-index: 9999;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 20px;
    overflow-y: auto;
  `;

  const panel = document.createElement('div');
  panel.style.cssText = `
    background: white;
    border-radius: 8px;
    padding: 24px;
    max-width: 600px;
    width: 100%;
    max-height: 80vh;
    overflow-y: auto;
  `;

  const title = document.createElement('h2');
  title.textContent = 'Select Channels to Unsubscribe';
  title.style.marginTop = '0';

  const buttonContainer = document.createElement('div');
  buttonContainer.style.cssText = 'margin: 16px 0; display: flex; gap: 10px;';

  const unsubButton = document.createElement('button');
  unsubButton.textContent = 'Unsubscribe Selected';
  unsubButton.style.cssText = `
    padding: 10px 20px;
    background: #ff0000;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-weight: bold;
  `;

  const closeButton = document.createElement('button');
  closeButton.textContent = 'Close';
  closeButton.style.cssText = `
    padding: 10px 20px;
    background: #ccc;
    color: black;
    border: none;
    border-radius: 4px;
    cursor: pointer;
  `;

  const channelList = document.createElement('div');

  const buttons = Array.from(document.querySelectorAll('button[aria-label^="Unsubscribe from"]'));
  
  if (buttons.length === 0) {
    channelList.innerHTML = '<p>No channels found. Make sure you\'re on youtube.com/feed/channels</p>';
  } else {
    buttons.forEach((btn, idx) => {
      const channelName = btn.getAttribute('aria-label').replace('Unsubscribe from ', '');
      
      const item = document.createElement('div');
      item.style.cssText = 'padding: 10px; border-bottom: 1px solid #eee; display: flex; align-items: center;';
      
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.id = `ch-${idx}`;
      checkbox.dataset.button = idx;
      checkbox.style.marginRight = '10px';
      
      const label = document.createElement('label');
      label.htmlFor = `ch-${idx}`;
      label.textContent = channelName;
      label.style.cursor = 'pointer';
      
      item.appendChild(checkbox);
      item.appendChild(label);
      channelList.appendChild(item);
    });
  }

  closeButton.onclick = () => overlay.remove();
  
  unsubButton.onclick = async () => {
    const selected = Array.from(document.querySelectorAll('#unsub-overlay input[type="checkbox"]:checked'));
    const allButtons = Array.from(document.querySelectorAll('button[aria-label^="Unsubscribe from"]'));
    
    if (selected.length === 0) {
      alert('Please select at least one channel!');
      return;
    }
    
    // Update UI to show progress
    unsubButton.disabled = true;
    unsubButton.textContent = `Unsubscribing... (0/${selected.length})`;
    
    let completed = 0;
    for (const checkbox of selected) {
      const idx = parseInt(checkbox.dataset.button);
      const button = allButtons[idx];
      
      if (button) {
        button.click();
        await new Promise(r => setTimeout(r, 300));
        
        // Try multiple selectors for the confirmation button
        let confirmButton = document.querySelector('#confirm-button button[aria-label="Unsubscribe"]');
        if (!confirmButton) {
          confirmButton = document.querySelector('yt-confirm-dialog-renderer #confirm-button button');
        }
        if (!confirmButton) {
          confirmButton = document.querySelector('tp-yt-paper-dialog button[aria-label="Unsubscribe"]');
        }
        if (!confirmButton) {
          const buttons = Array.from(document.querySelectorAll('button'));
          confirmButton = buttons.find(btn => btn.textContent.trim() === 'Unsubscribe');
        }
        
        if (confirmButton) {
          confirmButton.click();
          completed++;
          unsubButton.textContent = `Unsubscribing... (${completed}/${selected.length})`;
          await new Promise(r => setTimeout(r, 400));
        }
      }
    }
    
    alert(`Unsubscribed from ${completed} channels!`);
    overlay.remove();
  };

  buttonContainer.appendChild(unsubButton);
  buttonContainer.appendChild(closeButton);
  panel.appendChild(title);
  panel.appendChild(buttonContainer);
  panel.appendChild(channelList);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);
}

function unsubscribeAll() {
  const buttons = document.querySelectorAll('button[aria-label^="Unsubscribe from"]');
  
  if (buttons.length === 0) {
    alert('No subscriptions found. Make sure you\'re on youtube.com/feed/channels');
    return;
  }

  const total = buttons.length;
  let count = 0;

  // Create progress overlay
  const overlay = document.createElement('div');
  overlay.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: rgba(0,0,0,0.9);
    color: white;
    padding: 20px;
    border-radius: 8px;
    z-index: 99999;
    font-family: Arial, sans-serif;
    min-width: 250px;
  `;
  overlay.innerHTML = `
    <h3 style="margin: 0 0 10px 0;">Unsubscribing...</h3>
    <div id="progress-text">0 / ${total}</div>
    <div style="margin-top: 10px; font-size: 12px; color: #aaa;">Running automatically...</div>
  `;
  document.body.appendChild(overlay);

  async function processButtons() {
    for (const button of buttons) {
      try {
        button.scrollIntoView({ behavior: 'smooth', block: 'center' });
        button.click();
        
        await new Promise(resolve => setTimeout(resolve, 300));
        
        // Try multiple selectors for the confirmation button
        let confirmButton = document.querySelector('#confirm-button button[aria-label="Unsubscribe"]');
        if (!confirmButton) {
          confirmButton = document.querySelector('yt-confirm-dialog-renderer #confirm-button button');
        }
        if (!confirmButton) {
          confirmButton = document.querySelector('tp-yt-paper-dialog button[aria-label="Unsubscribe"]');
        }
        if (!confirmButton) {
          // Find button with text "Unsubscribe"
          const buttons = Array.from(document.querySelectorAll('button'));
          confirmButton = buttons.find(btn => btn.textContent.trim() === 'Unsubscribe');
        }
        
        if (confirmButton) {
          confirmButton.click();
          count++;
          const progressEl = document.getElementById('progress-text');
          if (progressEl) {
            progressEl.textContent = `${count} / ${total}`;
          }
        }
        
        await new Promise(resolve => setTimeout(resolve, 400));
      } catch (error) {
        console.error('Error unsubscribing:', error);
      }
    }
    
    overlay.innerHTML = `
      <h3 style="margin: 0 0 10px 0; color: #4CAF50;">✓ Done!</h3>
      <div>Unsubscribed from ${count} channels</div>
      <button onclick="this.parentElement.remove()" style="margin-top: 10px; padding: 8px 16px; background: #4CAF50; color: white; border: none; border-radius: 4px; cursor: pointer;">Close</button>
    `;
  }

  processButtons();
}