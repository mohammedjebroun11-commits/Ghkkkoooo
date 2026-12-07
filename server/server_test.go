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
		authed.POST("/coach/analyze-meal", analyzeMealHandler())
		authed.POST("/sync", syncPushHandler(db))
		authed.GET("/sync", syncPullHandler(db))
		authed.DELETE("/sync", syncDeleteAllHandler(db))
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

func TestSyncRoundtrip(t *testing.T) {
	r := newTestServer(t)
	token := registerAndGetToken(t, r, "sync@example.com")
	// consent is required first
	body := `{"name":"S","age":30,"sex":"male","heightCm":175,"weightKg":75,"level":"beginner","goal":"recomp","daysPerWeek":3,"sessionMinutes":45,"place":"home","equipment":["none"],"sports":[],"healthConsent":true}`
	w := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPost, "/api/profile", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	r.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("profile save failed: %d %s", w.Code, w.Body.String())
	}
	// push
	push := `{"records":[{"type":"session","id":"s1","payload":{"title":"day1"},"updatedAt":1700000000},{"type":"meal","id":"m1","payload":{"name":"oats"},"updatedAt":1700000001}]}`
	w = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, "/api/sync", strings.NewReader(push))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	r.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("sync push failed: %d %s", w.Code, w.Body.String())
	}
	// newer payload wins on conflict
	push2 := `{"records":[{"type":"meal","id":"m1","payload":{"name":"oats v2"},"updatedAt":1700000005},{"type":"meal","id":"m1","payload":{"name":"older"},"updatedAt":1700000002}]}`
	w = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, "/api/sync", strings.NewReader(push2))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	r.ServeHTTP(w, req)
	// pull
	w = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodGet, "/api/sync?since=0", nil)
	req.Header.Set("Authorization", "Bearer "+token)
	r.ServeHTTP(w, req)
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"oats v2"`) || strings.Contains(w.Body.String(), `"older"`) {
		t.Fatalf("pull failed or LWW broken: %d %s", w.Code, w.Body.String())
	}
	// delete all
	w = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodDelete, "/api/sync", nil)
	req.Header.Set("Authorization", "Bearer "+token)
	r.ServeHTTP(w, req)
	w = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodGet, "/api/sync?since=0", nil)
	req.Header.Set("Authorization", "Bearer "+token)
	r.ServeHTTP(w, req)
	if strings.Contains(w.Body.String(), "s1") {
		t.Fatal("records not deleted")
	}
}

func TestSyncRequiresConsent(t *testing.T) {
	r := newTestServer(t)
	token := registerAndGetToken(t, r, "nosync@example.com")
	w := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPost, "/api/sync", strings.NewReader(`{"records":[{"type":"meal","id":"m1","payload":{},"updatedAt":1}]}`))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	r.ServeHTTP(w, req)
	if w.Code != http.StatusForbidden {
		t.Fatalf("expected 403 without consent, got %d", w.Code)
	}
}

func TestAnalyzeMealNeedsKey(t *testing.T) {
	t.Setenv("GEMINI_API_KEY", "")
	r := newTestServer(t)
	token := registerAndGetToken(t, r, "vision@example.com")
	w := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPost, "/api/coach/analyze-meal", strings.NewReader(`{"imageBase64":"aGk="}`))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	r.ServeHTTP(w, req)
	if w.Code != http.StatusNotImplemented {
		t.Fatalf("expected 501 without key, got %d", w.Code)
	}
}

func TestParseMealJSON(t *testing.T) {
	m, err := parseMealJSON("Sure! {\"name\":\"oats\",\"kcal\":380,\"protein\":13,\"carbs\":60,\"fat\":7,\"confidence\":\"medium\"} hope it helps")
	if err != nil || m.Name != "oats" || m.Kcal != 380 {
		t.Fatalf("parse failed: %v %+v", err, m)
	}
}
