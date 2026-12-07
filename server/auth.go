package main

import (
	"database/sql"
	"errors"
	"net/http"
	"net/mail"
	"os"
	"strings"
	"time"
	"unicode"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

func jwtSecret() []byte {
	s := os.Getenv("JWT_SECRET")
	if s == "" {
		// Dev-only deterministic secret so the server never panics without config.
		return []byte("fitcombat-dev-secret-change-me")
	}
	return []byte(s)
}

type Credentials struct {
	Email    string `json:"email" binding:"required"`
	Password string `json:"password" binding:"required"`
}

func validEmail(s string) bool {
	_, err := mail.ParseAddress(s)
	return err == nil && !strings.ContainsAny(s, " ")
}

func validPassword(p string) bool {
	if len(p) < 8 {
		return false
	}
	var hasUpper, hasDigit bool
	for _, r := range p {
		if unicode.IsUpper(r) {
			hasUpper = true
		}
		if unicode.IsDigit(r) {
			hasDigit = true
		}
	}
	return hasUpper && hasDigit
}

func issueToken(userID int64, email string) (string, error) {
	claims := jwt.MapClaims{
		"sub":   userID,
		"email": email,
		"exp":   time.Now().Add(72 * time.Hour).Unix(),
		"iat":   time.Now().Unix(),
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(jwtSecret())
}

func authMiddleware(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		h := c.GetHeader("Authorization")
		if !strings.HasPrefix(h, "Bearer ") {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "missing bearer token"})
			return
		}
		tok, err := jwt.Parse(strings.TrimPrefix(h, "Bearer "), func(t *jwt.Token) (any, error) {
			if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
				return nil, errors.New("bad signing method")
			}
			return jwtSecret(), nil
		})
		if err != nil || !tok.Valid {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "invalid token"})
			return
		}
		claims, ok := tok.Claims.(jwt.MapClaims)
		if !ok {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "invalid claims"})
			return
		}
		sub, _ := claims["sub"].(float64)
		var id int64
		if err := db.QueryRow(`SELECT id FROM users WHERE id = ?`, int64(sub)).Scan(&id); err != nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "user not found"})
			return
		}
		c.Set("userID", id)
		c.Next()
	}
}

func registerHandler(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var cred Credentials
		if err := c.ShouldBindJSON(&cred); err != nil || !validEmail(cred.Email) || !validPassword(cred.Password) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "valid email and a password with 8+ chars, one uppercase and one digit are required"})
			return
		}
		hash, err := bcrypt.GenerateFromPassword([]byte(cred.Password), bcrypt.DefaultCost)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "hash failed"})
			return
		}
		res, err := db.Exec(`INSERT INTO users (email, password_hash, created_at) VALUES (?,?,?)`,
			strings.ToLower(cred.Email), string(hash), nowUnix())
		if err != nil {
			c.JSON(http.StatusConflict, gin.H{"error": "email already registered"})
			return
		}
		id, _ := res.LastInsertId()
		token, _ := issueToken(id, cred.Email)
		c.JSON(http.StatusCreated, gin.H{"token": token, "userId": id})
	}
}

func loginHandler(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var cred Credentials
		if err := c.ShouldBindJSON(&cred); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "bad request"})
			return
		}
		var id int64
		var hash string
		err := db.QueryRow(`SELECT id, password_hash FROM users WHERE email = ?`, strings.ToLower(cred.Email)).Scan(&id, &hash)
		if errors.Is(err, sql.ErrNoRows) || bcrypt.CompareHashAndPassword([]byte(hash), []byte(cred.Password)) != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid credentials"})
			return
		}
		token, _ := issueToken(id, cred.Email)
		c.JSON(http.StatusOK, gin.H{"token": token, "userId": id})
	}
}

type ProfileDTO struct {
	Name          string `json:"name"`
	Age           int    `json:"age"`
	Sex           string `json:"sex"`
	HeightCm      float64 `json:"heightCm"`
	WeightKg      float64 `json:"weightKg"`
	Level         string `json:"level"`
	Goal          string `json:"goal"`
	DaysPerWeek   int    `json:"daysPerWeek"`
	SessionMinutes int   `json:"sessionMinutes"`
	Place         string `json:"place"`
	Equipment     []string `json:"equipment"`
	Sports        []string `json:"sports"`
	HealthConsent bool   `json:"healthConsent"`
}

func saveProfileHandler(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		userID := c.GetInt64("userID")
		var p ProfileDTO
		if err := c.ShouldBindJSON(&p); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		if p.Age < 10 || p.Age > 100 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "age must be 10..100"})
			return
		}
		if !p.HealthConsent {
			c.JSON(http.StatusForbidden, gin.H{"error": "health data storage requires explicit consent"})
			return
		}
		_, err := db.Exec(`INSERT INTO profiles
			(user_id,name,age,sex,height_cm,weight_kg,level,goal,days_per_week,session_minutes,place,equipment,sports,health_consent,updated_at)
			VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
			ON CONFLICT(user_id) DO UPDATE SET
			name=excluded.name, age=excluded.age, sex=excluded.sex, height_cm=excluded.height_cm,
			weight_kg=excluded.weight_kg, level=excluded.level, goal=excluded.goal,
			days_per_week=excluded.days_per_week, session_minutes=excluded.session_minutes,
			place=excluded.place, equipment=excluded.equipment, sports=excluded.sports,
			health_consent=excluded.health_consent, updated_at=excluded.updated_at`,
			userID, p.Name, p.Age, p.Sex, p.HeightCm, p.WeightKg, p.Level, p.Goal,
			p.DaysPerWeek, p.SessionMinutes, p.Place, strings.Join(p.Equipment, ","), strings.Join(p.Sports, ","), 1, nowUnix())
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "save failed"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"ok": true})
	}
}

func getProfileHandler(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		userID := c.GetInt64("userID")
		var p ProfileDTO
		var equip, sports string
		var consent int
		err := db.QueryRow(`SELECT name,age,sex,height_cm,weight_kg,level,goal,days_per_week,session_minutes,place,equipment,sports,health_consent
			FROM profiles WHERE user_id=?`, userID).
			Scan(&p.Name, &p.Age, &p.Sex, &p.HeightCm, &p.WeightKg, &p.Level, &p.Goal, &p.DaysPerWeek, &p.SessionMinutes, &p.Place, &equip, &sports, &consent)
		if errors.Is(err, sql.ErrNoRows) {
			c.JSON(http.StatusNotFound, gin.H{"error": "no profile"})
			return
		}
		p.Equipment = splitCSV(equip)
		p.Sports = splitCSV(sports)
		p.HealthConsent = consent == 1
		c.JSON(http.StatusOK, p)
	}
}

// GDPR-style data deletion: wipes profile and chat history for the caller.
func deleteDataHandler(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		userID := c.GetInt64("userID")
		if _, err := db.Exec(`DELETE FROM profiles WHERE user_id=?`, userID); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "delete failed"})
			return
		}
		if _, err := db.Exec(`DELETE FROM chat_log WHERE user_id=?`, userID); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "delete failed"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"deleted": true})
	}
}

func deleteAccountHandler(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		userID := c.GetInt64("userID")
		if _, err := db.Exec(`DELETE FROM users WHERE id=?`, userID); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "delete failed"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"deleted": true})
	}
}
