import React, { useState, useEffect, useRef } from 'react';
import {
    User,
    Calendar,
    Shield,
    Smartphone,
    Globe,
    Moon,
    Bell,
    Lock,
    LogOut,
    Edit2,
    Check,
    X,
    MessageCircle,
    Users,
    Clock,
    Activity,
    Award,
    Camera,
    Loader2
} from 'lucide-react';

interface ProfileProps {
    username: string;
    onLogout: () => void;
    onClose: () => void;
}

export const Profile: React.FC<ProfileProps> = ({ username, onLogout, onClose }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editUsername, setEditUsername] = useState(username);
    const [userStats, setUserStats] = useState({
        chatsCount: 0,
        messagesSent: 0,
        messagesReceived: 0,
        joinDate: new Date().toISOString(),
        lastActive: new Date().toISOString()
    });
    const [avatar, setAvatar] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const fetchUserData = async () => {
            try {
                const statsResponse = await fetch(`http://localhost:8080/user/stats?username=${username}`);
                const statsData = await statsResponse.json();
                if (statsData.success) {
                    setUserStats(statsData.stats);
                }

                const avatarResponse = await fetch(`http://localhost:8080/user/avatar?username=${username}`);
                const avatarData = await avatarResponse.json();
                if (avatarData.success && avatarData.avatar) {
                    setAvatar(avatarData.avatar);
                }
            } catch (err) {
                console.error('Failed to load user data:', err);
            } finally {
                setLoading(false);
            }
        };
        fetchUserData();
    }, [username]);

    const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (file.size > 5 * 1024 * 1024) {
            alert('Файл слишком большой. Максимум 5MB');
            return;
        }

        if (!file.type.startsWith('image/')) {
            alert('Пожалуйста, выберите изображение');
            return;
        }

        setUploading(true);

        const formData = new FormData();
        formData.append('avatar', file);

        try {
            const response = await fetch(`http://localhost:8080/user/avatar/upload?username=${username}`, {
                method: 'POST',
                body: formData,
            });

            const data = await response.json();
            if (data.success) {
                setAvatar(data.avatar);
            } else {
                alert('Ошибка загрузки аватарки');
            }
        } catch (err) {
            console.error('Failed to upload avatar:', err);
            alert('Ошибка загрузки аватарки');
        } finally {
            setUploading(false);
        }
    };

    const handleSaveProfile = async () => {
        if (editUsername !== username) {
            try {
                const response = await fetch('http://localhost:8080/user/update', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ oldUsername: username, newUsername: editUsername })
                });
                const data = await response.json();
                if (data.success) {
                    setSaveSuccess(true);
                    setTimeout(() => setSaveSuccess(false), 3000);
                    localStorage.setItem('messenger_user', JSON.stringify({ username: editUsername, token: editUsername }));
                    setTimeout(() => window.location.reload(), 1500);
                } else {
                    alert(data.message || 'Ошибка обновления');
                }
            } catch (err) {
                console.error('Failed to update profile:', err);
                alert('Ошибка обновления профиля');
            }
        }
        setIsEditing(false);
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('ru-RU', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    };

    const formatTimeAgo = (dateString: string) => {
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'Только что';
        if (diffMins < 60) return `${diffMins} мин назад`;
        if (diffHours < 24) return `${diffHours} ч назад`;
        if (diffDays < 7) return `${diffDays} д назад`;
        return formatDate(dateString);
    };

    return (
        <div className="profile-overlay" onClick={onClose}>
            <div className="profile-container" onClick={(e) => e.stopPropagation()}>
                <button className="profile-close" onClick={onClose}>
                    <X size={20} />
                </button>

                <div className="profile-header">
                    <div className="profile-avatar-wrapper">
                        {avatar ? (
                            <img src={avatar} alt={username} className="profile-avatar-large" />
                        ) : (
                            <div className="profile-avatar-large bg-gradient-to-r from-indigo-500 to-purple-600">
                                {username.charAt(0).toUpperCase()}
                            </div>
                        )}
                        <button
                            className="profile-avatar-upload"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={uploading}
                        >
                            {uploading ? (
                                <Loader2 size={16} className="animate-spin" />
                            ) : (
                                <Camera size={16} />
                            )}
                        </button>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleAvatarUpload}
                            style={{ display: 'none' }}
                        />
                    </div>

                    {isEditing ? (
                        <div className="profile-edit-name">
                            <input
                                type="text"
                                value={editUsername}
                                onChange={(e) => setEditUsername(e.target.value)}
                                className="profile-name-input"
                                autoFocus
                            />
                            <button onClick={handleSaveProfile} className="profile-save-btn">
                                <Check size={18} />
                            </button>
                            <button onClick={() => setIsEditing(false)} className="profile-cancel-btn">
                                <X size={18} />
                            </button>
                        </div>
                    ) : (
                        <div className="profile-name-section">
                            <h2 className="profile-name">{username}</h2>
                            <button onClick={() => setIsEditing(true)} className="profile-edit-btn">
                                <Edit2 size={16} />
                            </button>
                        </div>
                    )}
                    {saveSuccess && (
                        <div className="profile-save-success">
                            Профиль обновлен! Страница перезагрузится...
                        </div>
                    )}
                    <div className="profile-status">
                        <div className="profile-online-dot"></div>
                        <span>В сети</span>
                    </div>
                </div>

                <div className="profile-stats">
                    <div className="profile-stat">
                        <div className="profile-stat-icon">
                            <MessageCircle size={20} />
                        </div>
                        <div className="profile-stat-info">
                            <div className="profile-stat-value">{userStats.chatsCount}</div>
                            <div className="profile-stat-label">Чатов</div>
                        </div>
                    </div>
                    <div className="profile-stat">
                        <div className="profile-stat-icon">
                            <Users size={20} />
                        </div>
                        <div className="profile-stat-info">
                            <div className="profile-stat-value">{userStats.messagesSent}</div>
                            <div className="profile-stat-label">Отправлено</div>
                        </div>
                    </div>
                    <div className="profile-stat">
                        <div className="profile-stat-icon">
                            <Activity size={20} />
                        </div>
                        <div className="profile-stat-info">
                            <div className="profile-stat-value">{userStats.messagesReceived}</div>
                            <div className="profile-stat-label">Получено</div>
                        </div>
                    </div>
                </div>

                <div className="profile-info">
                    <div className="profile-section-title">
                        <Shield size={18} />
                        <span>Информация об аккаунте</span>
                    </div>

                    <div className="profile-info-item">
                        <div className="profile-info-icon">
                            <Calendar size={16} />
                        </div>
                        <div className="profile-info-content">
                            <div className="profile-info-label">Дата регистрации</div>
                            <div className="profile-info-value">{formatDate(userStats.joinDate)}</div>
                        </div>
                    </div>

                    <div className="profile-info-item">
                        <div className="profile-info-icon">
                            <Clock size={16} />
                        </div>
                        <div className="profile-info-content">
                            <div className="profile-info-label">Последняя активность</div>
                            <div className="profile-info-value">{formatTimeAgo(userStats.lastActive)}</div>
                        </div>
                    </div>

                    <div className="profile-info-item">
                        <div className="profile-info-icon">
                            <Award size={16} />
                        </div>
                        <div className="profile-info-content">
                            <div className="profile-info-label">Статус</div>
                            <div className="profile-info-value">Активный пользователь</div>
                        </div>
                    </div>
                </div>

                <div className="profile-settings">
                    <div className="profile-section-title">
                        <Smartphone size={18} />
                        <span>Настройки</span>
                    </div>

                    <div className="profile-setting-item">
                        <div className="profile-setting-left">
                            <Globe size={16} />
                            <span>Язык интерфейса</span>
                        </div>
                        <div className="profile-setting-value">Русский</div>
                    </div>

                    <div className="profile-setting-item">
                        <div className="profile-setting-left">
                            <Moon size={16} />
                            <span>Тема оформления</span>
                        </div>
                        <div className="profile-setting-value">Светлая</div>
                    </div>

                    <div className="profile-setting-item">
                        <div className="profile-setting-left">
                            <Bell size={16} />
                            <span>Уведомления</span>
                        </div>
                        <div className="profile-setting-value">Включены</div>
                    </div>

                    <div className="profile-setting-item">
                        <div className="profile-setting-left">
                            <Lock size={16} />
                            <span>Безопасность</span>
                        </div>
                        <div className="profile-setting-value">Сквозное шифрование</div>
                    </div>
                </div>

                <button onClick={onLogout} className="profile-logout">
                    <LogOut size={18} />
                    <span>Выйти из аккаунта</span>
                </button>

                <div className="profile-version">
                    Messenger v1.0.0
                </div>
            </div>

            <style>{`
                .profile-overlay {
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: rgba(0, 0, 0, 0.5);
                    backdrop-filter: blur(4px);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    z-index: 1000;
                    animation: fadeIn 0.2s ease;
                }

                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }

                @keyframes slideUp {
                    from { transform: translateY(20px); opacity: 0; }
                    to { transform: translateY(0); opacity: 1; }
                }

                .profile-container {
                    background: white;
                    border-radius: 32px;
                    width: 90%;
                    max-width: 500px;
                    max-height: 85vh;
                    overflow-y: auto;
                    position: relative;
                    animation: slideUp 0.3s ease;
                    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
                }

                .profile-container::-webkit-scrollbar {
                    width: 6px;
                }

                .profile-container::-webkit-scrollbar-track {
                    background: #f1f1f1;
                    border-radius: 10px;
                }

                .profile-container::-webkit-scrollbar-thumb {
                    background: #c7d2fe;
                    border-radius: 10px;
                }

                .profile-close {
                    position: absolute;
                    top: 16px;
                    right: 16px;
                    background: rgba(0, 0, 0, 0.1);
                    border: none;
                    width: 36px;
                    height: 36px;
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    transition: all 0.2s;
                    z-index: 10;
                    color: #666;
                }

                .profile-close:hover {
                    background: rgba(0, 0, 0, 0.2);
                    transform: scale(1.05);
                }

                .profile-header {
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    padding: 40px 24px 32px;
                    text-align: center;
                    border-radius: 32px 32px 0 0;
                }

                .profile-avatar-wrapper {
                    position: relative;
                    display: inline-block;
                    margin-bottom: 20px;
                }

                .profile-avatar-large {
                    width: 100px;
                    height: 100px;
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 48px;
                    font-weight: bold;
                    color: white;
                    margin: 0 auto;
                    box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.2);
                    border: 4px solid rgba(255, 255, 255, 0.3);
                    object-fit: cover;
                }

                .profile-avatar-upload {
                    position: absolute;
                    bottom: 0;
                    right: 0;
                    width: 32px;
                    height: 32px;
                    background: #667eea;
                    border: 3px solid white;
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    transition: all 0.2s;
                    color: white;
                }

                .profile-avatar-upload:hover {
                    transform: scale(1.05);
                    background: #5a67d8;
                }

                @keyframes spin {
                    to { transform: rotate(360deg); }
                }

                .animate-spin {
                    animation: spin 1s linear infinite;
                }

                .profile-name-section {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    margin-bottom: 8px;
                }

                .profile-name {
                    font-size: 24px;
                    font-weight: 600;
                    color: white;
                    margin: 0;
                }

                .profile-edit-btn {
                    background: rgba(255, 255, 255, 0.2);
                    border: none;
                    width: 32px;
                    height: 32px;
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    transition: all 0.2s;
                    color: white;
                }

                .profile-edit-btn:hover {
                    background: rgba(255, 255, 255, 0.3);
                    transform: scale(1.05);
                }

                .profile-edit-name {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    margin-bottom: 8px;
                }

                .profile-name-input {
                    background: rgba(255, 255, 255, 0.2);
                    border: 1px solid rgba(255, 255, 255, 0.3);
                    border-radius: 12px;
                    padding: 8px 16px;
                    font-size: 18px;
                    color: white;
                    outline: none;
                    text-align: center;
                }

                .profile-name-input::placeholder {
                    color: rgba(255, 255, 255, 0.5);
                }

                .profile-save-btn, .profile-cancel-btn {
                    background: rgba(255, 255, 255, 0.2);
                    border: none;
                    width: 32px;
                    height: 32px;
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    transition: all 0.2s;
                    color: white;
                }

                .profile-save-btn:hover, .profile-cancel-btn:hover {
                    background: rgba(255, 255, 255, 0.3);
                }

                .profile-save-success {
                    background: #4caf50;
                    color: white;
                    font-size: 12px;
                    padding: 4px 12px;
                    border-radius: 20px;
                    display: inline-block;
                    margin-top: 8px;
                }

                .profile-status {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 6px;
                    color: rgba(255, 255, 255, 0.9);
                    font-size: 13px;
                }

                .profile-online-dot {
                    width: 8px;
                    height: 8px;
                    background: #4caf50;
                    border-radius: 50%;
                    animation: pulse 2s infinite;
                }

                @keyframes pulse {
                    0%, 100% { opacity: 1; transform: scale(1); }
                    50% { opacity: 0.5; transform: scale(1.2); }
                }

                .profile-stats {
                    display: flex;
                    justify-content: space-around;
                    padding: 24px;
                    background: #f8f9fa;
                    border-bottom: 1px solid #f0f0f0;
                }

                .profile-stat {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                }

                .profile-stat-icon {
                    width: 40px;
                    height: 40px;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    border-radius: 12px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                }

                .profile-stat-info {
                    text-align: left;
                }

                .profile-stat-value {
                    font-size: 20px;
                    font-weight: 700;
                    color: #1a1a2e;
                }

                .profile-stat-label {
                    font-size: 11px;
                    color: #999;
                }

                .profile-info, .profile-settings {
                    padding: 20px 24px;
                    border-bottom: 1px solid #f0f0f0;
                }

                .profile-section-title {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    font-size: 14px;
                    font-weight: 600;
                    color: #666;
                    margin-bottom: 16px;
                }

                .profile-info-item {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    padding: 12px 0;
                }

                .profile-info-icon {
                    width: 32px;
                    color: #999;
                }

                .profile-info-content {
                    flex: 1;
                }

                .profile-info-label {
                    font-size: 12px;
                    color: #999;
                    margin-bottom: 2px;
                }

                .profile-info-value {
                    font-size: 14px;
                    color: #333;
                    font-weight: 500;
                }

                .profile-setting-item {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 12px 0;
                }

                .profile-setting-left {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    color: #555;
                    font-size: 14px;
                }

                .profile-setting-value {
                    font-size: 13px;
                    color: #999;
                }

                .profile-logout {
                    width: calc(100% - 48px);
                    margin: 24px;
                    padding: 12px;
                    background: #ffebee;
                    border: none;
                    border-radius: 16px;
                    color: #f44336;
                    font-size: 14px;
                    font-weight: 500;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    cursor: pointer;
                    transition: all 0.2s;
                }

                .profile-logout:hover {
                    background: #ffcdd2;
                    transform: translateY(-2px);
                }

                .profile-version {
                    text-align: center;
                    padding: 16px;
                    font-size: 11px;
                    color: #ccc;
                }
            `}</style>
        </div>
    );
};