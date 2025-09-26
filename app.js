document.addEventListener('DOMContentLoaded', () => {
    console.log('app.js loaded');

    const BACKEND_URL = 'https://8176a411aea2.ngrok-free.app';
    
    const chatbotMessages = document.getElementById('chatbot');
    const input = document.querySelector('.chatbot-input textarea');
    const sendBtn = document.querySelector('.chatbot-input #send');
    const attachIcon = document.getElementById('attach-icon');
    const fileMenu = document.getElementById('file-menu');
    const fileList = document.getElementById('file-list');
    const expandMenu = document.getElementById('expand-menu');
    const leftPanel = document.getElementById('left');
    const toggleButton = document.getElementById('toggle-button');
    const newChatButton = document.getElementById('new-chat-button');
    const chatList = document.getElementById('chat-list');
    const deleteChatIcon = document.getElementById('delete-chat-icon');
    const welcomeScreen = document.getElementById('sent');

    if (!chatbotMessages || !input || !sendBtn || !attachIcon || !fileMenu || !fileList || !expandMenu || !leftPanel || !toggleButton || !newChatButton || !chatList || !deleteChatIcon || !welcomeScreen) {
        console.error('Missing elements. Check HTML structure.');
        return;
    }


    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.pdf';
    fileInput.multiple = true;
    fileInput.style.display = 'none';
    document.body.appendChild(fileInput);

    let attachedFiles = [];
    let currentChatId = null;
    let isSending = false;

    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-theme');
        const icon = toggleButton.querySelector('i');
        if (icon) icon.classList.replace('ri-toggle-fill', 'ri-toggle-line');
    }

    loadAllChats();
    const storedChatId = localStorage.getItem('currentChatId');
    if (storedChatId) loadChat(storedChatId);
    else startNewChat();


    function startNewChat() {
        const now = Date.now();
        const chatId = `chat-${now}`;
        currentChatId = chatId;
        localStorage.setItem('currentChatId', chatId);
        chatbotMessages.innerHTML = '';
        attachedFiles = [];
        fileList.innerHTML = '';
        welcomeScreen.style.display = 'flex';
        loadAllChats();
    }

    function loadChat(chatId) {
        currentChatId = chatId;
        localStorage.setItem('currentChatId', chatId);
        const chatHistory = JSON.parse(localStorage.getItem(chatId)) || [];
        chatbotMessages.innerHTML = '';
        welcomeScreen.style.display = chatHistory.length > 0 ? 'none' : 'flex';

        chatHistory.forEach(message => {
            if (message.type === 'file-upload-message') appendFileMessage(message.name, message.dataUrl, false);
            else appendMessage(message.text, message.type, false);
        });

        const savedFiles = JSON.parse(localStorage.getItem(`files-${chatId}`)) || [];
        attachedFiles = savedFiles;
        updateFileList();
        highlightCurrentChat();
    }

    function loadAllChats() {
        chatList.innerHTML = '';
        const chatKeys = Object.keys(localStorage).filter(key => key.startsWith('chat-'));
        chatKeys.sort().reverse().forEach(key => {
            const chatHistory = JSON.parse(localStorage.getItem(key)) || [];
            if (chatHistory.length > 0) {
                const firstMessageText = (chatHistory[0].text || "").replace(/\[File Uploaded\]/g, 'File Uploaded');
                const listItem = document.createElement('li');
                listItem.textContent = firstMessageText.substring(0, 20) + '...';
                listItem.dataset.chatId = key;
                listItem.addEventListener('click', () => loadChat(key));
                chatList.appendChild(listItem);
            }
        });
        highlightCurrentChat();
    }

    function highlightCurrentChat() {
        const chatItems = document.querySelectorAll('#chat-list li');
        chatItems.forEach(item => item.classList.toggle('active-chat', item.dataset.chatId === currentChatId));
    }

    function createMessageElement(text, typeClass) {
        const messageContainer = document.createElement('div');
        messageContainer.classList.add('message', typeClass);
        const messageContent = document.createElement('div');
        messageContent.classList.add('message-content');
        messageContent.innerHTML = text.replace(/\n/g, '<br>');
        messageContainer.appendChild(messageContent);
        return messageContainer;
    }

    function appendMessage(text, typeClass, shouldSave = true) {
        const msg = createMessageElement(text, typeClass);
        chatbotMessages.appendChild(msg);

        if (shouldSave) {
            let chatHistory = JSON.parse(localStorage.getItem(currentChatId)) || [];
            chatHistory.push({ text, type: typeClass });
            localStorage.setItem(currentChatId, JSON.stringify(chatHistory));
        }

        setTimeout(() => { chatbotMessages.scrollTop = chatbotMessages.scrollHeight; }, 10);
        return msg;
    }

    function appendFileMessage(fileName, fileUrl, shouldSave = true) {
        const msgContainer = document.createElement('div');
        msgContainer.classList.add('message', 'file-upload-message');
        const messageContent = document.createElement('div');
        messageContent.classList.add('message-content');
        const safeUrl = fileUrl || '#';
        messageContent.innerHTML = `<i class="ri-file-line"></i> <a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${fileName}</a>`;
        msgContainer.appendChild(messageContent);
        chatbotMessages.appendChild(msgContainer);

        if (shouldSave) {
            let chatHistory = JSON.parse(localStorage.getItem(currentChatId)) || [];
            chatHistory.push({ name: fileName, dataUrl: fileUrl, type: 'file-upload-message' });
            localStorage.setItem(currentChatId, JSON.stringify(chatHistory));
        }

        setTimeout(() => { chatbotMessages.scrollTop = chatbotMessages.scrollHeight; }, 10);
    }

    function updateFileList() {
        fileList.innerHTML = '';
        attachedFiles.forEach(file => {
            const listItem = document.createElement('li');
            listItem.innerHTML = `<i class="ri-file-line"></i> <a href="${file.dataUrl}" target="_blank" rel="noopener noreferrer">${file.name}</a>`;
            fileList.appendChild(listItem);
        });
    }

    async function getBotReply(userText) {
        try {
            const res = await fetch(`https://8176a411aea2.ngrok-free.app/ask`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ question: userText, k: 3 })
            });

            if (!res.ok) {
                const txt = await res.text();
                throw new Error(`Server ${res.status}: ${txt}`);
            }

            const data = await res.json();
            return data.answer || " No reply from server.";
        } catch (err) {
            console.error('getBotReply error:', err);
            return ` Could not reach backend: ${err.message}`;
        }
    }

    async function sendMessage() {
        if (isSending) return;
        const message = input.value.trim();
        if (!message) return;

        isSending = true;
        welcomeScreen.style.display = 'none';
        appendMessage(message, 'user-message');
        input.value = '';
        input.focus();
        loadAllChats();

        const typingIndicator = createMessageElement('...', 'bot-message');
        chatbotMessages.appendChild(typingIndicator);

        const replyText = await getBotReply(message);
        typingIndicator.remove();
        appendMessage(replyText, 'bot-message');
        isSending = false;
    }

    async function uploadFile(file) {
    if (!currentChatId) startNewChat();
    welcomeScreen.style.display = 'none';

    appendMessage(`[Uploading ${file.name}]`, 'system-message', true);

    const formData = new FormData();
    formData.append('files', file);

    try {
        const res = await fetch(`https://8176a411aea2.ngrok-free.app/upload-pdfs`, {
            method: 'POST',
            body: formData
        });

        if (!res.ok) {
            const txt = await res.text();
            throw new Error(`Upload failed ${res.status}: ${txt}`);
        }

        const data = await res.json();
        const fileData = { name: file.name, dataUrl: '#' };
        attachedFiles.push(fileData);
        localStorage.setItem(`files-${currentChatId}`, JSON.stringify(attachedFiles));
        updateFileList();
        appendFileMessage(fileData.name, fileData.dataUrl);
        appendMessage(data.message || 'PDF uploaded successfully', 'bot-message');
    } catch (err) {
        console.error('uploadFile error:', err);
        appendMessage(`⚠️ Upload error: ${err.message}`, 'bot-message');
    }
}

    sendBtn.addEventListener('click', sendMessage);
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    attachIcon.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
        if (fileInput.files.length > 0) {
            Array.from(fileInput.files).forEach(file => uploadFile(file));
        }
        fileInput.value = '';
    });

    expandMenu.addEventListener('click', () => leftPanel.classList.toggle('expanded'));

    toggleButton.addEventListener('click', () => {
        document.body.classList.toggle('dark-theme');
        const isDark = document.body.classList.contains('dark-theme');
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
        const icon = toggleButton.querySelector('i');
        if (icon) icon.classList.replace(isDark ? 'ri-toggle-fill' : 'ri-toggle-line', isDark ? 'ri-toggle-line' : 'ri-toggle-fill');
    });

    newChatButton.addEventListener('click', startNewChat);
    deleteChatIcon.addEventListener('click', () => {
        if (!currentChatId) return;
        if (confirm('Are you sure you want to delete this chat?')) {
            localStorage.removeItem(currentChatId);
            localStorage.removeItem(`files-${currentChatId}`);
            startNewChat();
        }
    });

    input.focus();
});



