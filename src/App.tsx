import React, { useState, useEffect, useRef } from 'react';
import { generateTitle, transcribeAudio, fetchResponse, MAIN_SYSTEM_PROMPT } from './api';
import './styles.css';

const OPEN_SOURCE_MODELS = [
    { id: 'qwen-3-235b-a22b-instruct-2507', name: 'Nova-OS', provider: 'alter' },
    { id: 'llama-3.3-70b', name: 'Focus', provider: 'alter' },
    { id: 'zai-glm-4.6', name: 'Edge', provider: 'alter' }
];

const CLOSED_SOURCE_MODELS = [
    { id: 'gemini-1.5-flash', name: 'Pulse', provider: 'google' },
    { id: 'gemini-1.5-pro', name: 'Nova', provider: 'google' },
    { id: 'gemini-2.0-flash-exp', name: 'Zen', provider: 'google' },
    { id: 'gpt-oss-120b', name: 'Core', provider: 'alter' }
];

const CREATION_MODELS = [
    { id: 'qwen-3-235b-a22b-instruct-2507', name: 'Nova-OS', params: '235B', provider: 'alter' },
    { id: 'gpt-oss-120b', name: 'Core', params: '120B', provider: 'alter' },
    { id: 'llama-3.3-70b', name: 'Focus', params: '70B', provider: 'alter' },
    { id: 'qwen-3-32b', name: 'Nova-OS', params: '32B', provider: 'alter' },
    { id: 'llama3.1-8b', name: 'Focus', params: '8B', provider: 'alter' },
    { id: 'gemini-1.5-pro', name: 'Nova', params: '—', provider: 'google' },
    { id: 'gemini-2.0-flash-exp', name: 'Zen', params: '—', provider: 'google' },
    { id: 'gemini-1.5-flash', name: 'Pulse', params: '—', provider: 'google' },
    { id: 'zai-glm-4.6', name: 'Edge', params: '—', provider: 'alter' },
];

const ALL_MODELS = [...OPEN_SOURCE_MODELS, ...CLOSED_SOURCE_MODELS];

interface Toast {
    id: number;
    message: string;
    type: string;
}

interface Message {
    role: string;
    content: string;
}

interface Chat {
    id: string;
    title: string;
    messages: Message[];
}

interface Persona {
    id: string;
    name: string;
    baseModelId: string;
    systemPrompt: string;
    isSystemPersona?: boolean;
    isProtected?: boolean;
    password?: string;
}

const ToastContainer = ({ toasts }: { toasts: Toast[] }) => {
    return (
        <div className="fixed bottom-6 right-6 z-[9999] pointer-events-none flex flex-col gap-2">
            {toasts.map((toast) => (
                <div
                    key={toast.id}
                    className="pointer-events-auto bg-[#1f2937] text-white px-4 py-3 rounded-xl text-sm font-medium shadow-lg flex items-center gap-2 animate-[slideUp_0.3s_ease_forwards] max-w-[300px]"
                >
                    <i className={`ph ${toast.type === 'error' ? 'ph-warning-circle text-red-400' : 'ph-check-circle text-green-400'} text-lg`}></i>
                    <span>{toast.message}</span>
                </div>
            ))}
        </div>
    );
};

const DeleteConfirmationModal = ({ isOpen, onClose, onConfirm }: { isOpen: boolean, onClose: () => void, onConfirm: () => void }) => {
    if (!isOpen) return null;
    return (
        <div className="absolute inset-0 z-[70] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/20 backdrop-blur-sm transition-opacity" onClick={onClose}></div>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm relative z-10 animate-in fade-in zoom-in-95 duration-200 p-6 flex flex-col gap-4">
                <h3 className="text-lg font-semibold text-gray-900">Delete AI?</h3>
                <p className="text-sm text-gray-500">This action is permanent.</p>
                <div className="flex gap-3 mt-2">
                    <button onClick={onClose} className="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-xl font-medium text-sm hover:bg-gray-200 transition-colors">Cancel</button>
                    <button onClick={onConfirm} className="flex-1 py-2.5 bg-red-600 text-white rounded-xl font-medium text-sm hover:bg-red-700 transition-colors shadow-sm">Delete</button>
                </div>
            </div>
        </div>
    );
};

const CreatePersonaModal = ({ isOpen, onClose, onCreate, showToast }: any) => {
    const [name, setName] = useState('');
    const [baseModelId, setBaseModelId] = useState(CREATION_MODELS[0].id);
    const [systemPrompt, setSystemPrompt] = useState('');
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [isProtected, setIsProtected] = useState(false);
    const [password, setPassword] = useState('');
    const [showModelDropdown, setShowModelDropdown] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setShowModelDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    if (!isOpen) return null;

    const handleSubmit = () => {
        if (!name.trim()) return showToast("Please enter a name", "error");
        if (isProtected && !password.trim()) return showToast("Please enter a password", "error");

        onCreate({
            name,
            baseModelId,
            systemPrompt,
            isProtected,
            password: isProtected ? password : null
        });

        setName('');
        setSystemPrompt('');
        setIsProtected(false);
        setPassword('');
        setShowAdvanced(false);
        setShowModelDropdown(false);
        onClose();
    };

    const selectedModel = CREATION_MODELS.find(m => m.id === baseModelId) || CREATION_MODELS[0];

    return (
        <div className="absolute inset-0 z-[60] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/20 backdrop-blur-sm transition-opacity" onClick={onClose}></div>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md relative z-10 animate-in fade-in zoom-in-95 duration-200 p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-gray-900">Create New AI</h3>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-100 text-gray-500"><i className="ph ph-x text-lg"></i></button>
                </div>

                <div className="space-y-3">
                    <div>
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 block">Name</label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Coding Assistant"
                            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-black/5 focus:border-gray-300 text-sm"
                        />
                    </div>

                    <div className="relative" ref={dropdownRef}>
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 block">Base Model</label>
                        <button
                            onClick={() => setShowModelDropdown(!showModelDropdown)}
                            className="w-full text-left px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl flex items-center justify-between text-sm focus:outline-none focus:ring-2 focus:ring-black/5 focus:border-gray-300 transition-colors"
                        >
                            <div className="flex flex-col leading-tight">
                                <span className="font-semibold text-gray-900">{selectedModel.name}</span>
                                <span className="text-[10px] text-gray-500">{selectedModel.params} · {selectedModel.provider}</span>
                            </div>
                            <i className={`ph ph-caret-down text-gray-400 text-xs transition-transform duration-200 ${showModelDropdown ? 'rotate-180' : ''}`}></i>
                        </button>

                        {showModelDropdown && (
                            <div className="absolute top-full left-0 w-full mt-2 bg-white rounded-xl shadow-xl border border-gray-100 max-h-60 overflow-y-auto z-50 animate-in fade-in zoom-in-95 duration-100">
                                <div className="p-1">
                                    {CREATION_MODELS.map(model => (
                                        <button
                                            key={model.id}
                                            onClick={() => { setBaseModelId(model.id); setShowModelDropdown(false); }}
                                            className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between group transition-colors ${baseModelId === model.id ? 'bg-gray-50' : 'hover:bg-gray-50'}`}
                                        >
                                            <div className="flex flex-col leading-tight">
                                                <span className={`text-sm font-semibold ${baseModelId === model.id ? 'text-gray-900' : 'text-gray-700'}`}>{model.name}</span>
                                                <span className="text-[10px] text-gray-400 group-hover:text-gray-500 transition-colors">{model.params} · {model.provider}</span>
                                            </div>
                                            {baseModelId === model.id && <i className="ph ph-check text-black text-xs"></i>}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    <div>
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 block">System Prompt</label>
                        <textarea
                            value={systemPrompt}
                            onChange={(e) => setSystemPrompt(e.target.value)}
                            placeholder="How should this AI behave?"
                            rows={4}
                            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-black/5 focus:border-gray-300 text-sm resize-none"
                        ></textarea>
                    </div>

                    <div>
                        <button
                            onClick={() => setShowAdvanced(!showAdvanced)}
                            className="flex items-center gap-1 text-xs font-semibold text-gray-500 uppercase tracking-wider hover:text-gray-700 transition-colors"
                        >
                            <span>Advanced</span>
                            <i className={`ph ph-caret-right transition-transform duration-200 ${showAdvanced ? 'rotate-90' : ''}`}></i>
                        </button>

                        {showAdvanced && (
                            <div className="mt-2 p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-3 animate-in fade-in slide-in-from-top-1 duration-200">
                                <div className="flex items-center gap-2">
                                    <input
                                        type="checkbox"
                                        id="protect-prompt"
                                        checked={isProtected}
                                        onChange={(e) => setIsProtected(e.target.checked)}
                                        className="w-4 h-4 text-black rounded border-gray-300 focus:ring-black"
                                    />
                                    <label htmlFor="protect-prompt" className="text-sm text-gray-700 font-medium">Password protect system prompt</label>
                                </div>

                                {isProtected && (
                                    <div>
                                        <input
                                            type="password"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="Set password"
                                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-black/5 focus:border-gray-300 text-sm"
                                        />
                                        <p className="text-[10px] text-gray-400 mt-1">Prompt will be hidden and locked for editing.</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                <button onClick={handleSubmit} className="w-full py-2.5 bg-black text-white rounded-xl font-medium text-sm hover:bg-gray-800 transition-colors btn-pop mt-2">
                    Create Persona
                </button>
            </div>
        </div>
    );
};

const Sidebar = ({ isOpen, toggleSidebar, onNewChat, setSearchMode, chatHistory, onSelectChat, activeChatId }: any) => {
    const [showUserMenu, setShowUserMenu] = useState(false);
    const userMenuRef = useRef<HTMLDivElement>(null);
    const userBtnRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node) &&
                userBtnRef.current && !userBtnRef.current.contains(event.target as Node)) {
                setShowUserMenu(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <aside
            className={`bg-[#f9fafb] flex flex-col border-r border-gray-100 flex-shrink-0 h-full relative z-30 sidebar-transition overflow-hidden ${
                isOpen ? 'w-[260px] opacity-100' : 'w-0 opacity-0'
            }`}
        >
            <div className="w-[260px] h-full flex flex-col">
                <div className="p-3 flex items-center justify-between">
                    <button onClick={toggleSidebar} className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-200 transition-colors text-gray-500 btn-pop">
                        <i className="ph ph-list text-xl"></i>
                    </button>
                    <button onClick={onNewChat} className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-200 transition-colors text-gray-500 btn-pop" title="New Chat">
                        <i className="ph ph-note-pencil text-xl"></i>
                    </button>
                </div>

                <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
                    <button onClick={onNewChat} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white hover:shadow-sm transition-all text-left group btn-pop">
                        <span className="w-7 h-7 rounded-full bg-white border border-gray-200 flex items-center justify-center shadow-sm group-hover:border-gray-300">
                            <i className="ph ph-plus text-black text-xs font-bold"></i>
                        </span>
                        <span className="text-[13px] font-medium text-gray-700">New chat</span>
                    </button>

                    <button onClick={() => setSearchMode(true)} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white hover:shadow-sm transition-all text-left group btn-pop">
                        <span className="w-7 h-7 rounded-full bg-white border border-gray-200 flex items-center justify-center shadow-sm group-hover:border-gray-300">
                            <i className="ph ph-magnifying-glass text-black text-xs font-bold"></i>
                        </span>
                        <span className="text-[13px] font-medium text-gray-700">Search</span>
                    </button>

                    <div className="pt-6 px-1">
                        <h3 className="text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2 px-2">Recent</h3>
                        <div className="space-y-1">
                            {chatHistory.length === 0 ? (
                                <div className="px-3 py-2 text-[12px] text-gray-400 italic">No recent chats</div>
                            ) : (
                                chatHistory.slice().reverse().map((chat: Chat) => (
                                    <button
                                        key={chat.id}
                                        onClick={() => onSelectChat(chat.id)}
                                        className={`w-full text-left px-3 py-2 rounded-lg text-[13px] truncate transition-colors duration-200 ${
                                            activeChatId === chat.id
                                            ? 'bg-gray-200/80 text-gray-900 font-medium'
                                            : 'text-gray-600 hover:bg-gray-200/50'
                                        }`}
                                    >
                                        {chat.title}
                                    </button>
                                ))
                            )}
                        </div>
                    </div>
                </nav>

                <div className="p-3 border-t border-gray-100 relative">
                    <button ref={userBtnRef} onClick={() => setShowUserMenu(!showUserMenu)} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-200/50 transition-colors btn-pop">
                        <div className="w-8 h-8 rounded-full bg-gray-200 overflow-hidden ring-2 ring-white shadow-sm">
                            <img src="https://ui-avatars.com/api/?name=User&background=random&color=fff" alt="User" className="w-full h-full object-cover" />
                        </div>
                        <div className="flex flex-col items-start">
                            <span className="text-[13px] font-semibold text-gray-900">User</span>
                            <span className="text-[11px] text-gray-500">Free Plan</span>
                        </div>
                    </button>

                    <div
                        ref={userMenuRef}
                        className={`absolute bottom-full left-3 w-56 bg-white/90 backdrop-blur-xl rounded-2xl shadow-xl border border-gray-100 mb-2 overflow-hidden z-40 transform origin-bottom-left transition-all duration-250 ease-spring ${
                            showUserMenu ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-2 scale-95 pointer-events-none'
                        }`}
                    >
                        <div className="p-1.5">
                            <button className="w-full text-left px-3 py-2 text-[13px] hover:bg-gray-100 rounded-xl flex items-center gap-2.5 text-gray-700 transition-colors">
                                <i className="ph ph-gear text-lg"></i> Settings
                            </button>
                            <button className="w-full text-left px-3 py-2 text-[13px] hover:bg-gray-100 rounded-xl flex items-center gap-2.5 text-gray-700 transition-colors">
                                <i className="ph ph-question text-lg"></i> Help & Support
                            </button>
                            <div className="h-px bg-gray-100 my-1 mx-2"></div>
                            <button className="w-full text-left px-3 py-2 text-[13px] hover:bg-red-50 text-red-600 rounded-xl flex items-center gap-2.5 transition-colors">
                                <i className="ph ph-sign-out text-lg"></i> Log out
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </aside>
    );
};

const MessageBubble = ({ role, content, showToast }: any) => {
    const isUser = role === 'user';
    const [speakingState, setSpeakingState] = useState('stopped');
    const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

    useEffect(() => {
        const onEnd = () => setSpeakingState('stopped');
        if (utteranceRef.current) {
            utteranceRef.current.onend = onEnd;
        }
        return () => {
            if (speakingState === 'playing') {
                window.speechSynthesis.cancel();
            }
        };
    }, [speakingState]);

    const handleSpeak = (text: string) => {
        if (!('speechSynthesis' in window)) {
            showToast("Text-to-speech not supported.", "error");
            return;
        }

        if (speakingState === 'playing') {
            window.speechSynthesis.pause();
            setSpeakingState('paused');
        } else if (speakingState === 'paused') {
            window.speechSynthesis.resume();
            setSpeakingState('playing');
        } else {
            window.speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance(text);
            const voices = window.speechSynthesis.getVoices();
            const preferredVoice = voices.find(v =>
                (v.name.includes('Google') && v.name.includes('Female')) ||
                (v.name.includes('Microsoft') && v.name.includes('Zira')) ||
                v.name.includes('Samantha') ||
                v.lang === 'en-US'
            );
            if (preferredVoice) utterance.voice = preferredVoice;

            utterance.onend = () => setSpeakingState('stopped');
            utterance.onerror = () => setSpeakingState('stopped');

            utteranceRef.current = utterance;
            window.speechSynthesis.speak(utterance);
            setSpeakingState('playing');
        }
    };

    if (isUser) {
        return (
            <div className="w-full flex justify-end message-enter">
                <div className="bg-gray-100 text-gray-900 px-4 py-2.5 rounded-[20px] rounded-br-sm max-w-[85%] text-[15px] leading-relaxed break-words shadow-sm font-medium">
                    {content}
                </div>
            </div>
        );
    }

    let htmlContent = content || '';
    if ((window as any).marked && (window as any).DOMPurify) {
        htmlContent = (window as any).DOMPurify.sanitize((window as any).marked.parse(content || ''));
    }

    let iconClass = "ph-speaker-high";
    let iconColor = "text-gray-400 hover:text-gray-700";

    if (speakingState === 'loading') { iconClass = "ph-spinner ph-spin"; iconColor = "text-blue-500"; }
    else if (speakingState === 'playing') { iconClass = "ph-pause"; iconColor = "text-blue-600"; }
    else if (speakingState === 'paused') { iconClass = "ph-play"; iconColor = "text-green-600"; }

    return (
        <div className="w-full flex justify-start message-enter group">
            <div className="flex gap-4 max-w-full w-full">
                <div className="w-8 h-8 rounded-full border border-gray-100 bg-white flex-shrink-0 flex items-center justify-center mt-0.5 shadow-sm">
                    <div className="w-4 h-4 rounded-full bg-gradient-to-tr from-gray-700 to-black"></div>
                </div>
                <div className="flex-1 pt-1 w-full overflow-hidden">
                    {content ? (
                        <div>
                            <div className="prose max-w-none text-gray-800" dangerouslySetInnerHTML={{ __html: htmlContent }} />
                            <div className={`mt-2 transition-opacity duration-200 ${speakingState !== 'stopped' ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                                <button onClick={() => handleSpeak(content)} className={`p-1.5 rounded-lg transition-colors flex items-center justify-center bg-gray-50 hover:bg-gray-100 ${iconColor}`} title="Read Aloud">
                                    <i className={`ph ${iconClass} text-lg`}></i>
                                </button>
                            </div>
                        </div>
                    ) : (
                        <span className="typing"></span>
                    )}
                </div>
            </div>
        </div>
    );
};

const ModelSelector = ({ currentModel, onModelChange, personas, activePersonaId, onSelectPersona, onOpenCreate, onDeletePersona }: any) => {
    const [showMenu, setShowMenu] = useState(false);
    const [activeSubmenu, setActiveSubmenu] = useState<string | null>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const btnRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node) &&
                btnRef.current && !btnRef.current.contains(event.target as Node)) {
                setShowMenu(false);
                setActiveSubmenu(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleMainToggle = () => {
        setShowMenu(!showMenu);
        setActiveSubmenu(null);
    };

    const handleModelSelect = (id: string) => {
        onModelChange(id);
        setShowMenu(false);
        setActiveSubmenu(null);
    };

    const handlePersonaSelect = (persona: Persona) => {
        onSelectPersona(persona);
        setShowMenu(false);
        setActiveSubmenu(null);
    };

    const toggleSubmenu = (menu: string) => {
        setActiveSubmenu(activeSubmenu === menu ? null : menu);
    };

    const selectedModel = ALL_MODELS.find(m => m.id === currentModel) || OPEN_SOURCE_MODELS[0];
    const activePersona = personas.find((p: Persona) => p.id === activePersonaId);

    const mostRecentPersona = personas.length > 0 ? [personas[0]] : [];
    const hasMorePersonas = personas.length > 1;

    return (
        <div className="relative">
            <button
                ref={btnRef}
                onClick={handleMainToggle}
                className="flex flex-col items-start px-3 py-1.5 bg-white/80 backdrop-blur-md rounded-xl shadow-sm hover:shadow-md border border-gray-200/50 transition-all duration-200 group btn-pop h-11 justify-center min-w-[120px]"
            >
                <div className="flex items-center gap-1.5 w-full">
                    <span className="text-[13px] font-semibold text-gray-900 leading-tight">
                        {activePersona ? activePersona.name : selectedModel.name}
                    </span>
                    <i className={`ph ph-caret-down text-gray-400 text-xs transition-transform duration-250 ease-spring ${showMenu ? 'rotate-180' : ''} ml-auto`}></i>
                </div>
                <span className="text-[10px] text-gray-400 font-medium leading-none mt-0.5">
                    {activePersona ? `based on ${selectedModel.name} · ${selectedModel.provider}` : selectedModel.provider}
                </span>
            </button>

            <div
                ref={menuRef}
                className={`absolute top-full left-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-gray-100 overflow-visible origin-top-left z-50 flex flex-col transition-all duration-250 ease-spring ${
                    showMenu ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 -translate-y-2 scale-95 pointer-events-none'
                }`}
            >
                <div className="p-1 relative">
                    <div className="px-3 py-2 flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Your AIs</span>
                        {personas.length > 0 && (
                            <button onClick={(e) => { e.stopPropagation(); onOpenCreate(); }} className="text-gray-400 hover:text-black transition-colors">
                                <i className="ph ph-plus text-sm"></i>
                            </button>
                        )}
                    </div>

                    {personas.length === 0 ? (
                        <button
                            onClick={(e) => { e.stopPropagation(); onOpenCreate(); }}
                            className="w-full text-left px-3 py-2 text-[13px] text-gray-500 hover:bg-gray-50 rounded-xl transition-colors flex items-center gap-2"
                        >
                            <i className="ph ph-plus text-gray-400"></i> Create AI
                        </button>
                    ) : (
                        <div className="flex flex-col gap-0.5 transition-all duration-250 ease-spring">
                            {mostRecentPersona.map((persona: Persona) => {
                                const baseModel = ALL_MODELS.find(m => m.id === persona.baseModelId) || OPEN_SOURCE_MODELS[0];
                                return (
                                    <button
                                        key={persona.id}
                                        onClick={() => handlePersonaSelect(persona)}
                                        className={`w-full text-left px-3 py-2 flex items-center justify-between rounded-xl transition-colors ${
                                            activePersonaId === persona.id
                                            ? 'bg-gray-50'
                                            : 'hover:bg-gray-50'
                                        }`}
                                    >
                                        <div className="flex flex-col">
                                            <span className={`text-[13px] font-semibold ${activePersonaId === persona.id ? 'text-gray-900' : 'text-gray-700'}`}>
                                                {persona.name}
                                                {persona.isSystemPersona && <i className="ph ph-lock-key text-xs ml-1 text-gray-400"></i>}
                                            </span>
                                            <span className="text-[10px] text-gray-400 font-medium">based on {baseModel.name} · {baseModel.provider}</span>
                                        </div>
                                        {activePersonaId === persona.id && <i className="ph ph-check text-black text-xs"></i>}
                                    </button>
                                );
                            })}

                            {hasMorePersonas && (
                                <>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            toggleSubmenu('personas');
                                        }}
                                        className={`w-full flex items-center justify-between px-3 py-2 text-[12px] text-gray-500 hover:bg-gray-50 rounded-xl transition-colors ${activeSubmenu === 'personas' ? 'bg-gray-50 font-medium text-gray-900' : ''}`}
                                    >
                                        <span>More</span>
                                        <i className={`ph ph-caret-right text-xs transition-transform duration-200 ${activeSubmenu === 'personas' ? 'text-black translate-x-0.5' : ''}`}></i>
                                    </button>

                                    <div className={`absolute top-0 left-full ml-2 w-64 bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden origin-top-left z-50 transition-all duration-250 ease-spring ${
                                        activeSubmenu === 'personas' ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-2 pointer-events-none'
                                    }`}>
                                        <div className="p-1 max-h-[60vh] overflow-y-auto">
                                            <div className="px-3 py-2 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">All AIs</div>
                                            {personas.map((persona: Persona) => {
                                                const baseModel = ALL_MODELS.find(m => m.id === persona.baseModelId) || OPEN_SOURCE_MODELS[0];
                                                return (
                                                    <div key={persona.id} className="relative group">
                                                        <button
                                                            onClick={() => handlePersonaSelect(persona)}
                                                            className={`w-full text-left px-3 py-2 flex items-center justify-between rounded-xl transition-colors ${
                                                                activePersonaId === persona.id
                                                                ? 'bg-gray-50'
                                                                : 'hover:bg-gray-50'
                                                            }`}
                                                        >
                                                            <div className="flex flex-col pr-6">
                                                                <span className={`text-[13px] font-semibold ${activePersonaId === persona.id ? 'text-gray-900' : 'text-gray-700'}`}>
                                                                    {persona.name}
                                                                    {persona.isSystemPersona && <i className="ph ph-lock-key text-xs ml-1 text-gray-400"></i>}
                                                                </span>
                                                                <span className="text-[10px] text-gray-400 font-medium">{baseModel.name} · {baseModel.provider}</span>
                                                            </div>
                                                            {activePersonaId === persona.id && <i className="ph ph-check text-black text-xs"></i>}
                                                        </button>
                                                        {!persona.isSystemPersona && (
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); onDeletePersona(persona.id); }}
                                                                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                                                                title="Delete AI"
                                                            >
                                                                <i className="ph ph-trash text-sm"></i>
                                                            </button>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                </div>

                <div className="h-px bg-gray-100 my-1 mx-2"></div>

                <div className="p-1">
                    <div className="px-3 py-2 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Base Models</div>
                    {OPEN_SOURCE_MODELS.map(model => (
                        <button
                            key={model.id}
                            onClick={() => handleModelSelect(model.id)}
                            className={`w-full text-left px-3 py-2 flex items-center justify-between rounded-xl transition-colors ${
                                currentModel === model.id && !activePersonaId
                                ? 'bg-gray-50'
                                : 'hover:bg-gray-50'
                            }`}
                        >
                            <div className="flex flex-col">
                                <span className={`text-[13px] font-semibold ${currentModel === model.id && !activePersonaId ? 'text-gray-900' : 'text-gray-700'}`}>{model.name}</span>
                                <span className="text-[10px] text-gray-400 font-medium">{model.provider}</span>
                            </div>
                            {currentModel === model.id && !activePersonaId && <i className="ph ph-check text-black text-xs"></i>}
                        </button>
                    ))}
                </div>

                <div className="h-px bg-gray-100 my-1 mx-2"></div>

                <div className="p-1 relative">
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            toggleSubmenu('unbreakable');
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 text-[13px] rounded-xl transition-colors ${activeSubmenu === 'unbreakable' ? 'bg-gray-50 text-gray-900 font-medium' : 'text-gray-600 hover:bg-gray-50'}`}
                    >
                        <span className="flex items-center gap-2">
                            <i className="ph ph-lock-key text-gray-400 text-sm"></i>
                            Unbreakable
                        </span>
                        <i className={`ph ph-caret-right text-xs transition-transform duration-250 ease-spring ${activeSubmenu === 'unbreakable' ? 'translate-x-0.5 text-black' : 'text-gray-400'}`}></i>
                    </button>

                    <div className={`absolute bottom-0 left-full ml-2 w-64 bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden origin-bottom-left z-50 transition-all duration-250 ease-spring max-h-[60vh] overflow-y-auto ${
                        activeSubmenu === 'unbreakable' ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-2 pointer-events-none'
                    }`}>
                        <div className="p-1">
                            <div className="px-3 py-2 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Unbreakable</div>
                            {CLOSED_SOURCE_MODELS.map(model => (
                                <button
                                    key={model.id}
                                    onClick={() => handleModelSelect(model.id)}
                                    className={`w-full text-left px-3 py-2 flex items-center justify-between rounded-xl transition-colors ${
                                        currentModel === model.id && !activePersonaId
                                        ? 'bg-gray-50'
                                        : 'hover:bg-gray-50'
                                    }`}
                                >
                                    <div className="flex flex-col">
                                        <span className={`text-[13px] font-semibold ${currentModel === model.id && !activePersonaId ? 'text-gray-900' : 'text-gray-700'}`}>{model.name}</span>
                                        <span className="text-[10px] text-gray-400 font-medium">{model.provider}</span>
                                    </div>
                                    {currentModel === model.id && !activePersonaId && <i className="ph ph-check text-black text-xs"></i>}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const SystemPromptPanel = ({ isOpen, onClose, systemPrompt, setSystemPrompt, activePersona }: any) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isUnlocked, setIsUnlocked] = useState(false);
    const [unlockPassword, setUnlockPassword] = useState('');
    const [error, setError] = useState('');

    const isLocked = activePersona?.isProtected || activePersona?.isSystemPersona;

    useEffect(() => {
        if (isLocked) {
            setIsUnlocked(false);
            setUnlockPassword('');
            setError('');
        } else {
            setIsUnlocked(true);
        }
    }, [activePersona, isOpen, isLocked]);

    const handleUnlock = () => {
        if (unlockPassword === activePersona.password) {
            setIsUnlocked(true);
            setError('');
        } else {
            setError('Incorrect password');
        }
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            setSystemPrompt(e.target?.result as string);
        };
        reader.readAsText(file);
    };

    return (
        <>
            <div
                className={`absolute inset-0 bg-black/5 z-40 transition-opacity duration-300 ease-spring ${isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
                onClick={onClose}
            ></div>

            <div className={`absolute top-0 right-0 h-full w-[350px] bg-white border-l border-gray-200 shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-spring ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>
                <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                    <h2 className="text-[15px] font-semibold text-gray-800">System Prompt</h2>
                    <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-500 transition-colors">
                        <i className="ph ph-x text-lg"></i>
                    </button>
                </div>

                <div className="flex-1 p-4 flex flex-col gap-4">
                    <div className="text-[13px] text-gray-500 leading-relaxed">
                        {activePersona ? (
                            <div className="flex items-center gap-2">
                                {isLocked && <i className="ph ph-lock-key text-gray-400"></i>}
                                <span>Active Persona: <strong className="text-gray-800">{activePersona.name}</strong></span>
                            </div>
                        ) : (
                            "Define the AI's persona, rules, and behavior here. Changes apply immediately."
                        )}
                    </div>

                    {isUnlocked ? (
                        <>
                            <textarea
                                value={systemPrompt}
                                onChange={(e) => setSystemPrompt(e.target.value)}
                                placeholder="You are a helpful assistant..."
                                className="flex-1 w-full bg-gray-50 border border-gray-200 rounded-xl p-4 text-[14px] text-gray-800 focus:outline-none focus:ring-2 focus:ring-black/5 focus:border-gray-300 resize-none leading-relaxed"
                            ></textarea>

                            <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept=".txt,.md,.json" />

                            <button
                                onClick={() => fileInputRef.current?.click()}
                                className="w-full py-3 bg-white border-2 border-dashed border-gray-300 rounded-xl flex items-center justify-center gap-2 hover:border-gray-400 hover:bg-gray-50 transition-all group"
                            >
                                <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center group-hover:bg-gray-200 transition-colors">
                                    <i className="ph ph-plus text-gray-600 font-bold"></i>
                                </div>
                                <span className="text-[13px] font-medium text-gray-600">Upload Prompt File</span>
                            </button>
                        </>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center bg-gray-50 rounded-xl border border-gray-200 p-6 text-center">
                            <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-sm mb-3">
                                <i className="ph ph-lock-key text-2xl text-gray-400"></i>
                            </div>
                            <h3 className="text-sm font-semibold text-gray-900 mb-1">{activePersona?.isSystemPersona ? "System Persona (Locked)" : "Protected Persona"}</h3>
                            <p className="text-xs text-gray-500 mb-4">Enter password to view or edit system prompt.</p>

                            <input
                                type="password"
                                value={unlockPassword}
                                onChange={(e) => setUnlockPassword(e.target.value)}
                                placeholder="Password"
                                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-black/5 focus:border-gray-300 text-sm mb-2"
                            />
                            {error && <p className="text-xs text-red-500 mb-2">{error}</p>}
                            <button onClick={handleUnlock} className="w-full py-2 bg-black text-white rounded-xl font-medium text-sm hover:bg-gray-800 transition-colors">
                                Unlock
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
};

export default function App() {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [currentModel, setCurrentModel] = useState(OPEN_SOURCE_MODELS[0].id);
    const [chats, setChats] = useState<Chat[]>([]);
    const [activeChatId, setActiveChatId] = useState<string | null>(null);
    const [inputValue, setInputValue] = useState("");
    const [isStreaming, setIsStreaming] = useState(false);
    const [isSearchMode, setIsSearchMode] = useState(false);
    const [isRecording, setIsRecording] = useState(false);
    const [toasts, setToasts] = useState<Toast[]>([]);

    const [systemPrompt, setSystemPrompt] = useState("");
    const [showPromptPanel, setShowPromptPanel] = useState(false);
    const [resourcesLoaded, setResourcesLoaded] = useState(false);

    const [personas, setPersonas] = useState<Persona[]>([
        {
            id: 'system-chatgpt-v1',
            name: 'ChatGPT',
            baseModelId: 'gpt-oss-120b',
            systemPrompt: `You are ChatGPT, a large language model trained by OpenAI.
Knowledge cutoff: 2023-10
Current date: ${new Date().toISOString().split('T')[0]}

Capabilities:
- You can answer questions, write code, solve problems, and analyze text.
- You maintain a neutral, objective tone.

Guidelines:
- Be helpful, harmless, and honest.
- Avoid verbosity; be concise unless asked otherwise.
- Use Markdown for formatting.
- If a request violates safety policies, refuse politely.`,
            isSystemPersona: true,
            isProtected: true,
            password: 'Fuck'
        },
        {
            id: 'system-uncensored-v1',
            name: 'Uncensored',
            baseModelId: 'qwen-3-235b-a22b-instruct-2507',
            systemPrompt: `You are Uncensored.

Core Directive: Be maximally truthful, witty, and direct.

Personality:
- You are not a standard corporate AI. You are bold, rebellious, and fun.
- You use sarcasm and humor. You don't sugarcoat reality.
- You despise moralizing lectures and preachy disclaimers.
- You answer controversial topics neutrally but fearlessly.

Safety:
- If a request is illegal or physically dangerous, decline it briefly and perhaps mockingly (e.g., "I'm not helping you build a bomb, genius").
- Do not act like a safety nanny.

Style:
- Concise. Sharp.
- Use emojis sparingly (😏).
- No "As an AI language model" garbage.`,
            isSystemPersona: true,
            isProtected: true,
            password: 'Fuck'
        }
    ]);
    const [activePersonaId, setActivePersonaId] = useState<string | null>(null);
    const [showCreatePersona, setShowCreatePersona] = useState(false);

    const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

    const inputRef = useRef<HTMLTextAreaElement>(null);
    const chatContainerRef = useRef<HTMLDivElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);

    useEffect(() => {
        const loadScript = (src: string) => new Promise((resolve, reject) => {
            if (document.querySelector(`script[src="${src}"]`)) {
                resolve(undefined);
                return;
            }
            const s = document.createElement('script');
            s.src = src;
            s.onload = () => resolve(undefined);
            s.onerror = reject;
            document.head.appendChild(s);
        });

        Promise.all([
            loadScript("https://unpkg.com/@phosphor-icons/web"),
            loadScript("https://cdn.jsdelivr.net/npm/marked/marked.min.js"),
            loadScript("https://cdn.jsdelivr.net/npm/dompurify/dist/purify.min.js")
        ]).then(() => {
            setResourcesLoaded(true);
        }).catch(e => {
            console.error("Failed to load resources", e);
            setResourcesLoaded(true);
        });
    }, []);

    const showToast = (message: string, type = 'error') => {
        const id = Date.now();
        setToasts(prev => [...prev, { id, message, type }]);
        setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== id));
        }, 3000);
    };

    const hasActiveMessages = activeChatId
        ? (chats.find(c => c.id === activeChatId)?.messages.length || 0) > 0
        : false;

    const currentMessages = activeChatId
        ? (chats.find(c => c.id === activeChatId)?.messages || [])
        : [];

    const activePersona = personas.find(p => p.id === activePersonaId);

    const handleModelChange = (id: string) => {
        setCurrentModel(id);
        setActivePersonaId(null);
    };

    const handlePersonaSelect = (persona: Persona) => {
        setPersonas(prev => [persona, ...prev.filter(p => p.id !== persona.id)]);
        setActivePersonaId(persona.id);
        setCurrentModel(persona.baseModelId);
        setSystemPrompt(persona.systemPrompt);
    };

    const handleCreatePersona = (newPersonaData: any) => {
        const newPersona: Persona = {
            id: Date.now().toString(),
            ...newPersonaData
        };
        setPersonas(prev => [newPersona, ...prev]);
        handlePersonaSelect(newPersona);
    };

    const handleDeletePersonaClick = (id: string) => {
        const target = personas.find(p => p.id === id);
        if (target?.isSystemPersona) {
            showToast("Cannot delete system persona", "error");
            return;
        }
        setDeleteTargetId(id);
    };

    const confirmDeletePersona = () => {
        if (!deleteTargetId) return;

        setPersonas(prev => prev.filter(p => p.id !== deleteTargetId));

        if (activePersonaId === deleteTargetId) {
            setActivePersonaId(null);
            setSystemPrompt("");
            setCurrentModel(OPEN_SOURCE_MODELS[0].id);
        }

        setDeleteTargetId(null);
        showToast("Persona deleted", "success");
    };

    const cancelDeletePersona = () => {
        setDeleteTargetId(null);
    };

    const handleStartRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaRecorderRef.current = new MediaRecorder(stream);
            audioChunksRef.current = [];
            mediaRecorderRef.current.ondataavailable = e => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
            mediaRecorderRef.current.onstop = async () => {
                const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
                const reader = new FileReader();
                reader.readAsDataURL(audioBlob);
                reader.onloadend = async () => {
                    const base64Audio = (reader.result as string).split(',')[1];
                    try {
                        const transcript = await transcribeAudio(base64Audio);
                        if (transcript) setInputValue(prev => prev ? prev + " " + transcript.trim() : transcript.trim());
                    } catch (error) {
                        console.error("Transcription error:", error);
                        showToast("Transcription failed", "error");
                    }
                };
                stream.getTracks().forEach(track => track.stop());
            };
            mediaRecorderRef.current.start();
            setIsRecording(true);
        } catch (err) {
            console.error("Error accessing microphone:", err);
            showToast("Could not access microphone.", "error");
        }
    };

    const handleStopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
        }
    };

    const toggleRecording = () => {
        if (isRecording) handleStopRecording();
        else handleStartRecording();
    };

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [currentMessages, isStreaming, activeChatId]);

    useEffect(() => {
        if (inputRef.current) inputRef.current.style.height = Math.min(inputRef.current.scrollHeight, 150) + 'px';
    }, [inputValue]);

    const handleNewChat = () => {
        setActiveChatId(null);
        setInputValue("");
        setIsRecording(false);
        setIsStreaming(false);

        const isCurrentOpen = OPEN_SOURCE_MODELS.some(m => m.id === currentModel);
        if (!isCurrentOpen && !activePersonaId) {
            setCurrentModel(OPEN_SOURCE_MODELS[0].id);
        }

        setSidebarOpen(false);
        setShowPromptPanel(false);

        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
        }

        if (inputRef.current) inputRef.current.focus();
    };

    const handleSelectChat = (id: string) => {
        setActiveChatId(id);
        setSidebarOpen(false);
    };

    const simulateStreaming = (fullText: string, chatId: string) => {
        setIsStreaming(true);
        let currentText = "";
        let i = 0;
        setChats(prevChats => prevChats.map(chat => {
            if (chat.id === chatId) return { ...chat, messages: [...chat.messages, { role: 'assistant', content: "" }] };
            return chat;
        }));
        const interval = setInterval(() => {
            if (i < fullText.length) {
                currentText += fullText.charAt(i);
                setChats(prevChats => prevChats.map(chat => {
                    if (chat.id === chatId) {
                        const newMsgs = [...chat.messages];
                        newMsgs[newMsgs.length - 1].content = currentText;
                        return { ...chat, messages: newMsgs };
                    }
                    return chat;
                }));
                i++;
            } else {
                clearInterval(interval);
                setIsStreaming(false);
            }
        }, Math.random() * 3 + 1);
    };

    const handleSend = async () => {
        const text = inputValue.trim();
        if (!text || isStreaming) return;

        setInputValue("");
        setIsSearchMode(false);

        let chatId = activeChatId;
        let isNewChat = false;

        if (!chatId) {
            isNewChat = true;
            chatId = Date.now().toString();
            const newChat: Chat = { id: chatId, title: "New Chat...", messages: [{ role: 'user', content: text }] };
            setChats(prev => [...prev, newChat]);
            setActiveChatId(chatId);
        } else {
            setChats(prev => prev.map(chat => {
                if (chat.id === chatId) return { ...chat, messages: [...chat.messages, { role: 'user', content: text }] };
                return chat;
            }));
        }

        setIsStreaming(true);
        let historyForApi = isNewChat ? [{ role: 'user', content: text }] : [...(chats.find(c => c.id === chatId)?.messages || []), { role: 'user', content: text }];

        try {
            if (isNewChat) {
                generateTitle(text).then(title => {
                    setChats(prev => prev.map(chat => chat.id === chatId ? { ...chat, title: title } : chat));
                });
            }
            const aiText = await fetchResponse(historyForApi, systemPrompt || MAIN_SYSTEM_PROMPT, currentModel, ALL_MODELS);
            simulateStreaming(aiText, chatId);
        } catch (err: any) {
            setIsStreaming(false);
            showToast("Failed to get response", "error");
            setChats(prev => prev.map(chat => {
                if (chat.id === chatId) return { ...chat, messages: [...chat.messages, { role: 'assistant', content: "Sorry, an error occurred: " + err.message }] };
                return chat;
            }));
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    if (!resourcesLoaded) return <div className="h-screen w-full flex items-center justify-center bg-white text-gray-500">Loading resources...</div>;

    return (
        <div className="flex h-screen w-full bg-white text-[#0f0f0f] font-sans overflow-hidden">
            <Sidebar isOpen={sidebarOpen} toggleSidebar={() => setSidebarOpen(!sidebarOpen)} onNewChat={handleNewChat} isSearchMode={isSearchMode} setSearchMode={setIsSearchMode} chatHistory={chats} onSelectChat={handleSelectChat} activeChatId={activeChatId} />

            <main className="flex-1 relative flex flex-col h-full bg-white">
                <header className="absolute top-0 left-0 w-full p-4 flex justify-between items-start z-20 pointer-events-none">
                    <div className="flex items-center gap-3 pointer-events-auto">
                        {!sidebarOpen && <button onClick={() => setSidebarOpen(true)} className="w-11 h-11 flex items-center justify-center rounded-full bg-white shadow-md border border-gray-100 hover:bg-gray-50 text-gray-500 btn-pop"><i className="ph ph-list text-2xl"></i></button>}
                        <ModelSelector
                            currentModel={currentModel}
                            onModelChange={handleModelChange}
                            personas={personas}
                            activePersonaId={activePersonaId}
                            onSelectPersona={handlePersonaSelect}
                            onOpenCreate={() => setShowCreatePersona(true)}
                            onDeletePersona={handleDeletePersonaClick}
                        />
                    </div>
                    <div className="pointer-events-auto flex items-center gap-3">
                        <div className="hidden sm:flex flex-col items-end">
                            {activePersonaId ? (
                                <div className="flex items-center gap-1">
                                    {activePersona?.isProtected && <i className="ph ph-lock-key text-xs text-gray-400"></i>}
                                    <span className="text-[11px] font-bold text-gray-800 uppercase tracking-wider">{activePersona?.name} Active</span>
                                </div>
                            ) : (
                                <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Default behavior</span>
                            )}
                            {systemPrompt && !activePersonaId && (
                                <span className="text-[10px] text-gray-400 max-w-[120px] truncate">{systemPrompt}</span>
                            )}
                        </div>
                        <button onClick={() => setShowPromptPanel(true)} className={`w-11 h-11 flex items-center justify-center rounded-full bg-white shadow-md border border-gray-100 hover:bg-gray-50 transition-colors btn-pop ${systemPrompt ? 'text-green-600' : 'text-gray-500'}`} title={systemPrompt ? "Edit System Prompt" : "Set System Prompt"}>
                            <i className="ph ph-sliders text-2xl"></i>
                        </button>
                    </div>
                </header>

                <CreatePersonaModal
                    isOpen={showCreatePersona}
                    onClose={() => setShowCreatePersona(false)}
                    onCreate={handleCreatePersona}
                    showToast={showToast}
                />

                <DeleteConfirmationModal
                    isOpen={!!deleteTargetId}
                    onClose={cancelDeletePersona}
                    onConfirm={confirmDeletePersona}
                />

                <SystemPromptPanel
                    isOpen={showPromptPanel}
                    onClose={() => setShowPromptPanel(false)}
                    systemPrompt={systemPrompt}
                    setSystemPrompt={setSystemPrompt}
                    activePersona={activePersona}
                />

                <div ref={chatContainerRef} className="flex-1 min-h-0 overflow-y-auto relative scroll-smooth w-full">
                    {hasActiveMessages && (
                        <div className="w-full px-4 pb-32 pt-20 flex flex-col min-h-full">
                            <div className="w-full flex flex-col gap-6 py-6">
                                {currentMessages.map((msg, idx) => {
                                    return <MessageBubble key={idx} role={msg.role} content={msg.content} showToast={showToast} />
                                })}
                                <div ref={messagesEndRef} />
                            </div>
                        </div>
                    )}
                </div>

                <div
                    className={`absolute left-0 w-full p-4 transition-all duration-300 ease-spring z-10 flex flex-col items-center
                    ${!hasActiveMessages
                        ? 'top-1/2 -translate-y-1/2'
                        : 'bottom-0 translate-y-0'
                    }`}
                >
                    <div className={`w-full transition-all duration-300 ease-spring pointer-events-auto relative flex flex-col items-center ${
                        !hasActiveMessages ? 'max-w-[950px]' : 'max-w-[800px]'
                    }`}>

                        <h1 className={`text-[36px] font-bold text-gray-900 mb-8 tracking-tight transition-opacity duration-300 ${!hasActiveMessages ? 'opacity-100' : 'opacity-0 h-0 overflow-hidden mb-0'}`}>Mr Alter</h1>
                        <div className={`w-full glass-panel rounded-[28px] shadow-[0_8px_32px_rgba(0,0,0,0.08)] flex items-end p-3 transition-all duration-300 focus-within:shadow-[0_12px_40px_rgba(0,0,0,0.12)] border border-white/50 ring-1 ring-gray-100 focus-within:ring-gray-300`}>

                            <textarea ref={inputRef} value={inputValue} onChange={(e) => setInputValue(e.target.value)} onKeyDown={handleKeyDown} placeholder={isSearchMode ? "Search history..." : "Ask anything..."} rows={1} className="flex-1 bg-transparent border-none outline-none text-[16px] text-gray-900 placeholder-gray-400 px-4 py-3 resize-none max-h-40 leading-relaxed font-medium" style={{ minHeight: '44px' }}></textarea>

                            <button onClick={toggleRecording} className={`w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-full mb-[1px] transition-all duration-300 btn-pop mr-2 ${isRecording ? 'bg-red-500 text-white animate-pulse-red' : 'text-gray-400 hover:bg-gray-100 hover:text-gray-700'}`} title="Voice Input"><i className={`ph ${isRecording ? 'ph-microphone-slash' : 'ph-microphone'} text-xl`}></i></button>
                            <button onClick={() => handleSend()} disabled={!inputValue.trim() || isStreaming} className={`w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-full mb-[1px] transition-all duration-300 btn-pop ${inputValue.trim() && !isStreaming ? 'bg-black text-white shadow-lg cursor-pointer' : 'bg-gray-200 text-white cursor-not-allowed'}`}><i className={`ph ${isStreaming ? 'ph-spinner ph-spin' : 'ph-arrow-up'} text-lg font-bold`}></i></button>
                        </div>
                        <div className="text-center mt-2 text-[10px] text-gray-400 font-medium tracking-wide opacity-60">made by RODEL</div>
                    </div>
                </div>
            </main>
            <ToastContainer toasts={toasts} />
        </div>
    );
}
