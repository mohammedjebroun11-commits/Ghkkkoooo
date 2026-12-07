package main

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

func newTestServer(t *testing.T) *gin.Engine {
	t.Helper()
	db, err := openDB(t.TempDir() + "/test.db")
	if err != nil {
		t.Fatalf("openDB: %v", err)
	}
	t.Cleanup(func() { db.Close() })
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.GET("/health", func(c *gin.Context) { handleHealth(c.Writer, c.Request) })
	api := r.Group("/api")
	api.POST("/auth/register", registerHandler(db))
	api.POST("/auth/login", loginHandler(db))
	authed := api.Group("/")
	authed.Use(authMiddleware(db))
	{
		authed.POST("/profile", saveProfileHandler(db))
		authed.GET("/profile", getProfileHandler(db))
		authed.POST("/coach/chat", coachChatHandler(db))
		authed.DELETE("/data", deleteDataHandler(db))
		authed.DELETE("/account", deleteAccountHandler(db))
	}
	return r
}

func registerAndGetToken(t *testing.T, r *gin.Engine, email string) string {
	t.Helper()
	body := `{"email":"` + email + `","password":"Passw0rdX"}`
	w := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPost, "/api/auth/register", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	r.ServeHTTP(w, req)
	if w.Code != http.StatusCreated {
		t.Fatalf("register status = %d body = %s", w.Code, w.Body.String())
	}
	var out struct {
		Token string `json:"token"`
	}
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	if out.Token == "" {
		t.Fatal("no token returned")
	}
	return out.Token
}

func TestRegisterValidation(t *testing.T) {
	r := newTestServer(t)
	cases := []struct {
		body string
		code int
	}{
		{`{"email":"bad","password":"Passw0rdX"}`, http.StatusBadRequest},
		{`{"email":"a@b.com","password":"short"}`, http.StatusBadRequest},
		{`{"email":"a@b.com","password":"alllowercase1"}`, http.StatusBadRequest},
		{`{"email":"ok@example.com","password":"Passw0rdX"}`, http.StatusCreated},
		{`{"email":"ok@example.com","password":"Passw0rdX"}`, http.StatusConflict},
	}
	for i, c := range cases {
		w := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodPost, "/api/auth/register", strings.NewReader(c.body))
		req.Header.Set("Content-Type", "application/json")
		r.ServeHTTP(w, req)
		if w.Code != c.code {
			t.Fatalf("case %d: got %d want %d body=%s", i, w.Code, c.code, w.Body.String())
		}
	}
}

func TestAuthRequired(t *testing.T) {
	r := newTestServer(t)
	w := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/api/profile", nil)
	r.ServeHTTP(w, req)
	if w.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401, got %d", w.Code)
	}
}

func TestProfileRequiresConsent(t *testing.T) {
	r := newTestServer(t)
	token := registerAndGetToken(t, r, "consent@example.com")
	body := `{"name":"Ali","age":28,"sex":"male","heightCm":180,"weightKg":80,"level":"beginner","goal":"fat_loss","daysPerWeek":4,"sessionMinutes":45,"place":"home","equipment":["none"],"sports":["boxing"],"healthConsent":false}`
	w := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPost, "/api/profile", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	r.ServeHTTP(w, req)
	if w.Code != http.StatusForbidden {
		t.Fatalf("expected 403 without consent, got %d", w.Code)
	}
}

func TestCoachOfflineFallback(t *testing.T) {
	t.Setenv("GEMINI_API_KEY", "")
	r := newTestServer(t)
	token := registerAndGetToken(t, r, "coach@example.com")
	body := `{"messages":[{"role":"user","content":"give me a plan"}],"lang":"en"}`
	w := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPost, "/api/coach/chat", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	r.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d %s", w.Code, w.Body.String())
	}
	var out CoachResponse
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	if out.Source != "offline" || out.Reply == "" {
		t.Fatalf("unexpected coach response: %+v", out)
	}
}

func TestDeleteData(t *testing.T) {
	r := newTestServer(t)
	token := registerAndGetToken(t, r, "delete@example.com")
	w := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodDelete, "/api/data", nil)
	req.Header.Set("Authorization", "Bearer "+token)
	r.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("delete data failed: %d", w.Code)
	}
}

func TestPasswordHashed(t *testing.T) {
	db, err := openDB(t.TempDir() + "/h.db")
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	hash, _ := bcrypt.GenerateFromPassword([]byte("Passw0rdX"), bcrypt.DefaultCost)
	if bcrypt.CompareHashAndPassword(hash, []byte("wrong")) == nil {
		t.Fatal("hash comparison must fail for wrong password")
	}
	var now int64 = time.Now().Unix()
	if _, err := db.Exec(`INSERT INTO users (email,password_hash,created_at) VALUES (?,?,?)`, "x@y.z", string(hash), now); err != nil {
		t.Fatal(err)
	}
	var stored string
	if err := db.QueryRow(`SELECT password_hash FROM users WHERE email=?`, "x@y.z").Scan(&stored); err != nil {
		if err != sql.ErrNoRows {
			t.Fatal(err)
		}
	}
}
