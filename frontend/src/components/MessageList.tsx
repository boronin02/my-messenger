import React, { useEffect, useRef } from 'react';
import type { Message } from '../types/message';

interface MessageListProps {
    messages: Message[];
    currentUser: string;
}

export const MessageList: React.FC<MessageListProps> = ({ messages, currentUser }) => {
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const formatTime = (timestamp: string) => {
        try {
            const date = new Date(timestamp);
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        } catch {
            return '';
        }
    };

    const isSystemMessage = (msg: Message) => {
        return msg.type === 'join' || msg.type === 'leave' || msg.username === 'Система';
    };

    return (
        <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-gray-50">
            {messages.length === 0 && (
                <div className="text-center text-gray-400 mt-10">
                    Нет сообщений. Начните общение!
                </div>
            )}
            {messages.map((msg, idx) => {
                const isSystem = isSystemMessage(msg);
                const isOwn = msg.username === currentUser && !isSystem;

                if (isSystem) {
                    return (
                        <div key={idx} className="text-center">
                            <span className="text-xs text-gray-400 bg-gray-200 px-2 py-1 rounded">
                                {msg.text}
                            </span>
                        </div>
                    );
                }

                return (
                    <div
                        key={idx}
                        className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                    >
                        <div
                            className={`max-w-[70%] ${isOwn
                                    ? 'bg-blue-500 text-white'
                                    : 'bg-white text-gray-800'
                                } rounded-lg px-3 py-2 shadow-sm`}
                        >
                            {!isOwn && (
                                <div className="text-xs font-semibold mb-1 text-blue-600">
                                    {msg.username}
                                </div>
                            )}
                            <div className="break-words">{msg.text}</div>
                            <div
                                className={`text-xs mt-1 ${isOwn ? 'text-blue-100' : 'text-gray-400'
                                    }`}
                            >
                                {formatTime(msg.timestamp)}
                            </div>
                        </div>
                    </div>
                );
            })}
            <div ref={messagesEndRef} />
        </div>
    );
};