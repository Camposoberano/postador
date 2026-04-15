class GeminiService {
    static async generateCaption(apiKey, basePrompt, link) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
        
        const prompt = `
            Você é um especialista em marketing para redes sociais. 
            Sua tarefa é criar uma legenda ÚNICA e ENGAJADORA para um post no Facebook.
            
            O link do post é: ${link}
            Instrução adicional do usuário: ${basePrompt || 'Crie uma legenda chamativa.'}
            
            REGRAS:
            1. NÃO use hashtags genéricas em excesso.
            2. Use emojis de forma moderada e profissional.
            3. A legenda deve ser curta e direta ao ponto (máximo 4 parágrafos).
            4. Varie o tom para parecer humano.
            5. Retorne APENAS o texto da legenda, sem explicações adicionais.
        `;

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    contents: [{
                        parts: [{ text: prompt }]
                    }]
                })
            });

            const data = await response.json();
            if (data.candidates && data.candidates[0].content.parts[0].text) {
                return data.candidates[0].content.parts[0].text.trim();
            }
            throw new Error('Falha na resposta do Gemini');
        } catch (error) {
            console.error('Erro no GeminiService:', error);
            return null;
        }
    }
}
