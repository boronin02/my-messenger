import React from 'react';
import { Users, User } from 'lucide-react';

interface UserListProps {
    users: string[];
    currentUser: string;
}

export const UserList: React.FC<UserListProps> = ({ users, currentUser }) => {
    return (
        <div className="w-64 bg-gray-50 border-r border-gray-200 flex flex-col">
            <div className="p-4 border-b border-gray-200">
                <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-gray-500" />
                    <span className="font-semibold text-gray-700">
                        Онлайн ({users.length})
                    </span>
                </div>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
                {users.map((user) => (
                    <div
                        key={user}
                        className={`flex items-center gap-2 p-2 rounded-lg ${user === currentUser ? 'bg-blue-50' : 'hover:bg-gray-100'
                            }`}
                    >
                        <User className="w-4 h-4 text-gray-400" />
                        <span className="text-sm">
                            {user}
                            {user === currentUser && (
                                <span className="text-xs text-blue-500 ml-1">(вы)</span>
                            )}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
};