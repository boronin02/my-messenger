package main

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/coder/websocket"
)

// Message структура сообщения
type Message struct {
	Type      string    `json:"type"`
	From      string    `json:"from"`
	To        string    `json:"to,omitempty"`
	Text      string    `json:"text"`
	Timestamp time.Time `json:"timestamp"`
	ChatID    string    `json:"chatId,omitempty"`
}

// WSMessage структура WebSocket сообщения
type WSMessage struct {
	Type string          `json:"type"`
	Data json.RawMessage `json:"data"`
}

// User структура пользователя
type User struct {
	ID        string    `json:"id"`
	Username  string    `json:"username"`
	Password  string    `json:"-"`
	CreatedAt time.Time `json:"createdAt"`
	IsOnline  bool      `json:"isOnline"`
}

// Chat структура чата
type Chat struct {
	ID          string    `json:"id"`
	Type        string    `json:"type"`
	Name        string    `json:"name"`
	Members     []string  `json:"members"`
	CreatedAt   time.Time `json:"createdAt"`
	LastMessage *struct {
		Text      string `json:"text"`
		Timestamp string `json:"timestamp"`
		From      string `json:"from"`
	} `json:"lastMessage,omitempty"`
}

// Client представляет подключенного клиента
type Client struct {
	conn      *websocket.Conn
	user      *User
	send      chan []byte
	hub       *Hub
	userChats []Chat // Кэш чатов пользователя
}

// Hub управляет всеми клиентами
type Hub struct {
	clients    map[*Client]bool
	register   chan *Client
	unregister chan *Client
	mu         sync.RWMutex
}

// NewHub создает новый Hub
func NewHub() *Hub {
	return &Hub{
		clients:    make(map[*Client]bool),
		register:   make(chan *Client),
		unregister: make(chan *Client),
	}
}

// Run запускает основной цикл Hub
func (h *Hub) Run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			h.clients[client] = true
			h.mu.Unlock()
			log.Printf("✅ Пользователь подключен: %s (всего: %d)", client.user.Username, len(h.clients))

			if err := db.UpdateLastSeen(client.user.Username); err != nil {
				log.Printf("⚠️ Ошибка обновления last_seen: %v", err)
			}

			client.sendUserChats()

		case client := <-h.unregister:
			h.mu.Lock()
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				close(client.send)
			}
			h.mu.Unlock()
			log.Printf("❌ Пользователь отключен: %s (осталось: %d)", client.user.Username, len(h.clients))
		}
	}
}

// sendUserChats отправляет клиенту список его чатов с аватарами
func (c *Client) sendUserChats() {
	if c.user == nil {
		return
	}

	chats, err := db.GetUserChats(c.user.Username)
	if err != nil {
		log.Printf("❌ Ошибка получения чатов для %s: %v", c.user.Username, err)
		return
	}

	// Сохраняем в кэш
	c.userChats = chats

	// Собираем всех уникальных пользователей из чатов (кроме текущего)
	userSet := make(map[string]bool)
	for _, chat := range chats {
		for _, member := range chat.Members {
			if member != c.user.Username {
				userSet[member] = true
			}
		}
	}

	// Получаем аватарки для всех пользователей
	userList := make([]string, 0, len(userSet))
	for u := range userSet {
		userList = append(userList, u)
	}

	avatarsMap := make(map[string]string)
	if len(userList) > 0 {
		avatars, err := db.GetUserAvatars(userList)
		if err == nil {
			avatarsMap = avatars
		}
	}

	data, _ := json.Marshal(map[string]interface{}{
		"type":    "chats",
		"chats":   chats,
		"avatars": avatarsMap,
	})

	select {
	case c.send <- data:
		log.Printf("📨 Список чатов отправлен для %s (%d чатов, %d аватарок)", c.user.Username, len(chats), len(avatarsMap))
	default:
	}
}

// sendToUser отправляет сообщение конкретному пользователю
func (h *Hub) sendToUser(username string, msg []byte) {
	h.mu.RLock()
	defer h.mu.RUnlock()

	for client := range h.clients {
		if client.user.Username == username {
			select {
			case client.send <- msg:
				log.Printf("📨 Сообщение отправлено пользователю %s", username)
			default:
				log.Printf("⚠️ Канал отправки для %s заполнен", username)
			}
			break
		}
	}
}

// sendChatListToUser отправляет список чатов конкретному пользователю
func (h *Hub) sendChatListToUser(username string) {
	h.mu.RLock()
	defer h.mu.RUnlock()

	for client := range h.clients {
		if client.user.Username == username {
			client.sendUserChats()
			log.Printf("📨 Обновлен список чатов для %s", username)
			break
		}
	}
}

// broadcastAvatarUpdate рассылает обновление аватарок всем затронутым пользователям
func (h *Hub) broadcastAvatarUpdate(username string) {
	h.mu.RLock()
	defer h.mu.RUnlock()

	for client := range h.clients {
		// Проверяем, есть ли у этого клиента чат с пользователем
		for _, chat := range client.userChats {
			for _, member := range chat.Members {
				if member == username {
					client.sendUserChats()
					break
				}
			}
		}
	}
}

// HashPassword создает хеш пароля
func HashPassword(password string) string {
	hash := sha256.Sum256([]byte(password))
	return hex.EncodeToString(hash[:])
}

// CheckPassword проверяет пароль
func CheckPassword(password, hash string) bool {
	return HashPassword(password) == hash
}

// isValidUsername проверяет допустимые символы в username
func isValidUsername(username string) bool {
	if len(username) < 3 || len(username) > 50 {
		return false
	}
	for _, c := range username {
		if !((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_') {
			return false
		}
	}
	return true
}

// CORS middleware
func corsMiddleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		w.Header().Set("Access-Control-Max-Age", "86400")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusOK)
			return
		}

		next(w, r)
	}
}

// writeJSONError отправляет JSON ошибку
func writeJSONError(w http.ResponseWriter, status int, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success": false,
		"message": message,
	})
}

// writeJSONSuccess отправляет JSON успех
func writeJSONSuccess(w http.ResponseWriter, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(data)
}

func main() {
	// Инициализируем базу данных
	if err := InitDB(); err != nil {
		log.Fatal("❌ Ошибка подключения к БД:", err)
	}
	defer db.Close()

	log.Println("✅ База данных подключена")

	hub := NewHub()
	go hub.Run()

	// Регистрация
	http.HandleFunc("/register", corsMiddleware(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeJSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
			return
		}

		var req struct {
			Username string `json:"username"`
			Password string `json:"password"`
		}

		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSONError(w, http.StatusBadRequest, "Invalid request")
			return
		}

		if req.Username == "" || req.Password == "" {
			writeJSONError(w, http.StatusBadRequest, "Username and password required")
			return
		}

		if !isValidUsername(req.Username) {
			writeJSONError(w, http.StatusBadRequest, "Username must be 3-50 characters, only letters, numbers and underscore")
			return
		}

		exists, err := db.UserExists(req.Username)
		if err != nil {
			writeJSONError(w, http.StatusInternalServerError, "Database error")
			return
		}

		if exists {
			writeJSONError(w, http.StatusConflict, "User already exists")
			return
		}

		passwordHash := HashPassword(req.Password)
		if err := db.CreateUser(req.Username, passwordHash); err != nil {
			writeJSONError(w, http.StatusInternalServerError, "Failed to create user")
			return
		}

		writeJSONSuccess(w, map[string]interface{}{
			"success": true,
			"user": map[string]interface{}{
				"username":  req.Username,
				"createdAt": time.Now(),
			},
		})

		log.Printf("✅ Новый пользователь зарегистрирован: %s", req.Username)
	}))

	// Логин
	http.HandleFunc("/login", corsMiddleware(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeJSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
			return
		}

		var req struct {
			Username string `json:"username"`
			Password string `json:"password"`
		}

		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSONError(w, http.StatusBadRequest, "Invalid request")
			return
		}

		user, exists, err := db.GetUser(req.Username)
		if err != nil {
			writeJSONError(w, http.StatusInternalServerError, "Database error")
			return
		}

		if !exists || !CheckPassword(req.Password, user.Password) {
			writeJSONError(w, http.StatusUnauthorized, "Invalid credentials")
			return
		}

		db.UpdateLastSeen(req.Username)

		writeJSONSuccess(w, map[string]interface{}{
			"success": true,
			"user": map[string]interface{}{
				"username":  user.Username,
				"createdAt": user.CreatedAt,
			},
		})

		log.Printf("✅ Пользователь вошел: %s", req.Username)
	}))

	// Поиск пользователей (частичное совпадение)
	http.HandleFunc("/search/users", corsMiddleware(func(w http.ResponseWriter, r *http.Request) {
		query := r.URL.Query().Get("q")
		currentUser := r.URL.Query().Get("current")

		if query == "" {
			writeJSONSuccess(w, map[string]interface{}{
				"users": []User{},
			})
			return
		}

		users, err := db.SearchUsersByUsername(query, currentUser)
		if err != nil {
			writeJSONError(w, http.StatusInternalServerError, "Search failed")
			return
		}

		writeJSONSuccess(w, map[string]interface{}{
			"users": users,
		})
	}))

	// Получение пользователя по точному username
	http.HandleFunc("/search/user", corsMiddleware(func(w http.ResponseWriter, r *http.Request) {
		username := r.URL.Query().Get("username")
		currentUser := r.URL.Query().Get("current")

		if username == "" {
			writeJSONError(w, http.StatusBadRequest, "Username required")
			return
		}

		if username == currentUser {
			writeJSONSuccess(w, map[string]interface{}{
				"user": nil,
			})
			return
		}

		user, exists, err := db.GetUserByUsernameExact(username)
		if err != nil {
			writeJSONError(w, http.StatusInternalServerError, "Database error")
			return
		}

		if !exists {
			writeJSONSuccess(w, map[string]interface{}{
				"user": nil,
			})
			return
		}

		writeJSONSuccess(w, map[string]interface{}{
			"user": user,
		})
	}))

	// Статистика пользователя
	http.HandleFunc("/user/stats", corsMiddleware(func(w http.ResponseWriter, r *http.Request) {
		username := r.URL.Query().Get("username")

		stats, err := db.GetUserStats(username)
		if err != nil {
			writeJSONError(w, http.StatusInternalServerError, "Failed to get stats")
			return
		}

		writeJSONSuccess(w, map[string]interface{}{
			"success": true,
			"stats":   stats,
		})
	}))

	// Обновление профиля
	http.HandleFunc("/user/update", corsMiddleware(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeJSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
			return
		}

		var req struct {
			OldUsername string `json:"oldUsername"`
			NewUsername string `json:"newUsername"`
		}

		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSONError(w, http.StatusBadRequest, "Invalid request")
			return
		}

		exists, err := db.UserExists(req.NewUsername)
		if err != nil {
			writeJSONError(w, http.StatusInternalServerError, "Database error")
			return
		}

		if exists && req.OldUsername != req.NewUsername {
			writeJSONError(w, http.StatusConflict, "Username already taken")
			return
		}

		_, err = db.conn.Exec(
			"UPDATE users SET username = $1 WHERE username = $2",
			req.NewUsername, req.OldUsername,
		)
		if err != nil {
			writeJSONError(w, http.StatusInternalServerError, "Failed to update username")
			return
		}

		_, err = db.conn.Exec(
			"UPDATE messages SET from_user = $1 WHERE from_user = $2",
			req.NewUsername, req.OldUsername,
		)
		if err != nil {
			writeJSONError(w, http.StatusInternalServerError, "Failed to update messages")
			return
		}

		_, err = db.conn.Exec(
			"UPDATE chat_members SET username = $1 WHERE username = $2",
			req.NewUsername, req.OldUsername,
		)
		if err != nil {
			writeJSONError(w, http.StatusInternalServerError, "Failed to update chat members")
			return
		}

		writeJSONSuccess(w, map[string]interface{}{
			"success": true,
			"message": "Profile updated successfully",
		})

		log.Printf("✅ Пользователь %s сменил имя на %s", req.OldUsername, req.NewUsername)
	}))

	// Загрузка аватарки
	http.HandleFunc("/user/avatar/upload", corsMiddleware(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeJSONError(w, http.StatusMethodNotAllowed, "Method not allowed")
			return
		}

		username := r.URL.Query().Get("username")
		if username == "" {
			writeJSONError(w, http.StatusBadRequest, "Username required")
			return
		}

		err := r.ParseMultipartForm(5 << 20)
		if err != nil {
			writeJSONError(w, http.StatusBadRequest, "Failed to parse form")
			return
		}

		file, handler, err := r.FormFile("avatar")
		if err != nil {
			writeJSONError(w, http.StatusBadRequest, "No file uploaded")
			return
		}
		defer file.Close()

		contentType := handler.Header.Get("Content-Type")
		if !strings.HasPrefix(contentType, "image/") {
			writeJSONError(w, http.StatusBadRequest, "Only image files are allowed")
			return
		}

		fileBytes, err := io.ReadAll(file)
		if err != nil {
			writeJSONError(w, http.StatusInternalServerError, "Failed to read file")
			return
		}

		base64Str := base64.StdEncoding.EncodeToString(fileBytes)
		dataURL := "data:" + contentType + ";base64," + base64Str

		if err := db.UpdateAvatar(username, dataURL); err != nil {
			writeJSONError(w, http.StatusInternalServerError, "Failed to save avatar")
			return
		}

		writeJSONSuccess(w, map[string]interface{}{
			"success": true,
			"avatar":  dataURL,
		})

		// Отправляем уведомление всем пользователям, у которых есть чат с этим пользователем
		go hub.broadcastAvatarUpdate(username)

		log.Printf("✅ Пользователь %s обновил аватар", username)
	}))

	// Получение аватарки
	http.HandleFunc("/user/avatar", corsMiddleware(func(w http.ResponseWriter, r *http.Request) {
		username := r.URL.Query().Get("username")
		if username == "" {
			writeJSONError(w, http.StatusBadRequest, "Username required")
			return
		}

		avatar, err := db.GetAvatar(username)
		if err != nil {
			writeJSONError(w, http.StatusInternalServerError, "Failed to get avatar")
			return
		}

		writeJSONSuccess(w, map[string]interface{}{
			"success": true,
			"avatar":  avatar,
		})
	}))

	// WebSocket
	http.HandleFunc("/ws", func(w http.ResponseWriter, r *http.Request) {
		token := r.URL.Query().Get("token")
		if token == "" {
			http.Error(w, "Token required", http.StatusUnauthorized)
			return
		}

		username := token

		user, exists, err := db.GetUser(username)
		if err != nil || !exists {
			log.Printf("❌ Пользователь не найден: %s", username)
			http.Error(w, "User not found", http.StatusUnauthorized)
			return
		}

		log.Printf("🔌 WebSocket подключение: %s", username)

		opts := &websocket.AcceptOptions{
			InsecureSkipVerify: true,
			OriginPatterns:     []string{"*"},
		}

		conn, err := websocket.Accept(w, r, opts)
		if err != nil {
			log.Printf("❌ Ошибка Accept для %s: %v", username, err)
			return
		}

		client := &Client{
			conn: conn,
			user: user,
			send: make(chan []byte, 256),
			hub:  hub,
		}

		hub.register <- client

		welcomeMsg, _ := json.Marshal(map[string]interface{}{
			"type":    "connected",
			"message": "Добро пожаловать в Messenger!",
			"user":    user,
		})
		client.send <- welcomeMsg

		// Чтение сообщений
		go func() {
			defer func() {
				hub.unregister <- client
				client.conn.Close(websocket.StatusNormalClosure, "")
			}()

			for {
				_, data, err := client.conn.Read(context.Background())
				if err != nil {
					log.Printf("❌ Ошибка чтения от %s: %v", client.user.Username, err)
					break
				}

				var wsMsg WSMessage
				if err := json.Unmarshal(data, &wsMsg); err != nil {
					log.Printf("❌ Ошибка парсинга от %s: %v", client.user.Username, err)
					continue
				}

				switch wsMsg.Type {
				case "message":
					var msg Message
					if err := json.Unmarshal(wsMsg.Data, &msg); err != nil {
						log.Printf("❌ Ошибка парсинга message: %v", err)
						continue
					}

					msg.From = client.user.Username
					msg.Type = "message"
					msg.Timestamp = time.Now()

					chatID, err := db.GetOrCreatePrivateChat(msg.From, msg.To)
					if err != nil {
						log.Printf("❌ Ошибка создания чата: %v", err)
						continue
					}
					msg.ChatID = chatID

					if err := db.SaveMessage(chatID, msg.From, msg.Text); err != nil {
						log.Printf("❌ Ошибка сохранения сообщения: %v", err)
					}

					msgData, _ := json.Marshal(msg)

					hub.sendToUser(msg.To, msgData)
					client.send <- msgData

					go func(recipient string) {
						time.Sleep(100 * time.Millisecond)
						hub.sendChatListToUser(recipient)
					}(msg.To)

					log.Printf("📨 Сообщение от %s к %s: %s", msg.From, msg.To, msg.Text)

				case "start_chat":
					var req struct {
						Username string `json:"username"`
					}
					if err := json.Unmarshal(wsMsg.Data, &req); err != nil {
						log.Printf("❌ Ошибка парсинга start_chat: %v", err)
						continue
					}

					log.Printf("📨 Создание чата между %s и %s", client.user.Username, req.Username)

					chatID, err := db.GetOrCreatePrivateChat(client.user.Username, req.Username)
					if err != nil {
						log.Printf("❌ Ошибка создания чата: %v", err)
						continue
					}

					response, _ := json.Marshal(map[string]interface{}{
						"type": "chat_created",
						"chat": map[string]interface{}{
							"id":      chatID,
							"type":    "private",
							"members": []string{client.user.Username, req.Username},
						},
					})
					client.send <- response

					for c := range hub.clients {
						if c.user.Username == req.Username {
							c.sendUserChats()
							break
						}
					}

					log.Printf("✅ Чат создан: %s", chatID)

				case "get_history":
					var req struct {
						ChatID string `json:"chatId"`
					}
					if err := json.Unmarshal(wsMsg.Data, &req); err != nil {
						log.Printf("❌ Ошибка парсинга get_history: %v", err)
						continue
					}

					messages, err := db.GetChatMessages(req.ChatID, 100)
					if err != nil {
						log.Printf("❌ Ошибка получения истории: %v", err)
						continue
					}

					historyData, _ := json.Marshal(map[string]interface{}{
						"type":     "chat_history",
						"chatId":   req.ChatID,
						"messages": messages,
					})
					client.send <- historyData

				case "get_chats":
					client.sendUserChats()
				}
			}
		}()

		// Отправка сообщений
		go func() {
			defer client.conn.Close(websocket.StatusNormalClosure, "")
			for msgData := range client.send {
				err := client.conn.Write(context.Background(), websocket.MessageText, msgData)
				if err != nil {
					log.Printf("❌ Ошибка отправки %s: %v", client.user.Username, err)
					return
				}
			}
		}()
	})

	port := ":8080"
	log.Printf("🚀 Сервер запущен на http://localhost%s", port)
	log.Printf("🔌 WebSocket: ws://localhost%s/ws", port)

	if err := http.ListenAndServe(port, nil); err != nil {
		log.Fatal("Ошибка запуска сервера:", err)
	}
}
