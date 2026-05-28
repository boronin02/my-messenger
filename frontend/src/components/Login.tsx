import React, { useState } from 'react';

interface LoginProps {
    onLogin: (username: string) => void;
}

export const Login: React.FC<LoginProps> = ({ onLogin }) => {
    const [username, setUsername] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = username.trim();
        if (!trimmed) {
            setError('Введите имя пользователя');
            return;
        }
        if (trimmed.length < 2) {
            setError('Имя должно содержать минимум 2 символа');
            return;
        }
        if (trimmed.length > 30) {
            setError('Имя не должно превышать 30 символов');
            return;
        }
        onLogin(trimmed);
    };

    return (
        <div className="login-container">
            <div className="login-card">
                <div className="login-icon">
                    <div className="login-icon-box">
                        <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                    </div>
                </div>

                <h1 className="login-title">Messenger</h1>
                <p className="login-subtitle">Защищенный чат с шифрованием</p>

                <form onSubmit={handleSubmit}>
                    <input
                        type="text"
                        value={username}
                        onChange={(e) => {
                            setUsername(e.target.value);
                            setError('');
                        }}
                        placeholder="Ваше имя"
                        className="login-input"
                        autoFocus
                    />

                    {error && (
                        <div className="login-error">
                            {error}
                        </div>
                    )}

                    <button type="submit" className="login-button">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                        </svg>
                        Войти в чат
                    </button>
                </form>

                <div className="info-grid">
                    <div className="info-card">
                        <svg className="w-4 h-4 text-white/70 mx-auto mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                        </svg>
                        <p className="info-text">Общайтесь с друзьями</p>
                    </div>
                    <div className="info-card">
                        <svg className="w-4 h-4 text-white/70 mx-auto mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                        <p className="info-text">Безопасное общение</p>
                    </div>
                </div>

                <div className="hint-text">
                    Откройте несколько окон браузера<br />для общения от разных пользователей
                </div>
            </div>
        </div>
    );
};