// Background Service Worker V7 - Cirurgia de Precisão 2026
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "startAutomation") {
        runAutomation(request.params);
        sendResponse({ status: "started" });
    }
});

async function logToUI(msg, type = 'info') {
    const logs = await chrome.storage.local.get('logs');
    const newLogs = logs.logs || [];
    newLogs.unshift({ msg, type, time: new Date().toLocaleTimeString() });
    await chrome.storage.local.set({ currentStatus: msg, logs: newLogs.slice(0, 50) });
}

async function runAutomation(params) {
    const { groups, videoLink, basePrompt, minTime, maxTime, apiKey } = params;
    await chrome.storage.local.set({ logs: [] });
    await logToUI("Iniciando Cirurgia de Precisão...", 'success');

    for (let i = 0; i < groups.length; i++) {
        const groupUrl = groups[i];
        await logToUI(`Grupo ${i + 1}/${groups.length}: ${groupUrl}`);

        const caption = await generateCaption(apiKey, basePrompt, videoLink);
        
        try {
            await postToGroup(groupUrl, caption || basePrompt, videoLink);
            await logToUI(`Sucesso no grupo ${i + 1}!`, 'success');
        } catch (error) {
            await logToUI(`Erro no grupo ${i+1}: ${error.message}`, 'error');
        }

        if (i < groups.length - 1) {
            const minutes = Math.floor(Math.random() * (maxTime - minTime + 1) + minTime);
            await logToUI(`Próximo post em ~${minutes}m...`, 'info');
            await new Promise(r => setTimeout(r, minutes * 60 * 1000));
        }
    }
    await logToUI("Processo concluído.", 'success');
}

async function generateCaption(apiKey, basePrompt, link) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
    try {
        const response = await fetch(url, {
            method: 'POST',
            body: JSON.stringify({ contents: [{ parts: [{ text: `Crie uma legenda de post para Facebook única: ${link}. Contexto: ${basePrompt}` }] }] })
        });
        if (!response.ok) return null;
        const data = await response.json();
        return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    } catch (e) { return null; }
}

async function postToGroup(url, text, link) {
    return new Promise((resolve, reject) => {
        let timeout = setTimeout(() => reject(new Error("Timeout")), 60000);
        chrome.tabs.create({ url: url, active: true }, (tab) => {
            chrome.tabs.onUpdated.addListener(function listener(tabId, info) {
                if (tabId === tab.id && info.status === 'complete') {
                    chrome.tabs.onUpdated.removeListener(listener);
                    clearTimeout(timeout);
                    setTimeout(() => {
                        chrome.scripting.executeScript({
                            target: { tabId: tab.id },
                            func: performPostSurgical,
                            args: [text + "\n\n" + link]
                        }).then((results) => {
                            const res = results[0].result;
                            if (res === "success") {
                                setTimeout(() => { chrome.tabs.remove(tab.id); resolve(); }, 8000);
                            } else {
                                reject(new Error(res));
                            }
                        }).catch(err => reject(err));
                    }, 15000); // 15 segundos para carregar tudo
                }
            });
        });
    });
}

function performPostSurgical(fullText) {
    try {
        const selectorsOpen = [
            'div[role="button"][aria-label*="No que você está pensando"]',
            'div[role="button"][aria-label*="Escreva algo"]',
            'div[role="button"][aria-label*="Criar publicação"]',
            'div[role="button"][aria-label*="Write something"]'
        ];
        
        let btnOpen = null;
        for (let sel of selectorsOpen) {
            btnOpen = document.querySelector(sel);
            if (btnOpen) break;
        }

        if (!btnOpen) {
            const btns = Array.from(document.querySelectorAll('div[role="button"]'));
            btnOpen = btns.find(b => b.innerText.includes("postar") || b.innerText.includes("Escreva algo") || b.innerText.includes("pensando"));
        }

        if (!btnOpen) return "Botão inicial não encontrado.";
        btnOpen.click();
        
        return new Promise(resolve => {
            setTimeout(() => {
                // 1. Localizar todos os diálogos abertos
                const dialogs = Array.from(document.querySelectorAll('div[role="dialog"]'));
                // Pegar o diálogo que está mais na frente (maior z-index ou último no DOM)
                const mainDialog = dialogs.pop(); 
                
                if (!mainDialog) return resolve("Modal não detectado.");

                // 2. Localizar o textbox DENTRO do modal e Validar Placeholder
                const textboxes = Array.from(mainDialog.querySelectorAll('div[role="textbox"][contenteditable="true"]'));
                const realTextbox = textboxes.find(t => {
                    const txt = t.innerText.toLowerCase();
                    const label = (t.getAttribute('aria-label') || '').toLowerCase();
                    // Ignora campos que mencionam "comentário" ou "responder"
                    return !label.includes("comentário") && !label.includes("responder") && !txt.includes("comente");
                }) || textboxes[0];

                if (!realTextbox) return resolve("Campo de postagem não encontrado no modal.");

                // 3. Digitação Cirúrgica
                realTextbox.focus();
                realTextbox.innerText = "";
                document.execCommand('insertText', false, fullText);
                
                // Forçar eventos de atualização para ativar o botão
                const evts = ['beforeinput', 'input', 'change'];
                evts.forEach(t => realTextbox.dispatchEvent(new InputEvent(t, { bubbles: true, inputType: 'insertText', data: fullText })));

                setTimeout(() => {
                    // 4. Localizar botão de Postar APENAS dentro deste modal
                    const labels = ["Postar", "Publicar", "Post"];
                    let btnSubmit = null;
                    for (let l of labels) {
                        btnSubmit = mainDialog.querySelector(`div[aria-label="${l}"], div[role="button"][aria-label="${l}"]`);
                        if (btnSubmit) break;
                    }

                    if (!btnSubmit) {
                        const modalBtns = Array.from(mainDialog.querySelectorAll('div[role="button"]'));
                        btnSubmit = modalBtns.find(b => b.innerText.includes("Postar") || b.innerText.includes("Publicar") || b.innerText.includes("Post"));
                    }

                    if (!btnSubmit) return resolve("Botão final não encontrado.");
                    
                    btnSubmit.click();
                    resolve("success");
                }, 5000);
            }, 8000);
        });
    } catch (e) { return "Erro: " + e.message; }
}
