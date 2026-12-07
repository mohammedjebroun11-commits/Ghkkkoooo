package main

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

/**
 * Cloud sync (item 7): per-user record sync for client-side logs
 * (sessions, meals, weights). The client owns the payload shape; the server
 * stores opaque JSON keyed by (user, type, id) with updatedAt for
 * last-write-wins merging. Health payloads are only stored for users who
 * already granted explicit health consent (profiles.health_consent = 1).
 */

type SyncRecord struct {
	Type      string          `json:"type"` // session | meal | weight
	ID        string          `json:"id"`
	Payload   json.RawMessage `json:"payload"`
	UpdatedAt int64           `json:"updatedAt"`
}

type SyncPush struct {
	Records []SyncRecord `json:"records"`
}

func ensureSyncTable(db *sql.DB) {
	_, _ = db.Exec(`CREATE TABLE IF NOT EXISTS records (
		user_id INTEGER NOT NULL,
		type TEXT NOT NULL,
		id TEXT NOT NULL,
		payload TEXT NOT NULL,
		updated_at INTEGER NOT NULL,
		PRIMARY KEY (user_id, type, id)
	)`)
}

func validRecordType(t string) bool {
	return t == "session" || t == "meal" || t == "weight"
}

func syncPushHandler(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		userID := c.GetInt64("userID")
		var push SyncPush
		if err := c.ShouldBindJSON(&push); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "bad request"})
			return
		}
		if len(push.Records) == 0 || len(push.Records) > 500 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "records required (1..500 per push)"})
			return
		}
		var consent int
		_ = db.QueryRow(`SELECT health_consent FROM profiles WHERE user_id=?`, userID).Scan(&consent)
		if consent != 1 {
			c.JSON(http.StatusForbidden, gin.H{"error": "cloud sync of health logs requires explicit health consent"})
			return
		}
		for _, r := range push.Records {
			if r.Type == "" || r.ID == "" || r.UpdatedAt <= 0 || len(r.Payload) == 0 || len(r.Payload) > 64*1024 {
				c.JSON(http.StatusBadRequest, gin.H{"error": "invalid record: type, id, updatedAt>0 and payload<=64KB are required"})
				return
			}
			if !validRecordType(r.Type) {
				c.JSON(http.StatusBadRequest, gin.H{"error": "type must be session|meal|weight"})
				return
			}
		}
		applied := 0
		for _, r := range push.Records {
			res, err := db.Exec(`INSERT INTO records (user_id, type, id, payload, updated_at)
				VALUES (?,?,?,?,?)
				ON CONFLICT(user_id, type, id) DO UPDATE SET
				  payload=excluded.payload, updated_at=excluded.updated_at
				WHERE excluded.updated_at > records.updated_at`,
				userID, r.Type, r.ID, string(r.Payload), r.UpdatedAt)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "upsert failed"})
				return
			}
			if n, _ := res.RowsAffected(); n > 0 {
				applied++
			}
		}
		c.JSON(http.StatusOK, gin.H{"applied": applied, "received": len(push.Records)})
	}
}

func syncPullHandler(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		userID := c.GetInt64("userID")
		since := int64(0)
		if s := c.Query("since"); s != "" {
			if v, err := strconv.ParseInt(s, 10, 64); err == nil {
				since = v
			}
		}
		rows, err := db.Query(`SELECT type, id, payload, updated_at FROM records
			WHERE user_id=? AND updated_at>? ORDER BY updated_at ASC LIMIT 1000`, userID, since)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "query failed"})
			return
		}
		defer rows.Close()
		recs := []SyncRecord{}
		for rows.Next() {
			var r SyncRecord
			var payload string
			if err := rows.Scan(&r.Type, &r.ID, &payload, &r.UpdatedAt); err == nil {
				r.Payload = json.RawMessage(payload)
				recs = append(recs, r)
			}
		}
		c.JSON(http.StatusOK, gin.H{"records": recs, "serverTime": nowUnix()})
	}
}

func syncDeleteAllHandler(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		userID := c.GetInt64("userID")
		if _, err := db.Exec(`DELETE FROM records WHERE user_id=?`, userID); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "delete failed"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"deleted": true})
	}
}
