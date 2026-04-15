// UI Logic
document.addEventListener('DOMContentLoaded', async () => {
    const geminiKey = document.getElementById('geminiKey');
    const videoLink = document.getElementById('videoLink');
    const basePrompt = document.getElementById('basePrompt');
    const minTime = document.getElementById('minTime');
    const maxTime = document.getElementById('maxTime');
    const btnCapture = document.getElementById('btnCapture');
    const btnStart = document.getElementById('btnStart');
    const groupCount = document.getElementById('groupCount');
    const progressText = document.getElementById('progressText');

    // Load saved settings
    const data = await chrome.storage.local.get(['geminiKey', 'videoLink', 'basePrompt', 'minTime', 'maxTime', 'groups', 'currentStatus']);
    if (data.geminiKey) geminiKey.value = data.geminiKey;
    if (data.videoLink) videoLink.value = data.videoLink;
    if (data.basePrompt) basePrompt.value = data.basePrompt;
    if (data.minTime) minTime.value = data.minTime;
    if (data.maxTime) maxTime.value = data.maxTime;
    if (data.groups) groupCount.innerText = data.groups.length;
    if (data.currentStatus) progressText.innerText = data.currentStatus;

    // Save on change
    const fields = [geminiKey, videoLink, basePrompt, minTime, maxTime];
    fields.forEach(field => {
        field.addEventListener('change', () => {
            chrome.storage.local.set({
                geminiKey: geminiKey.value,
                videoLink: videoLink.value,
                basePrompt: basePrompt.value,
                minTime: minTime.value,
                maxTime: maxTime.value
            });
        });
    });

    // Capture Groups
    btnCapture.addEventListener('click', async () => {
        progressText.innerText = "Capturando grupos...";
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        
        if (!tab.url.includes('facebook.com')) {
            alert('Acesse a página de grupos do Facebook primeiro!');
            return;
        }

        chrome.tabs.sendMessage(tab.id, { action: "extractGroups" }, (response) => {
            if (response && response.groups) {
                chrome.storage.local.set({ groups: response.groups });
                groupCount.innerText = response.groups.length;
                progressText.innerText = "Grupos capturados com sucesso!";
            } else {
                progressText.innerText = "Nenhum grupo encontrado.";
            }
        });
    });

    // Start Automation
    btnStart.addEventListener('click', async () => {
        if (!geminiKey.value || !videoLink.value) {
            alert('Por favor, preencha a chave API e o link do vídeo.');
            return;
        }

        const data = await chrome.storage.local.get('groups');
        if (!data.groups || data.groups.length === 0) {
            alert('Capture os grupos primeiro!');
            return;
        }

        btnStart.disabled = true;
        progressText.innerText = "Iniciando automação...";

        chrome.runtime.sendMessage({
            action: "startAutomation",
            params: {
                groups: data.groups,
                videoLink: videoLink.value,
                basePrompt: basePrompt.value,
                minTime: parseInt(minTime.value),
                maxTime: parseInt(maxTime.value),
                apiKey: geminiKey.value
            }
        });
    });

    // Update status and logs in real-time
    const logConsole = document.getElementById('logConsole');
    
    function updateLogs(logs) {
        if (!logs) return;
        logConsole.innerHTML = logs.map(l => 
            `<div class="${l.type}">[${l.time}] ${l.msg}</div>`
        ).join('');
        logConsole.scrollTop = 0; // Mostrar os mais recentes no topo
    }

    chrome.storage.local.get('logs', (data) => updateLogs(data.logs));

    chrome.storage.onChanged.addListener((changes) => {
        if (changes.currentStatus) {
            progressText.innerText = changes.currentStatus.newValue;
        }
        if (changes.groups) {
            groupCount.innerText = changes.groups.newValue.length;
        }
        if (changes.logs) {
            updateLogs(changes.logs.newValue);
        }
    });
});
