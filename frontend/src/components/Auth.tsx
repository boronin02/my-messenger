import React, { useState } from 'react';
import { MessageCircle, UserPlus, LogIn, User, Lock, Eye, EyeOff, Check, X, Sparkles, Shield, Zap } from 'lucide-react';

interface AuthProps {
    onLogin: (username: string, token: string) => void;
}

export const Auth: React.FC<AuthProps> = ({ onLogin }) => {
    const [isLogin, setIsLogin] = useState(true);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [usernameValid, setUsernameValid] = useState<boolean | null>(null);
    const [checkingUsername, setCheckingUsername] = useState(false);

    // Проверка username
    const checkUsername = async (value: string) => {
        if (value.length < 3) {
            setUsernameValid(null);
            return;
        }

        setCheckingUsername(true);
        try {
            const response = await fetch(`http://localhost:8080/search/user?username=${encodeURIComponent(value)}&current=`);
            const data = await response.json();
            setUsernameValid(!data.user);
        } catch {
            setUsernameValid(null);
        } finally {
            setCheckingUsername(false);
        }
    };

    const handleUsernameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value.replace(/[^a-zA-Z0-9_]/g, '');
        setUsername(value);
        if (!isLogin) {
            checkUsername(value);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        const endpoint = isLogin ? '/login' : '/register';

        try {
            const response = await fetch(`http://localhost:8080${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
            });

            let data;
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                data = await response.json();
            } else {
                const text = await response.text();
                throw new Error(text || 'Ошибка сервера');
            }

            if (response.ok && data.success) {
                onLogin(username, username);
            } else {
                setError(data.message || (isLogin ? 'Неверное имя или пароль' : 'Пользователь уже существует'));
            }
        } catch (err: any) {
            setError(err.message || 'Не удалось подключиться к серверу');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">
            {/* Фоновые элементы */}
            <div className="auth-bg">
                <div className="auth-bg-gradient"></div>
                <div className="auth-bg-particles">
                    <div className="particle particle-1"></div>
                    <div className="particle particle-2"></div>
                    <div className="particle particle-3"></div>
                    <div className="particle particle-4"></div>
                    <div className="particle particle-5"></div>
                </div>
            </div>

            {/* Основной контент */}
            <div className="auth-container">
                <div className="auth-card">
                    {/* Логотип */}
                    <div className="auth-logo">
                        <div className="auth-logo-icon">
                            <MessageCircle size={32} />
                        </div>
                        <h1 className="auth-logo-text">Messenger</h1>
                    </div>

                    {/* Форма */}
                    <div className="auth-form-container">
                        <div className="auth-header">
                            <h2 className="auth-title">
                                {isLogin ? 'Добро пожаловать!' : 'Создайте аккаунт'}
                            </h2>
                            <p className="auth-subtitle">
                                {isLogin
                                    ? 'Войдите, чтобы продолжить общение'
                                    : 'Зарегистрируйтесь и начните общаться'}
                            </p>
                        </div>

                        <form onSubmit={handleSubmit} className="auth-form">
                            {/* Username поле */}
                            <div className="input-group">
                                <div className="input-icon">
                                    <User size={18} />
                                </div>
                                <input
                                    type="text"
                                    value={username}
                                    onChange={handleUsernameChange}
                                    placeholder="Имя пользователя"
                                    className={`auth-input ${!isLogin && usernameValid === false ? 'input-error' : ''}`}
                                    required
                                    disabled={loading}
                                />
                                {!isLogin && username && (
                                    <div className="input-check">
                                        {checkingUsername ? (
                                            <div className="spinner-small" />
                                        ) : usernameValid === true ? (
                                            <Check size={18} className="check-success" />
                                        ) : usernameValid === false ? (
                                            <X size={18} className="check-error" />
                                        ) : null}
                                    </div>
                                )}
                            </div>

                            {/* Подсказки для username */}
                            {!isLogin && username && (
                                <div className="input-hints">
                                    {username.length < 3 && username.length > 0 && (
                                        <div className="hint error">Минимум 3 символа</div>
                                    )}
                                    {usernameValid === true && (
                                        <div className="hint success">✓ Имя доступно</div>
                                    )}
                                    {usernameValid === false && (
                                        <div className="hint error">✗ Пользователь уже существует</div>
                                    )}
                                </div>
                            )}

                            {/* Password поле */}
                            <div className="input-group">
                                <div className="input-icon">
                                    <Lock size={18} />
                                </div>
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Пароль"
                                    className="auth-input"
                                    required
                                    disabled={loading}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="password-toggle"
                                >
                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>

                            {/* Подсказки для пароля */}
                            {!isLogin && password && password.length < 4 && (
                                <div className="input-hints">
                                    <div className="hint error">Пароль должен быть не менее 4 символов</div>
                                </div>
                            )}

                            {/* Ошибка */}
                            {error && (
                                <div className="auth-error">
                                    {error}
                                </div>
                            )}

                            {/* Кнопка отправки */}
                            <button
                                type="submit"
                                disabled={loading || (!isLogin && usernameValid !== true) || (!isLogin && password.length < 4)}
                                className="auth-submit"
                            >
                                {loading ? (
                                    <div className="spinner" />
                                ) : isLogin ? (
                                    <>
                                        <LogIn size={18} />
                                        <span>Войти</span>
                                    </>
                                ) : (
                                    <>
                                        <UserPlus size={18} />
                                        <span>Зарегистрироваться</span>
                                    </>
                                )}
                            </button>
                        </form>

                        {/* Переключение между входом и регистрацией */}
                        <div className="auth-switch-container">
                            <button
                                onClick={() => {
                                    setIsLogin(!isLogin);
                                    setError('');
                                    setUsernameValid(null);
                                }}
                                className="auth-switch"
                                disabled={loading}
                            >
                                {isLogin ? 'Создать новый аккаунт' : 'Уже есть аккаунт? Войти'}
                            </button>
                        </div>

                        {/* Демо-аккаунты */}
                        <div className="demo-section">
                            <div className="demo-divider">
                                <span className="demo-divider-text">Или войдите с демо-аккаунтом</span>
                            </div>
                            <div className="demo-buttons">
                                <button
                                    className="demo-btn"
                                    onClick={() => { setUsername('alex'); setPassword('123'); }}
                                >
                                    <div className="demo-avatar">A</div>
                                    <span>alex</span>
                                </button>
                                <button
                                    className="demo-btn"
                                    onClick={() => { setUsername('maria'); setPassword('123'); }}
                                >
                                    <div className="demo-avatar">M</div>
                                    <span>maria</span>
                                </button>
                                <button
                                    className="demo-btn"
                                    onClick={() => { setUsername('admin'); setPassword('123'); }}
                                >
                                    <div className="demo-avatar">Ad</div>
                                    <span>admin</span>
                                </button>
                            </div>
                        </div>

                        {/* Преимущества */}
                        <div className="features">
                            <div className="feature">
                                <Shield size={14} />
                                <span>Безопасное общение</span>
                            </div>
                            <div className="feature">
                                <Zap size={14} />
                                <span>Мгновенные сообщения</span>
                            </div>
                            <div className="feature">
                                <Sparkles size={14} />
                                <span>Сквозное шифрование</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <style>{`
                /* Стили страницы авторизации */
                .auth-page {
                    min-height: 100vh;
                    position: relative;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                }

                /* Фоновые элементы */
                .auth-bg {
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    z-index: 0;
                    overflow: hidden;
                }

                .auth-bg-gradient {
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                }

                .auth-bg-particles {
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                }

                .particle {
                    position: absolute;
                    background: rgba(255, 255, 255, 0.1);
                    border-radius: 50%;
                    animation: float 20s infinite ease-in-out;
                }

                .particle-1 { width: 300px; height: 300px; top: -100px; left: -100px; animation-delay: 0s; }
                .particle-2 { width: 200px; height: 200px; bottom: -50px; right: -50px; animation-delay: 5s; }
                .particle-3 { width: 150px; height: 150px; top: 50%; left: 10%; animation-delay: 2s; }
                .particle-4 { width: 100px; height: 100px; bottom: 20%; right: 15%; animation-delay: 7s; }
                .particle-5 { width: 250px; height: 250px; top: 20%; right: -80px; animation-delay: 3s; }

                @keyframes float {
                    0%, 100% { transform: translate(0, 0) rotate(0deg); }
                    33% { transform: translate(30px, -30px) rotate(120deg); }
                    66% { transform: translate(-20px, 20px) rotate(240deg); }
                }

                /* Контейнер */
                .auth-container {
                    position: relative;
                    z-index: 1;
                    width: 100%;
                    max-width: 480px;
                    margin: 20px;
                }

                /* Карточка */
                .auth-card {
                    background: rgba(255, 255, 255, 0.98);
                    border-radius: 32px;
                    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
                    overflow: hidden;
                    backdrop-filter: blur(10px);
                    transition: transform 0.3s ease;
                }

                .auth-card:hover {
                    transform: translateY(-4px);
                }

                /* Логотип */
                .auth-logo {
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    padding: 32px;
                    text-align: center;
                }

                .auth-logo-icon {
                    width: 64px;
                    height: 64px;
                    background: rgba(255, 255, 255, 0.2);
                    border-radius: 20px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    margin: 0 auto 16px;
                    color: white;
                }

                .auth-logo-text {
                    font-size: 28px;
                    font-weight: 700;
                    color: white;
                    margin: 0;
                    letter-spacing: -0.5px;
                }

                /* Форма */
                .auth-form-container {
                    padding: 32px;
                }

                .auth-header {
                    text-align: center;
                    margin-bottom: 32px;
                }

                .auth-title {
                    font-size: 24px;
                    font-weight: 600;
                    color: #1a1a2e;
                    margin: 0 0 8px 0;
                }

                .auth-subtitle {
                    font-size: 14px;
                    color: #666;
                    margin: 0;
                }

                /* Input группы */
                .input-group {
                    position: relative;
                    margin-bottom: 16px;
                }

                .input-icon {
                    position: absolute;
                    left: 16px;
                    top: 50%;
                    transform: translateY(-50%);
                    color: #999;
                    pointer-events: none;
                }

                .auth-input {
                    width: 100%;
                    padding: 14px 16px 14px 48px;
                    font-size: 15px;
                    border: 1px solid #e0e0e0;
                    border-radius: 16px;
                    outline: none;
                    transition: all 0.3s ease;
                    background: #f8f9fa;
                }

                .auth-input:focus {
                    border-color: #667eea;
                    box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
                    background: white;
                }

                .auth-input.input-error {
                    border-color: #f44336;
                }

                .input-check {
                    position: absolute;
                    right: 16px;
                    top: 50%;
                    transform: translateY(-50%);
                }

                .check-success { color: #4caf50; }
                .check-error { color: #f44336; }

                .password-toggle {
                    position: absolute;
                    right: 16px;
                    top: 50%;
                    transform: translateY(-50%);
                    background: none;
                    border: none;
                    cursor: pointer;
                    color: #999;
                    padding: 0;
                }

                /* Подсказки */
                .input-hints {
                    margin-top: -8px;
                    margin-bottom: 16px;
                }

                .hint {
                    font-size: 12px;
                    padding: 4px 0;
                }

                .hint.success { color: #4caf50; }
                .hint.error { color: #f44336; }

                /* Ошибка */
                .auth-error {
                    background: #ffebee;
                    color: #f44336;
                    padding: 12px 16px;
                    border-radius: 12px;
                    font-size: 13px;
                    margin-bottom: 20px;
                    text-align: center;
                }

                /* Кнопка отправки */
                .auth-submit {
                    width: 100%;
                    padding: 14px;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                    border: none;
                    border-radius: 16px;
                    font-size: 16px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: all 0.3s ease;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                }

                .auth-submit:hover:not(:disabled) {
                    transform: translateY(-2px);
                    box-shadow: 0 10px 20px -5px rgba(102, 126, 234, 0.4);
                }

                .auth-submit:disabled {
                    opacity: 0.6;
                    cursor: not-allowed;
                }

                .spinner {
                    width: 20px;
                    height: 20px;
                    border: 2px solid rgba(255, 255, 255, 0.3);
                    border-top-color: white;
                    border-radius: 50%;
                    animation: spin 0.8s linear infinite;
                }

                .spinner-small {
                    width: 16px;
                    height: 16px;
                    border: 2px solid #e0e0e0;
                    border-top-color: #667eea;
                    border-radius: 50%;
                    animation: spin 0.8s linear infinite;
                }

                @keyframes spin {
                    to { transform: rotate(360deg); }
                }

                /* Переключение */
                .auth-switch-container {
                    text-align: center;
                    margin: 24px 0;
                }

                .auth-switch {
                    background: none;
                    border: none;
                    color: #667eea;
                    font-size: 14px;
                    cursor: pointer;
                    transition: opacity 0.3s;
                }

                .auth-switch:hover {
                    opacity: 0.8;
                }

                /* Демо-аккаунты */
                .demo-section {
                    margin-top: 24px;
                }

                .demo-divider {
                    text-align: center;
                    margin-bottom: 20px;
                    position: relative;
                }

                .demo-divider::before {
                    content: '';
                    position: absolute;
                    left: 0;
                    top: 50%;
                    width: 100%;
                    height: 1px;
                    background: #e0e0e0;
                }

                .demo-divider-text {
                    background: white;
                    padding: 0 12px;
                    font-size: 12px;
                    color: #999;
                    position: relative;
                    z-index: 1;
                }

                .demo-buttons {
                    display: flex;
                    gap: 12px;
                    justify-content: center;
                }

                .demo-btn {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 8px;
                    background: none;
                    border: none;
                    cursor: pointer;
                    padding: 8px;
                    border-radius: 12px;
                    transition: all 0.3s;
                }

                .demo-btn:hover {
                    background: #f0f0f0;
                    transform: translateY(-2px);
                }

                .demo-avatar {
                    width: 48px;
                    height: 48px;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                    font-weight: 600;
                    font-size: 18px;
                }

                .demo-btn span {
                    font-size: 12px;
                    color: #666;
                }

                /* Преимущества */
                .features {
                    display: flex;
                    justify-content: center;
                    gap: 24px;
                    margin-top: 24px;
                    padding-top: 20px;
                    border-top: 1px solid #f0f0f0;
                }

                .feature {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    font-size: 11px;
                    color: #999;
                }
            `}</style>
        </div>
    );
};