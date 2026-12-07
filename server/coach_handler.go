package main

import (
	"database/sql"
	"net/http"
	"os"

	"github.com/gin-gonic/gin"
)

func coachChatHandler(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		userID := c.GetInt64("userID")
		var req CoachRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "bad request"})
			return
		}
		if len(req.Messages) == 0 || len(req.Messages) > 30 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "messages must be 1..30"})
			return
		}
		if req.Lang == "" {
			req.Lang = "en"
		}

		// Log the user turn only if the user consented to health-data storage.
		var consent int
		_ = db.QueryRow(`SELECT health_consent FROM profiles WHERE user_id=?`, userID).Scan(&consent)
		if consent == 1 {
			last := req.Messages[len(req.Messages)-1]
			_, _ = db.Exec(`INSERT INTO chat_log (user_id, role, content, created_at) VALUES (?,?,?,?)`,
				userID, "user", last.Content, nowUnix())
		}

		key := os.Getenv("GEMINI_API_KEY")
		if key == "" {
			c.JSON(http.StatusOK, CoachResponse{
				Reply:  offlineCoach(req.Messages, req.Lang),
				Source: "offline",
				Notice: "GEMINI_API_KEY not configured on the server; using the offline rule-based coach.",
			})
			return
		}
		ctx := c.Request.Context()
		reply, err := callGemini(ctx, key, req.Messages, req.Lang)
		if err != nil {
			c.JSON(http.StatusBadGateway, CoachResponse{
				Reply:  offlineCoach(req.Messages, req.Lang),
				Source: "offline",
				Notice: "AI provider failed, fell back to the offline coach.",
			})
			return
		}
		if consent == 1 {
			_, _ = db.Exec(`INSERT INTO chat_log (user_id, role, content, created_at) VALUES (?,?,?,?)`,
				userID, "assistant", reply, nowUnix())
		}
		c.JSON(http.StatusOK, CoachResponse{Reply: reply, Source: "gemini"})
	}
}
