import React, { useState, useEffect } from 'react';
import { Auth } from './components/Auth';
import { Chat } from './components/Chat';

function App() {
    const [user, setUser] = useState<{ username: string; token: string } | null>(() => {
        const saved = localStorage.getItem('messenger_user');
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch {
                return null;
            }
        }
        return null;
    });

    const handleLogin = (username: string, token: string) => {
        const userData = { username, token };
        localStorage.setItem('messenger_user', JSON.stringify(userData));
        setUser(userData);
    };

    const handleLogout = () => {
        localStorage.removeItem('messenger_user');
        setUser(null);
    };

    if (!user) {
        return <Auth onLogin={handleLogin} />;
    }

    return <Chat username={user.username} onLogout={handleLogout} />;
}

export default App;