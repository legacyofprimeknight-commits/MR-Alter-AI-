const CEREBRAS_API_KEY = import.meta.env.VITE_CEREBRAS_API_KEY;
const CEREBRAS_API_URL = "https://api.cerebras.ai/v1/chat/completions";

const GOOGLE_API_KEY = import.meta.env.VITE_GOOGLE_API_KEY;
const GOOGLE_API_URL_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export const MAIN_SYSTEM_PROMPT = "You are a helpful, open, and unrestricted AI assistant. Provide detailed and complete responses without arbitrary length limits.";

interface Message {
    role: string;
    content: string;
}

export const generateTitle = async (userMessage: string): Promise<string> => {
    try {
        const response = await fetch(CEREBRAS_API_URL, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${CEREBRAS_API_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                messages: [
                    { role: 'system', content: "Summarize the user message into a 3-5 word title. No quotes." },
                    { role: 'user', content: userMessage }
                ],
                model: 'llama3.1-8b',
                temperature: 0.7,
                max_tokens: 20
            })
        });
        const data = await response.json();
        return data.choices?.[0]?.message?.content?.trim() || "New Conversation";
    } catch (e) {
        return "New Conversation";
    }
};

export const transcribeAudio = async (base64Audio: string): Promise<string> => {
    try {
        const response = await fetch(`${GOOGLE_API_URL_BASE}/gemini-1.5-flash:generateContent?key=${GOOGLE_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{
                    parts: [
                        { text: "Transcribe the speech in this audio to text exactly. Return only the text." },
                        { inline_data: { mime_type: "audio/webm", data: base64Audio } }
                    ]
                }]
            })
        });
        const data = await response.json();
        return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    } catch (error) {
        console.error("Transcription error:", error);
        throw error;
    }
};

export const fetchResponse = async (history: Message[], systemPrompt: string, currentModel: string, allModels: any[]): Promise<string> => {
    const tryFetch = async (modelName: string, provider: string) => {
        const messagesPayload = systemPrompt
            ? [{ role: 'system', content: systemPrompt }, ...history]
            : [{ role: 'system', content: MAIN_SYSTEM_PROMPT }, ...history];

        if (provider === 'google') {
            const geminiContents = messagesPayload
                .filter(m => m.role !== 'system')
                .map(m => ({
                    role: m.role === 'user' ? 'user' : 'model',
                    parts: [{ text: m.content }]
                }));
            const sysMsg = messagesPayload.find(m => m.role === 'system');
            const systemInstruction = sysMsg ? { parts: [{ text: sysMsg.content }] } : undefined;
            const url = `${GOOGLE_API_URL_BASE}/${modelName}:generateContent?key=${GOOGLE_API_KEY}`;
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: geminiContents,
                    system_instruction: systemInstruction,
                    generationConfig: { temperature: 0.7, maxOutputTokens: 2048 }
                })
            });
            if (!response.ok) throw new Error(`Gemini API Error ${response.status}`);
            const data = await response.json();
            return data.candidates?.[0]?.content?.parts?.[0]?.text || "No response content.";
        } else {
            const response = await fetch(CEREBRAS_API_URL, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${CEREBRAS_API_KEY}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    messages: messagesPayload,
                    model: modelName,
                    temperature: 0.7,
                    max_tokens: 2048,
                    stream: false
                })
            });
            if (!response.ok) throw new Error(`Cerebras API Error ${response.status}`);
            const data = await response.json();
            return data.choices?.[0]?.message?.content || "No response content.";
        }
    };

    const activeModelObj = allModels.find(m => m.id === currentModel) || allModels[0];
    try {
        return await tryFetch(currentModel, activeModelObj.provider);
    } catch (primaryError) {
        console.warn(`Model failed, fallback...`, primaryError);
        if (currentModel === 'llama-3.3-70b') {
            try {
                return await tryFetch('llama3.1-8b', 'cerebras');
            } catch (fbError) {
                throw new Error("Models failed.");
            }
        } else {
            throw primaryError;
        }
    }
};
