package main

import (
	"log"
	"os"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	dbPath := os.Getenv("DB_PATH")
	if dbPath == "" {
		dbPath = "fitcombat.db"
	}
	db, err := openDB(dbPath)
	if err != nil {
		log.Fatalf("open db: %v", err)
	}
	defer db.Close()

	if os.Getenv("GIN_MODE") == "" {
		gin.SetMode(gin.ReleaseMode)
	}
	r := gin.New()
	r.Use(gin.Logger(), gin.Recovery())
	r.Use(cors.New(cors.Config{
		AllowOrigins: []string{"*"},
		AllowMethods: []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders: []string{"Origin", "Content-Type", "Authorization"},
	}))

	r.GET("/health", func(c *gin.Context) { handleHealth(c.Writer, c.Request) })

	api := r.Group("/api")
	api.POST("/auth/register", registerHandler(db))
	api.POST("/auth/login", loginHandler(db))

	authed := api.Group("/")
	authed.Use(authMiddleware(db))
	{
		authed.GET("/profile", getProfileHandler(db))
		authed.POST("/profile", saveProfileHandler(db))
		authed.POST("/coach/chat", coachChatHandler(db))
		authed.POST("/sync", syncPushHandler(db))
		authed.GET("/sync", syncPullHandler(db))
		authed.DELETE("/sync", syncDeleteAllHandler(db))
		authed.POST("/coach/analyze-meal", analyzeMealHandler())
		authed.DELETE("/data", deleteDataHandler(db))
		authed.DELETE("/account", deleteAccountHandler(db))
	}

	log.Printf("FitCombat AI server listening on :%s (AI key configured: %v)", port, os.Getenv("GEMINI_API_KEY") != "")
	_ = r.Run(":" + port)
}
