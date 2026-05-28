package main

import (
	"database/sql"
	"log"
	"strings"
	"time"

	_ "github.com/lib/pq"
)

type DB struct {
	conn *sql.DB
}

var db *DB

// InitDB инициализирует подключение к БД
func InitDB() error {
	connStr := "host=localhost port=5432 user=postgres password=postgres dbname=messenger sslmode=disable"

	var err error
	dbConn, err := sql.Open("postgres", connStr)
	if err != nil {
		return err
	}

	if err = dbConn.Ping(); err != nil {
		return err
	}

	db = &DB{conn: dbConn}
	log.Println("✅ Подключено к PostgreSQL")

	if err := db.createTables(); err != nil {
		return err
	}

	return nil
}

// createTables создает таблицы
func (d *DB) createTables() error {
	queries := []string{
		`CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            username VARCHAR(50) UNIQUE NOT NULL,
            password TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,
		`CREATE TABLE IF NOT EXISTS user_avatars (
            username VARCHAR(50) PRIMARY KEY REFERENCES users(username) ON DELETE CASCADE,
            avatar TEXT,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,
		`CREATE TABLE IF NOT EXISTS chats (
            id VARCHAR(100) PRIMARY KEY,
            type VARCHAR(20) NOT NULL,
            name VARCHAR(100),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,
		`CREATE TABLE IF NOT EXISTS chat_members (
            chat_id VARCHAR(100) REFERENCES chats(id) ON DELETE CASCADE,
            username VARCHAR(50) REFERENCES users(username) ON DELETE CASCADE,
            joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (chat_id, username)
        )`,
		`CREATE TABLE IF NOT EXISTS messages (
            id SERIAL PRIMARY KEY,
            chat_id VARCHAR(100) REFERENCES chats(id) ON DELETE CASCADE,
            from_user VARCHAR(50) REFERENCES users(username) ON DELETE CASCADE,
            text TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,
	}

	for _, query := range queries {
		if _, err := d.conn.Exec(query); err != nil {
			return err
		}
	}

	log.Println("✅ Таблицы созданы")
	return nil
}

// CreateUser создает нового пользователя
func (d *DB) CreateUser(username, passwordHash string) error {
	_, err := d.conn.Exec(
		"INSERT INTO users (username, password) VALUES ($1, $2)",
		username, passwordHash,
	)
	return err
}

// GetUser получает пользователя по имени
func (d *DB) GetUser(username string) (*User, bool, error) {
	var user User
	var createdAt time.Time

	err := d.conn.QueryRow(
		"SELECT username, password, created_at FROM users WHERE username = $1",
		username,
	).Scan(&user.Username, &user.Password, &createdAt)

	if err == sql.ErrNoRows {
		return nil, false, nil
	}
	if err != nil {
		return nil, false, err
	}

	user.CreatedAt = createdAt
	user.ID = username
	return &user, true, nil
}

// UserExists проверяет существует ли пользователь
func (d *DB) UserExists(username string) (bool, error) {
	var exists bool
	err := d.conn.QueryRow(
		"SELECT EXISTS(SELECT 1 FROM users WHERE username = $1)",
		username,
	).Scan(&exists)
	return exists, err
}

// GetOrCreatePrivateChat получает или создает личный чат
func (d *DB) GetOrCreatePrivateChat(user1, user2 string) (string, error) {
	chatID := getPrivateChatID(user1, user2)

	var exists bool
	err := d.conn.QueryRow(
		"SELECT EXISTS(SELECT 1 FROM chats WHERE id = $1)",
		chatID,
	).Scan(&exists)
	if err != nil {
		return "", err
	}

	if !exists {
		_, err = d.conn.Exec(
			"INSERT INTO chats (id, type) VALUES ($1, $2)",
			chatID, "private",
		)
		if err != nil {
			return "", err
		}

		_, err = d.conn.Exec(
			"INSERT INTO chat_members (chat_id, username) VALUES ($1, $2), ($1, $3)",
			chatID, user1, user2,
		)
		if err != nil {
			return "", err
		}
	}

	return chatID, nil
}

// SaveMessage сохраняет сообщение в БД
func (d *DB) SaveMessage(chatID, fromUser, text string) error {
	_, err := d.conn.Exec(
		"INSERT INTO messages (chat_id, from_user, text) VALUES ($1, $2, $3)",
		chatID, fromUser, text,
	)
	return err
}

// GetChatMessages получает историю сообщений чата
func (d *DB) GetChatMessages(chatID string, limit int) ([]Message, error) {
	rows, err := d.conn.Query(
		`SELECT from_user, text, created_at 
         FROM messages 
         WHERE chat_id = $1 
         ORDER BY created_at ASC 
         LIMIT $2`,
		chatID, limit,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	messages := []Message{}
	for rows.Next() {
		var msg Message
		err := rows.Scan(&msg.From, &msg.Text, &msg.Timestamp)
		if err != nil {
			return nil, err
		}
		msg.Type = "message"
		messages = append(messages, msg)
	}

	return messages, nil
}

// GetUserChats получает все чаты пользователя
func (d *DB) GetUserChats(username string) ([]Chat, error) {
	rows, err := d.conn.Query(
		`SELECT c.id, c.type, c.name, c.created_at,
            COALESCE(m.text, '') as last_message,
            COALESCE(m.created_at::text, '') as last_message_time,
            COALESCE(m.from_user, '') as last_message_from
         FROM chats c
         JOIN chat_members cm ON c.id = cm.chat_id
         LEFT JOIN LATERAL (
             SELECT text, created_at, from_user
             FROM messages
             WHERE chat_id = c.id
             ORDER BY created_at DESC
             LIMIT 1
         ) m ON true
         WHERE cm.username = $1
         ORDER BY m.created_at DESC NULLS LAST`,
		username,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	chats := []Chat{}
	for rows.Next() {
		var chat Chat
		var lastMessage, lastMessageTime, lastMessageFrom string
		var name sql.NullString

		err := rows.Scan(
			&chat.ID, &chat.Type, &name, &chat.CreatedAt,
			&lastMessage, &lastMessageTime, &lastMessageFrom,
		)
		if err != nil {
			return nil, err
		}

		if name.Valid {
			chat.Name = name.String
		}

		if lastMessage != "" && lastMessageTime != "" {
			chat.LastMessage = &struct {
				Text      string `json:"text"`
				Timestamp string `json:"timestamp"`
				From      string `json:"from"`
			}{
				Text:      lastMessage,
				Timestamp: lastMessageTime,
				From:      lastMessageFrom,
			}
		}

		membersRows, err := d.conn.Query(
			"SELECT username FROM chat_members WHERE chat_id = $1",
			chat.ID,
		)
		if err == nil {
			members := []string{}
			for membersRows.Next() {
				var m string
				membersRows.Scan(&m)
				members = append(members, m)
			}
			chat.Members = members
			membersRows.Close()
		}

		chats = append(chats, chat)
	}

	return chats, nil
}

// UpdateLastSeen обновляет время последнего визита
func (d *DB) UpdateLastSeen(username string) error {
	_, err := d.conn.Exec(
		"UPDATE users SET last_seen = CURRENT_TIMESTAMP WHERE username = $1",
		username,
	)
	return err
}

// SearchUsersByUsername ищет пользователей по username
func (d *DB) SearchUsersByUsername(query string, currentUser string) ([]User, error) {
	rows, err := d.conn.Query(
		`SELECT username, created_at, last_seen 
         FROM users 
         WHERE username != $1 AND username ILIKE $2
         ORDER BY username ASC
         LIMIT 20`,
		currentUser, "%"+query+"%",
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	users := []User{}
	for rows.Next() {
		var user User
		var lastSeen time.Time
		err := rows.Scan(&user.Username, &user.CreatedAt, &lastSeen)
		if err != nil {
			return nil, err
		}
		user.ID = user.Username
		user.IsOnline = time.Since(lastSeen) < 5*time.Minute
		users = append(users, user)
	}

	return users, nil
}

// GetUserByUsernameExact точный поиск пользователя
func (d *DB) GetUserByUsernameExact(username string) (*User, bool, error) {
	var user User
	var lastSeen time.Time

	err := d.conn.QueryRow(
		"SELECT username, created_at, last_seen FROM users WHERE username = $1",
		username,
	).Scan(&user.Username, &user.CreatedAt, &lastSeen)

	if err == sql.ErrNoRows {
		return nil, false, nil
	}
	if err != nil {
		return nil, false, err
	}

	user.ID = user.Username
	user.IsOnline = time.Since(lastSeen) < 5*time.Minute
	return &user, true, nil
}

// GetUserStats получает статистику пользователя
func (d *DB) GetUserStats(username string) (map[string]interface{}, error) {
	stats := make(map[string]interface{})

	var chatsCount int
	err := d.conn.QueryRow(
		"SELECT COUNT(*) FROM chat_members WHERE username = $1",
		username,
	).Scan(&chatsCount)
	if err != nil {
		return nil, err
	}
	stats["chatsCount"] = chatsCount

	var messagesSent int
	err = d.conn.QueryRow(
		"SELECT COUNT(*) FROM messages WHERE from_user = $1",
		username,
	).Scan(&messagesSent)
	if err != nil {
		return nil, err
	}
	stats["messagesSent"] = messagesSent

	var messagesReceived int
	err = d.conn.QueryRow(
		"SELECT COUNT(*) FROM messages WHERE chat_id IN (SELECT chat_id FROM chat_members WHERE username = $1) AND from_user != $1",
		username,
	).Scan(&messagesReceived)
	if err != nil {
		return nil, err
	}
	stats["messagesReceived"] = messagesReceived

	var joinDate time.Time
	err = d.conn.QueryRow(
		"SELECT created_at FROM users WHERE username = $1",
		username,
	).Scan(&joinDate)
	if err != nil {
		return nil, err
	}
	stats["joinDate"] = joinDate

	var lastActive time.Time
	err = d.conn.QueryRow(
		"SELECT last_seen FROM users WHERE username = $1",
		username,
	).Scan(&lastActive)
	if err != nil {
		return nil, err
	}
	stats["lastActive"] = lastActive

	return stats, nil
}

// UpdateAvatar обновляет аватар пользователя
func (d *DB) UpdateAvatar(username, avatar string) error {
	_, err := d.conn.Exec(`
        INSERT INTO user_avatars (username, avatar) VALUES ($1, $2)
        ON CONFLICT (username) DO UPDATE SET avatar = $2, updated_at = CURRENT_TIMESTAMP
    `, username, avatar)
	return err
}

// GetAvatar получает аватар пользователя
func (d *DB) GetAvatar(username string) (string, error) {
	var avatar sql.NullString
	err := d.conn.QueryRow(
		"SELECT avatar FROM user_avatars WHERE username = $1",
		username,
	).Scan(&avatar)

	if err == sql.ErrNoRows {
		return "", nil
	}
	if err != nil {
		return "", err
	}

	if avatar.Valid {
		return avatar.String, nil
	}
	return "", nil
}

// GetUserAvatars получает аватарки для списка пользователей
func (d *DB) GetUserAvatars(usernames []string) (map[string]string, error) {
	if len(usernames) == 0 {
		return make(map[string]string), nil
	}

	// Создаем плейсхолдеры для запроса
	placeholders := make([]string, len(usernames))
	args := make([]interface{}, len(usernames))
	for i, u := range usernames {
		placeholders[i] = "$" + string(rune('1'+i))
		args[i] = u
	}

	query := "SELECT username, avatar FROM user_avatars WHERE username IN (" + strings.Join(placeholders, ",") + ")"
	rows, err := d.conn.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	avatars := make(map[string]string)
	for rows.Next() {
		var username string
		var avatar sql.NullString
		if err := rows.Scan(&username, &avatar); err != nil {
			continue
		}
		if avatar.Valid && avatar.String != "" {
			avatars[username] = avatar.String
		}
	}

	return avatars, nil
}

// Close закрывает соединение с БД
func (d *DB) Close() {
	if d.conn != nil {
		d.conn.Close()
	}
}

func getPrivateChatID(user1, user2 string) string {
	if user1 < user2 {
		return "private_" + user1 + "_" + user2
	}
	return "private_" + user2 + "_" + user1
}
