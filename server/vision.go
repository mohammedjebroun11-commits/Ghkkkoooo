package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
	"os"
	"strings"
	"time"
)

/**
 * Meal photo analysis (item 4): sends the user-provided image to a vision-
 * capable Gemini model through this server only (key stays in the env) and
 * returns estimated macros as strict JSON.
 *
 * Non-goals: this is an ESTIMATE for logging convenience. It never diagnoses,
 * never judges health, and says so in the response notice.
 */

type AnalyzeMealRequest struct {
	// JPEG/PNG/WebP bytes, base64-encoded (no data: prefix).
	ImageBase64 string `json:"imageBase64"`
	MimeType    string `json:"mimeType,omitempty"`
	Note        string `json:"note,omitempty"`
}

type MealEstimate struct {
	Name       string  `json:"name"`
	Kcal       float64 `json:"kcal"`
	Protein    float64 `json:"protein"`
	Carbs      float64 `json:"carbs"`
	Fat        float64 `json:"fat"`
	Confidence string  `json:"confidence"` // low | medium | high
	Notice     string  `json:"notice"`
	Source     string  `json:"source"`
}

const mealPrompt = `You are a nutrition estimator inside a fitness app. Look at the meal photo and estimate its contents.
Respond with ONLY a JSON object, no markdown, in this exact shape:
{"name":"<meal name in the user's note language, default Arabic>","kcal":<number>,"protein":<grams>,"carbs":<grams>,"fat":<grams>,"confidence":"low|medium|high","notice":"<one short sentence: this is a visual estimate, not a medical or lab value>"}
Rules: estimate visible portions conservatively; if the image is not food, set kcal=0 and explain in notice; never give medical advice.`

func callGeminiVision(ctx context.Context, key, imageB64, mimeType, note string) (string, error) {
	if mimeType == "" {
		mimeType = "image/jpeg"
	}
	parts := []map[string]any{
		{"text": mealPrompt},
		{"inline_data": map[string]string{"mime_type": mimeType, "data": imageB64}},
	}
	if note != "" {
		parts = append(parts, map[string]any{"text": "User note: " + note})
	}
	body := map[string]any{"contents": []map[string]any{{"role": "user", "parts": parts}}}
	buf, _ := json.Marshal(body)

	model := os.Getenv("GEMINI_MODEL")
	if model == "" {
		model = "gemini-2.0-flash"
	}
	url := fmt.Sprintf("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent", model)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(buf))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-goog-api-key", key)

	client := &http.Client{Timeout: 90 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("vision model status %d", resp.StatusCode)
	}
	var out struct {
		Candidates []struct {
			Content struct {
				Parts []struct {
					Text string `json:"text"`
				} `json:"parts"`
			} `json:"content"`
		} `json:"candidates"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		return "", err
	}
	if len(out.Candidates) == 0 || len(out.Candidates[0].Content.Parts) == 0 {
		return "", fmt.Errorf("vision model returned no candidates")
	}
	return out.Candidates[0].Content.Parts[0].Text, nil
}

// parseMealJSON extracts the first JSON object from a model reply.
func parseMealJSON(text string) (MealEstimate, error) {
	start := strings.Index(text, "{")
	end := strings.LastIndex(text, "}")
	if start < 0 || end <= start {
		return MealEstimate{}, fmt.Errorf("no JSON in model reply")
	}
	var m MealEstimate
	if err := json.Unmarshal([]byte(text[start:end+1]), &m); err != nil {
		return MealEstimate{}, err
	}
	return m, nil
}

func analyzeMealHandler() gin.HandlerFunc {
	return func(c *gin.Context) {
		var req AnalyzeMealRequest
		if err := c.ShouldBindJSON(&req); err != nil || req.ImageBase64 == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "imageBase64 is required"})
			return
		}
		if len(req.ImageBase64) > 8*1024*1024 { // ~6 MB binary
			c.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "image too large (max ~6MB)"})
			return
		}
		key := os.Getenv("GEMINI_API_KEY")
		if key == "" {
			c.JSON(http.StatusNotImplemented, gin.H{
				"error":  "meal photo analysis needs GEMINI_API_KEY on the server (vision-capable model). Nothing is sent anywhere without it.",
				"source": "unavailable",
			})
			return
		}
		ctx, cancel := context.WithTimeout(c.Request.Context(), 90*time.Second)
		defer cancel()
		raw, err := callGeminiVision(ctx, key, req.ImageBase64, req.MimeType, req.Note)
		if err != nil {
			c.JSON(http.StatusBadGateway, gin.H{"error": "vision model failed: " + err.Error(), "source": "unavailable"})
			return
		}
		m, err := parseMealJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadGateway, gin.H{"error": "could not parse model reply", "source": "unavailable"})
			return
		}
		if m.Confidence == "" {
			m.Confidence = "low"
		}
		if m.Notice == "" {
			m.Notice = "تقدير بصري للراحة في التسجيل — ليس قيمة مخبرية أو طبية."
		}
		m.Source = "gemini-vision"
		c.JSON(http.StatusOK, m)
	}
}
