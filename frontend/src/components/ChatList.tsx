import React from 'react';
import { MessageCircle, Users, Clock, Pin, Bell } from 'lucide-react';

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
    pinned?: boolean;
    muted?: boolean;
}

interface ChatListProps {
    chats: Chat[];
    currentChatId: string;
    onSwitchChat: (chatId: string) => void;
    currentUser: string;
    avatars?: Map<string, string>;
}

export const ChatList: React.FC<ChatListProps> = ({
    chats,
    currentChatId,
    onSwitchChat,
    currentUser,
    avatars = new Map()
}) => {
    const formatTime = (timestamp?: string) => {
        if (!timestamp) return '';
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'только что';
        if (diffMins < 60) return `${diffMins} мин`;
        if (diffHours < 24) return `${diffHours} ч`;
        if (diffDays < 7) return `${diffDays} д`;
        return date.toLocaleDateString();
    };

    const getChatName = (chat: Chat) => {
        if (chat.type === 'group') {
            return chat.name;
        }
        const otherUser = chat.members.find(m => m !== currentUser);
        return otherUser || 'Чат';
    };

    const getChatAvatar = (chat: Chat) => {
        if (chat.type === 'group') {
            return {
                type: 'group',
                content: <Users size={24} />,
                bg: 'linear-gradient(135deg, #10b981, #14b8a6)'
            };
        }

        const otherUser = chat.members.find(m => m !== currentUser);
        const avatarUrl = otherUser ? avatars.get(otherUser) : null;

        if (avatarUrl) {
            return {
                type: 'image',
                content: avatarUrl,
                bg: 'transparent'
            };
        }

        const letter = otherUser?.charAt(0).toUpperCase() || '?';
        const colors = [
            'linear-gradient(135deg, #ec4899, #f43f5e)',
            'linear-gradient(135deg, #3b82f6, #06b6d4)',
            'linear-gradient(135deg, #8b5cf6, #6366f1)',
            'linear-gradient(135deg, #f59e0b, #ef4444)',
            'linear-gradient(135deg, #10b981, #14b8a6)',
            'linear-gradient(135deg, #d946ef, #c026d3)'
        ];
        const index = (otherUser?.length || 0) % colors.length;

        return {
            type: 'letter',
            content: letter,
            bg: colors[index]
        };
    };

    const sortedChats = [...chats].sort((a, b) => {
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        const timeA = a.lastMessage?.timestamp || a.createdAt;
        const timeB = b.lastMessage?.timestamp || b.createdAt;
        return new Date(timeB).getTime() - new Date(timeA).getTime();
    });

    return (
        <div style={{ flex: 1, overflowY: 'auto' }}>
            <div style={{ padding: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', marginBottom: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ width: '32px', height: '32px', background: 'linear-gradient(135deg, #667eea, #764ba2)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <MessageCircle size={16} color="white" />
                        </div>
                        <h2 style={{ fontWeight: 600, color: '#1f2937', fontSize: '18px' }}>Чаты</h2>
                    </div>
                    <span style={{ fontSize: '12px', color: '#9ca3af', background: '#f3f4f6', padding: '2px 8px', borderRadius: '20px' }}>
                        {chats.length}
                    </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    {sortedChats.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '48px 0' }}>
                            <div style={{ width: '64px', height: '64px', background: '#f3f4f6', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
                                <MessageCircle size={32} color="#d1d5db" />
                            </div>
                            <p style={{ color: '#9ca3af', fontSize: '14px' }}>Нет чатов</p>
                            <p style={{ color: '#d1d5db', fontSize: '12px', marginTop: '4px' }}>Найдите пользователя<br />и начните общение</p>
                        </div>
                    ) : (
                        sortedChats.map(chat => {
                            const isActive = currentChatId === chat.id;
                            const chatName = getChatName(chat);
                            const lastMessage = chat.lastMessage?.text || 'Нет сообщений';
                            const time = formatTime(chat.lastMessage?.timestamp);
                            const isUnread = chat.unreadCount && chat.unreadCount > 0;
                            const avatar = getChatAvatar(chat);

                            return (
                                <div
                                    key={chat.id}
                                    style={{
                                        position: 'relative',
                                        borderRadius: '12px',
                                        transition: 'all 0.2s',
                                        background: isActive ? 'linear-gradient(135deg, #f0f9ff, #faf5ff)' : 'transparent',
                                        boxShadow: isActive ? '0 1px 2px 0 rgba(0, 0, 0, 0.05)' : 'none'
                                    }}
                                >
                                    {chat.pinned && (
                                        <div style={{ position: 'absolute', left: '4px', top: '50%', transform: 'translateY(-50%)' }}>
                                            <Pin size={12} color="#9ca3af" style={{ transform: 'rotate(45deg)' }} />
                                        </div>
                                    )}

                                    <button
                                        onClick={() => onSwitchChat(chat.id)}
                                        style={{
                                            width: '100%',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '12px',
                                            padding: '12px',
                                            paddingLeft: chat.pinned ? '24px' : '12px',
                                            border: 'none',
                                            background: 'transparent',
                                            cursor: 'pointer',
                                            borderRadius: '12px',
                                            transition: 'all 0.2s'
                                        }}
                                        onMouseEnter={(e) => {
                                            if (!isActive) {
                                                e.currentTarget.style.background = '#f9fafb';
                                            }
                                        }}
                                        onMouseLeave={(e) => {
                                            if (!isActive) {
                                                e.currentTarget.style.background = 'transparent';
                                            }
                                        }}
                                    >
                                        {/* Avatar */}
                                        <div style={{ position: 'relative' }}>
                                            {avatar.type === 'image' ? (
                                                <img
                                                    src={avatar.content}
                                                    alt={chatName}
                                                    style={{
                                                        width: '48px',
                                                        height: '48px',
                                                        borderRadius: '12px',
                                                        objectFit: 'cover',
                                                        boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)',
                                                        outline: isActive ? '2px solid #818cf8' : 'none',
                                                        outlineOffset: '2px'
                                                    }}
                                                />
                                            ) : avatar.type === 'group' ? (
                                                <div style={{
                                                    width: '48px',
                                                    height: '48px',
                                                    borderRadius: '12px',
                                                    background: avatar.bg,
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    color: 'white',
                                                    boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)',
                                                    outline: isActive ? '2px solid #818cf8' : 'none',
                                                    outlineOffset: '2px'
                                                }}>
                                                    {avatar.content}
                                                </div>
                                            ) : (
                                                <div style={{
                                                    width: '48px',
                                                    height: '48px',
                                                    borderRadius: '12px',
                                                    background: avatar.bg,
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    color: 'white',
                                                    fontWeight: 'bold',
                                                    fontSize: '20px',
                                                    boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)',
                                                    outline: isActive ? '2px solid #818cf8' : 'none',
                                                    outlineOffset: '2px'
                                                }}>
                                                    {avatar.content}
                                                </div>
                                            )}
                                            {chat.type === 'private' && (
                                                <div style={{
                                                    position: 'absolute',
                                                    bottom: '-2px',
                                                    right: '-2px',
                                                    width: '12px',
                                                    height: '12px',
                                                    background: '#10b981',
                                                    borderRadius: '50%',
                                                    border: '2px solid white'
                                                }}></div>
                                            )}
                                        </div>

                                        {/* Chat info */}
                                        <div style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                                <h3 style={{
                                                    fontWeight: isUnread ? 700 : 500,
                                                    color: isActive ? '#7c3aed' : '#1f2937',
                                                    fontSize: '15px',
                                                    overflow: 'hidden',
                                                    textOverflow: 'ellipsis',
                                                    whiteSpace: 'nowrap'
                                                }}>
                                                    {chatName}
                                                </h3>
                                                {time && (
                                                    <span style={{ fontSize: '10px', color: '#9ca3af', display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                                                        <Clock size={10} />
                                                        {time}
                                                    </span>
                                                )}
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginTop: '4px' }}>
                                                <p style={{
                                                    fontSize: '13px',
                                                    overflow: 'hidden',
                                                    textOverflow: 'ellipsis',
                                                    whiteSpace: 'nowrap',
                                                    color: isActive ? '#8b5cf6' : '#6b7280',
                                                    fontWeight: isUnread ? 500 : 400
                                                }}>
                                                    {lastMessage.length > 35 ? lastMessage.slice(0, 35) + '...' : lastMessage}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Unread badge */}
                                        {isUnread && (
                                            <div style={{ flexShrink: 0 }}>
                                                <div style={{
                                                    minWidth: '20px',
                                                    height: '20px',
                                                    background: '#3390ec',
                                                    borderRadius: '20px',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    padding: '0 6px'
                                                }}>
                                                    <span style={{ fontSize: '11px', color: 'white', fontWeight: 600 }}>
                                                        {chat.unreadCount > 99 ? '99+' : chat.unreadCount}
                                                    </span>
                                                </div>
                                            </div>
                                        )}

                                        {chat.muted && (
                                            <Bell size={16} color="#9ca3af" style={{ flexShrink: 0 }} />
                                        )}
                                    </button>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
        </div>
    );
};