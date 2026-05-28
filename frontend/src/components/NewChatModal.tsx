import React, { useState, useEffect } from 'react';
import { X, Search, UserPlus, User, Loader2, MessageCircle, Users } from 'lucide-react';

interface User {
    username: string;
    isOnline: boolean;
}

interface NewChatModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSelectUser: (username: string) => void;
    currentUser: string;
}

export const NewChatModal: React.FC<NewChatModalProps> = ({
    isOpen,
    onClose,
    onSelectUser,
    currentUser
}) => {
    const [query, setQuery] = useState('');
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedUser, setSelectedUser] = useState<string | null>(null);

    useEffect(() => {
        const searchUsers = async () => {
            if (query.length < 2) {
                setUsers([]);
                return;
            }

            setLoading(true);
            try {
                const response = await fetch(`http://localhost:8080/search?q=${encodeURIComponent(query)}&current=${currentUser}`);
                const data = await response.json();
                setUsers(data.users || []);
            } catch (err) {
                console.error('Search error:', err);
            } finally {
                setLoading(false);
            }
        };

        const debounce = setTimeout(searchUsers, 300);
        return () => clearTimeout(debounce);
    }, [query, currentUser]);

    const handleSelect = (username: string) => {
        setSelectedUser(username);
        setTimeout(() => {
            onSelectUser(username);
            setSelectedUser(null);
            setQuery('');
        }, 300);
    };

    if (!isOpen) return null;

    const getAvatarColor = (username: string) => {
        const colors = [
            'from-pink-500 to-rose-500',
            'from-blue-500 to-cyan-500',
            'from-purple-500 to-indigo-500',
            'from-orange-500 to-red-500',
            'from-emerald-500 to-green-500',
            'from-violet-500 to-purple-500'
        ];
        const index = username.length % colors.length;
        return colors[index];
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden" onClick={(e) => e.stopPropagation()}>
                {/* Header */}
                <div className="bg-gradient-to-r from-indigo-500 to-purple-600 px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <MessageCircle className="w-5 h-5 text-white" />
                        <h2 className="text-white font-semibold text-lg">Новый чат</h2>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1 hover:bg-white/20 rounded-lg transition-colors"
                    >
                        <X className="w-5 h-5 text-white" />
                    </button>
                </div>

                {/* Подсказка */}
                <div className="bg-indigo-50 px-6 py-3 border-b border-indigo-100">
                    <div className="flex items-center gap-2 text-indigo-600 text-sm">
                        <Users className="w-4 h-4" />
                        <span>Выберите, кому хотели бы написать</span>
                    </div>
                </div>

                {/* Поиск */}
                <div className="p-4 border-b border-gray-100">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Введите имя пользователя..."
                            className="w-full pl-9 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
                            autoFocus
                        />
                    </div>
                </div>

                {/* Список пользователей */}
                <div className="max-h-96 overflow-y-auto">
                    {query.length < 2 ? (
                        <div className="p-8 text-center">
                            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                                <User className="w-8 h-8 text-gray-300" />
                            </div>
                            <p className="text-gray-400 text-sm">Введите имя для поиска</p>
                            <p className="text-gray-300 text-xs mt-1">Начните вводить имя пользователя</p>
                        </div>
                    ) : loading ? (
                        <div className="p-8 text-center">
                            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mx-auto mb-2" />
                            <p className="text-gray-400 text-sm">Поиск...</p>
                        </div>
                    ) : users.length > 0 ? (
                        <div className="divide-y divide-gray-50">
                            {users.map(user => (
                                <button
                                    key={user.username}
                                    onClick={() => handleSelect(user.username)}
                                    disabled={selectedUser === user.username}
                                    className="w-full flex items-center gap-3 p-4 hover:bg-gradient-to-r hover:from-indigo-50 hover:to-purple-50 transition-all group"
                                >
                                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${getAvatarColor(user.username)} flex items-center justify-center text-white font-bold text-lg shadow-sm group-hover:scale-105 transition-transform`}>
                                        {user.username.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="flex-1 text-left">
                                        <div className="font-semibold text-gray-800">{user.username}</div>
                                        <div className="flex items-center gap-1 mt-0.5">
                                            <div className={`w-1.5 h-1.5 rounded-full ${user.isOnline ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                                            <span className={`text-xs ${user.isOnline ? 'text-green-600' : 'text-gray-400'}`}>
                                                {user.isOnline ? 'В сети' : 'Не в сети'}
                                            </span>
                                        </div>
                                    </div>
                                    {selectedUser === user.username ? (
                                        <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />
                                    ) : (
                                        <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                                            <UserPlus className="w-5 h-5 text-indigo-500" />
                                        </div>
                                    )}
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className="p-8 text-center">
                            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                                <User className="w-8 h-8 text-gray-300" />
                            </div>
                            <p className="text-gray-400 text-sm">Пользователи не найдены</p>
                            <p className="text-gray-300 text-xs mt-1">Попробуйте другое имя</p>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="p-4 bg-gray-50 border-t border-gray-100">
                    <p className="text-xs text-gray-400 text-center">
                        Нажмите на пользователя, чтобы начать чат
                    </p>
                </div>
            </div>
        </div>
    );
};