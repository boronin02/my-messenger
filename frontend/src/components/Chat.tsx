import React, { useState, useRef, useEffect } from 'react';
import { useWebSocket } from '../hooks/useWebSocket';
import { ChatList } from './ChatList';
import { UserSearch } from './UserSearch';
import { Profile } from './Profile';
import { LogOut, Wifi, WifiOff, Send, Plus, X } from 'lucide-react';

interface ChatProps {
    username: string;
    onLogout: () => void;
}

export const Chat: React.FC<ChatProps> = ({ username, onLogout }) => {
    const [input, setInput] = useState('');
    const [showNewChatModal, setShowNewChatModal] = useState(false);
    const [showProfile, setShowProfile] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const {
        isConnected,
        messages,
        chats,
        currentChatId,
        sendMessage,
        startChat,
        switchChat
    } = useWebSocket(username);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    // Обработчик ESC - закрываем текущий чат
    useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (showProfile) {
                    setShowProfile(false);
                } else if (currentChatId) {
                    switchChat(null);
                }
            }
        };

        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [currentChatId, switchChat, showProfile]);

    const handleSend = (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || !currentChatId) return;

        const currentChat = chats.find(c => c.id === currentChatId);
        if (!currentChat) return;

        const recipient = currentChat.members.find(m => m !== username);
        if (recipient) {
            sendMessage(input.trim(), recipient);
            setInput('');
        }
    };

    const handleStartChat = async (targetUsername: string) => {
        await startChat(targetUsername);
        setShowNewChatModal(false);
    };

    const handleCloseChat = () => {
        console.log('Close chat button clicked');
        switchChat(null);
    };

    const formatTime = (timestamp: string) => {
        try {
            const date = new Date(timestamp);
            const now = new Date();
            const diffMs = now.getTime() - date.getTime();
            const diffMins = Math.floor(diffMs / 60000);

            if (diffMins < 1) return 'Только что';
            if (diffMins < 60) return `${diffMins} мин назад`;
            if (diffMins < 1440) return `${Math.floor(diffMins / 60)} ч назад`;
            return date.toLocaleDateString();
        } catch {
            return '';
        }
    };

    const currentChat = chats.find(c => c.id === currentChatId);
    const chatName = currentChat?.type === 'group'
        ? currentChat.name
        : currentChat?.members.find(m => m !== username) || 'Чат';

    return (
        <>
            <div className="chat-container">
                {/* Sidebar */}
                <div className="chat-sidebar">
                    <div className="sidebar-header">
                        <div className="sidebar-header-top">
                            <div className="sidebar-title">ВтелеГрамм</div>
                            <div style={{ display: 'flex', gap: '4px' }}>
                                <button onClick={() => setShowNewChatModal(true)} className="icon-button" title="Новый чат">
                                    <Plus size={20} />
                                </button>
                                <button onClick={onLogout} className="icon-button">
                                    <LogOut size={20} />
                                </button>
                            </div>
                        </div>
                        <div className="sidebar-status">
                            {isConnected ? (
                                <><Wifi size={14} /><span>Подключено</span></>
                            ) : (
                                <><WifiOff size={14} /><span>Переподключение...</span></>
                            )}
                        </div>
                    </div>

                    <UserSearch currentUser={username} onStartChat={handleStartChat} />

                    <ChatList
                        chats={chats}
                        currentChatId={currentChatId || ''}
                        onSwitchChat={switchChat}
                        currentUser={username}
                    />

                    <div className="sidebar-footer">
                        <button
                            onClick={() => setShowProfile(true)}
                            className="user-info"
                            style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '12px', padding: '12px' }}
                        >
                            <div className="user-avatar">{username.charAt(0).toUpperCase()}</div>
                            <div className="user-details" style={{ flex: 1, textAlign: 'left' }}>
                                <div className="user-name">{username}</div>
                                <div className="user-status">В сети</div>
                            </div>
                        </button>
                        <div className="shortcut-hint">
                            ESC → закрыть чат
                        </div>
                    </div>
                </div>

                {/* Main Chat Area */}
                <div className="chat-main">
                    {!currentChatId ? (
                        <div className="empty-chat">
                            <div className="empty-chat-content">
                                <div className="empty-chat-icon">💬</div>
                                <h3>Выберите чат</h3>
                                <p>Нажмите на чат слева или найдите пользователя</p>
                                <p className="shortcut-hint" style={{ marginTop: '16px' }}>
                                    ESC → закрыть чат
                                </p>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="chat-header">
                                <div className="chat-user-info">
                                    <div className="chat-avatar">{chatName.charAt(0).toUpperCase()}</div>
                                    <div>
                                        <div className="chat-user-name">{chatName}</div>
                                        <div className="chat-user-status">{messages.length} сообщений</div>
                                    </div>
                                </div>
                                <button
                                    onClick={handleCloseChat}
                                    className="close-chat-button"
                                    title="Закрыть чат (ESC)"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <div className="messages-area">
                                {messages.length === 0 ? (
                                    <div className="empty-messages">
                                        <div className="empty-messages-icon">💬</div>
                                        <p>Нет сообщений</p>
                                        <p className="empty-messages-hint">Напишите что-нибудь!</p>
                                    </div>
                                ) : (
                                    messages.map((msg, idx) => {
                                        const isOwn = msg.from === username;
                                        return (
                                            <div key={idx} className={`message ${isOwn ? 'message-own' : 'message-other'}`}>
                                                <div className={`message-bubble ${isOwn ? 'message-bubble-own' : 'message-bubble-other'}`}>
                                                    {!isOwn && <div className="message-sender">{msg.from}</div>}
                                                    <div className="message-text">{msg.text}</div>
                                                    <div className="message-time">{formatTime(msg.timestamp)}</div>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                                <div ref={messagesEndRef} />
                            </div>

                            <div className="input-area">
                                <form onSubmit={handleSend} className="input-form">
                                    <input
                                        type="text"
                                        value={input}
                                        onChange={(e) => setInput(e.target.value)}
                                        placeholder="Сообщение..."
                                        disabled={!isConnected}
                                        className="input-field"
                                    />
                                    <button type="submit" disabled={!isConnected || !input.trim()} className="send-button">
                                        <Send size={20} />
                                    </button>
                                </form>
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Модальное окно нового чата */}
            {showNewChatModal && (
                <div className="modal-overlay" onClick={() => setShowNewChatModal(false)}>
                    <div className="modal-container" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3>Новый чат</h3>
                            <button onClick={() => setShowNewChatModal(false)} className="modal-close">
                                <X size={18} />
                            </button>
                        </div>
                        <div className="modal-body">
                            <UserSearch currentUser={username} onStartChat={handleStartChat} />
                        </div>
                    </div>
                </div>
            )}

            {/* Профиль */}
            {showProfile && (
                <Profile
                    username={username}
                    onLogout={() => {
                        setShowProfile(false);
                        onLogout();
                    }}
                    onClose={() => setShowProfile(false)}
                />
            )}

            <style>{`
                .modal-overlay {
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: rgba(0, 0, 0, 0.5);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    z-index: 1000;
                }

                .modal-container {
                    background: white;
                    border-radius: 20px;
                    width: 90%;
                    max-width: 400px;
                    overflow: hidden;
                    box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
                }

                .modal-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 16px 20px;
                    border-bottom: 1px solid #f0f0f0;
                }

                .modal-header h3 {
                    margin: 0;
                    font-size: 18px;
                    font-weight: 600;
                    color: #1a1a2e;
                }

                .modal-close {
                    background: none;
                    border: none;
                    cursor: pointer;
                    padding: 4px;
                    border-radius: 8px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: #999;
                    transition: all 0.2s;
                }

                .modal-close:hover {
                    background: #f0f0f0;
                }

                .modal-body {
                    padding: 20px;
                }
            `}</style>
        </>
    );
};