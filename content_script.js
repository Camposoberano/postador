// Content script to extract groups and interact with the page
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "extractGroups") {
        const groups = extractGroups();
        sendResponse({ groups: groups });
    }
});

function extractGroups() {
    // Selectors for Facebook group links in the "Groups you are in" section
    const links = document.querySelectorAll('a[href*="/groups/"]');
    const groupUrls = new Set();
    
    links.forEach(link => {
        const url = link.href;
        // Clean the URL to get the base group path
        const match = url.match(/https:\/\/www\.facebook\.com\/groups\/[^\/?#]+/);
        if (match) {
            const cleanUrl = match[0].toLowerCase();
            const blacklist = ['/feed', '/discover', '/joins', '/categories', '/search', '/mine', '/activity'];
            
            const isBlacklisted = blacklist.some(term => cleanUrl.endsWith(term) || cleanUrl.includes(term + '/'));
            
            if (!isBlacklisted && !url.includes('/user/') && !url.includes('/posts/')) {
                groupUrls.add(match[0]);
            }
        }
    });

    return Array.from(groupUrls);
}
