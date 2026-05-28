import React, { useState, useEffect } from 'react';
import { Search, UserPlus, User, X, Loader2 } from 'lucide-react';

interface User {
    username: string;
    isOnline: boolean;
    createdAt?: string;
}

interface UserSearchProps {
    currentUser: string;
    onStartChat: (username: string) => Promise<void> | void;
}

export const UserSearch: React.FC<UserSearchProps> = ({ currentUser, onStartChat }) => {
    const [query, setQuery] = useState('');
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(false);
    const [showResults, setShowResults] = useState(false);
    const [startingChat, setStartingChat] = useState<string | null>(null);

    useEffect(() => {
        const searchUsers = async () => {
            if (query.length < 2) {
                setUsers([]);
                return;
            }

            setLoading(true);
            try {
                const response = await fetch(`http://localhost:8080/search/users?q=${encodeURIComponent(query)}&current=${currentUser}`);
                const data = await response.json();
                setUsers(data.users || []);
                setShowResults(true);
            } catch (err) {
                console.error('Search error:', err);
            } finally {
                setLoading(false);
            }
        };

        const debounce = setTimeout(searchUsers, 300);
        return () => clearTimeout(debounce);
    }, [query, currentUser]);

    const handleStartChat = async (username: string) => {
        setStartingChat(username);
        try {
            await onStartChat(username);
            setQuery('');
            setShowResults(false);
        } catch (err) {
            console.error('Failed to start chat:', err);
        } finally {
            setStartingChat(null);
        }
    };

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
        <div className="user-search-container">
            <div className="search-wrapper">
                <Search className="search-icon" size={18} />
                <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Поиск по username..."
                    className="search-input"
                />
                {query && (
                    <button onClick={() => setQuery('')} className="search-clear">
                        <X size={16} />
                    </button>
                )}
            </div>

            {showResults && query.length >= 2 && (
                <div className="search-results">
                    <div className="results-header">
                        <span>Найдено: {users.length}</span>
                    </div>

                    {loading ? (
                        <div className="results-loading">
                            <Loader2 className="animate-spin" size={24} />
                            <span>Поиск...</span>
                        </div>
                    ) : users.length > 0 ? (
                        users.map(user => (
                            <button
                                key={user.username}
                                onClick={() => handleStartChat(user.username)}
                                disabled={startingChat === user.username}
                                className="result-item"
                            >
                                <div className={`result-avatar ${getAvatarColor(user.username)}`}>
                                    {user.username.charAt(0).toUpperCase()}
                                </div>
                                <div className="result-info">
                                    <div className="result-name">{user.username}</div>
                                    <div className="result-status">
                                        <span className={`status-dot ${user.isOnline ? 'online' : 'offline'}`} />
                                        {user.isOnline ? 'В сети' : 'Не в сети'}
                                    </div>
                                </div>
                                {startingChat === user.username ? (
                                    <Loader2 className="animate-spin" size={18} />
                                ) : (
                                    <UserPlus size={18} className="result-action" />
                                )}
                            </button>
                        ))
                    ) : (
                        <div className="results-empty">
                            <User size={32} />
                            <p>Пользователи не найдены</p>
                            <span>Попробуйте другой запрос</span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};