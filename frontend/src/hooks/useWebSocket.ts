import { useEffect, useRef, useState, useCallback } from 'react';

interface Message {
    type: string;
    from: string;
    to?: string;
    text: string;
    timestamp: string;
    chatId?: string;
}

interface Chat {
    id: string;
    type: 'private' | 'group';
    name: string;
    members: string[];
    lastMessage?: {
        text: string;
        timestamp: string;
        from: string;
    };
    createdAt: string;
    unreadCount: number;
}

export function useWebSocket(username: string) {
    const [isConnected, setIsConnected] = useState(false);
    const [messagesMap, setMessagesMap] = useState<Map<string, Message[]>>(new Map());
    const [chats, setChats] = useState<Chat[]>([]);
    const [avatars, setAvatars] = useState<Map<string, string>>(new Map());
    const [currentChatId, setCurrentChatId] = useState<string | null>(() => {
        const saved = localStorage.getItem(`current_chat_${username}`);
        return saved || null;
    });
    const wsRef = useRef<WebSocket | null>(null);
    const isMountedRef = useRef(true);
    const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const historyLoadedRef = useRef<Map<string, boolean>>(new Map());

    const currentMessages = currentChatId ? (messagesMap.get(currentChatId) || []) : [];

    useEffect(() => {
        if (currentChatId) {
            localStorage.setItem(`current_chat_${username}`, currentChatId);
        } else {
            localStorage.removeItem(`current_chat_${username}`);
        }
    }, [currentChatId, username]);

    const requestChats = useCallback(() => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            console.log('📨 Запрашиваем список чатов');
            wsRef.current.send(JSON.stringify({ type: 'get_chats' }));
        }
    }, []);

    const sendMessage = useCallback((text: string, to: string) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({
                type: 'message',
                data: { text, to }
            }));
            return true;
        }
        return false;
    }, []);

    const startChat = useCallback(async (targetUsername: string) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({
                type: 'start_chat',
                data: { username: targetUsername }
            }));
            setTimeout(() => requestChats(), 500);
            return true;
        }
        return false;
    }, [requestChats]);

    const getChatHistory = useCallback((chatId: string): Promise<Message[]> => {
        return new Promise((resolve, reject) => {
            if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
                reject(new Error('WebSocket not connected'));
                return;
            }

            const handler = (event: MessageEvent) => {
                const data = JSON.parse(event.data);
                if (data.type === 'chat_history' && data.chatId === chatId) {
                    wsRef.current?.removeEventListener('message', handler);
                    resolve(data.messages || []);
                }
            };

            wsRef.current.addEventListener('message', handler);
            wsRef.current.send(JSON.stringify({
                type: 'get_history',
                data: { chatId }
            }));

            setTimeout(() => {
                wsRef.current?.removeEventListener('message', handler);
                reject(new Error('Timeout loading history'));
            }, 5000);
        });
    }, []);

    const switchChat = useCallback(async (chatId: string | null) => {
        console.log('🔄 switchChat called with:', chatId);
        setCurrentChatId(chatId);

        if (chatId) {
            setChats(prev => prev.map(chat =>
                chat.id === chatId ? { ...chat, unreadCount: 0 } : chat
            ));

            if (!historyLoadedRef.current.has(chatId)) {
                try {
                    const history = await getChatHistory(chatId);
                    setMessagesMap(prev => {
                        const newMap = new Map(prev);
                        newMap.set(chatId, history);
                        return newMap;
                    });
                    historyLoadedRef.current.set(chatId, true);
                    console.log(`📜 Загружена история для чата ${chatId}: ${history.length} сообщений`);
                } catch (err) {
                    console.error('Failed to load history:', err);
                }
            }
        }
    }, [getChatHistory]);

    useEffect(() => {
        isMountedRef.current = true;

        const connect = () => {
            if (!isMountedRef.current) return;

            const wsUrl = `ws://localhost:8080/ws?token=${encodeURIComponent(username)}`;
            console.log('Connecting to:', wsUrl);

            const ws = new WebSocket(wsUrl);
            wsRef.current = ws;

            ws.onopen = () => {
                if (isMountedRef.current) {
                    console.log('✅ WebSocket connected');
                    setIsConnected(true);
                    requestChats();
                }
            };

            ws.onmessage = (event) => {
                if (!isMountedRef.current) return;

                try {
                    const data = JSON.parse(event.data);
                    console.log('📨 Received:', data);

                    if (data.type === 'message') {
                        setMessagesMap(prev => {
                            const newMap = new Map(prev);
                            const existingMessages = newMap.get(data.chatId) || [];
                            const exists = existingMessages.some(m => m.timestamp === data.timestamp);
                            if (!exists) {
                                newMap.set(data.chatId, [...existingMessages, data]);
                            }
                            return newMap;
                        });

                        setChats(prev => {
                            const existingIndex = prev.findIndex(c => c.id === data.chatId);

                            if (existingIndex !== -1) {
                                const updated = [...prev];
                                updated[existingIndex] = {
                                    ...updated[existingIndex],
                                    lastMessage: {
                                        text: data.text,
                                        timestamp: data.timestamp,
                                        from: data.from
                                    },
                                    unreadCount: currentChatId === data.chatId ? 0 : (updated[existingIndex].unreadCount || 0) + 1
                                };
                                const [moved] = updated.splice(existingIndex, 1);
                                return [moved, ...updated];
                            } else {
                                requestChats();
                                return prev;
                            }
                        });

                    } else if (data.type === 'chats') {
                        console.log('📨 Получен список чатов:', data.chats?.length || 0);
                        setChats(data.chats?.map((c: any) => ({ ...c, unreadCount: 0 })) || []);

                        if (data.avatars) {
                            const avatarMap = new Map();
                            Object.entries(data.avatars).forEach(([key, value]) => {
                                avatarMap.set(key, value);
                            });
                            setAvatars(avatarMap);
                        }

                        const savedChatId = localStorage.getItem(`current_chat_${username}`);
                        if (savedChatId && data.chats?.some((c: any) => c.id === savedChatId) && !currentChatId) {
                            setCurrentChatId(savedChatId);
                        }
                    } else if (data.type === 'chat_created') {
                        console.log('✅ Chat created, requesting chats...');
                        requestChats();
                    } else if (data.type === 'connected') {
                        console.log('✅ Connected:', data.message);
                    }
                } catch (err) {
                    console.error('Parse error:', err);
                }
            };

            ws.onerror = (event) => {
                console.error('❌ WebSocket error:', event);
                if (isMountedRef.current) {
                    setIsConnected(false);
                }
            };

            ws.onclose = (event) => {
                console.log('🔌 WebSocket closed:', event.code, event.reason);
                if (isMountedRef.current) {
                    setIsConnected(false);

                    if (reconnectTimeoutRef.current) {
                        clearTimeout(reconnectTimeoutRef.current);
                    }
                    reconnectTimeoutRef.current = setTimeout(() => {
                        if (isMountedRef.current) {
                            console.log('🔄 Reconnecting...');
                            connect();
                        }
                    }, 2000);
                }
            };
        };

        connect();

        return () => {
            isMountedRef.current = false;
            if (reconnectTimeoutRef.current) {
                clearTimeout(reconnectTimeoutRef.current);
                reconnectTimeoutRef.current = null;
            }
            if (wsRef.current) {
                wsRef.current.onclose = null;
                wsRef.current.close();
                wsRef.current = null;
            }
        };
    }, [username, requestChats, currentChatId]);

    return {
        isConnected,
        messages: currentMessages,
        chats,
        avatars,
        currentChatId,
        sendMessage,
        startChat,
        switchChat
    };
}