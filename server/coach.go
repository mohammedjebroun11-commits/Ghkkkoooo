package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"strings"
	"time"
)

// System prompt: the AI coach never diagnoses, never touches medication,
// never promises medical outcomes, and always recommends professionals for pain.
const coachSystemPrompt = `You are the FitCombat AI coach for a fitness and combat-arts app.
Rules:
- Reply in the same language as the user (Arabic, English or French).
- You may build training plans, explain exercises and combat techniques, suggest nutrition targets, and analyze progress.
- You NEVER diagnose diseases, NEVER suggest or change medication, NEVER promise medical outcomes.
- For pain, injuries or medical questions, always tell the user to consult a qualified professional.
- For combat techniques, promote safety, control and legal/ethical use only. Never instruct to harm people.
- Keep answers concise and structured.`

type ChatMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type CoachRequest struct {
	Messages []ChatMessage `json:"messages"`
	Lang     string        `json:"lang"`
}

type CoachResponse struct {
	Reply  string `json:"reply"`
	Source string `json:"source"` // "gemini" | "offline"
	Notice string `json:"notice,omitempty"`
}

// callGemini posts to the Gemini generateContent API using an env-provided key.
func callGemini(ctx context.Context, key string, msgs []ChatMessage, lang string) (string, error) {
	contents := make([]map[string]any, 0, len(msgs)+1)
	contents = append(contents, map[string]any{
		"role": "user", "parts": []map[string]string{{"text": coachSystemPrompt + " Respond in language code: " + lang}},
	})
	for _, m := range msgs {
		role := "user"
		if m.Role == "assistant" || m.Role == "model" {
			role = "model"
		}
		contents = append(contents, map[string]any{"role": role, "parts": []map[string]string{{"text": m.Content}}})
	}
	body := map[string]any{"contents": contents}
	buf, _ := json.Marshal(body)

	model := os.Getenv("GEMINI_MODEL")
	if model == "" {
		model = "gemini-2.0-flash"
	}
	url := fmt.Sprintf("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent", model)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, strings.NewReader(string(buf)))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-goog-api-key", key)

	client := &http.Client{Timeout: 60 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("gemini status %d", resp.StatusCode)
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
		return "", fmt.Errorf("gemini returned no candidates")
	}
	return out.Candidates[0].Content.Parts[0].Text, nil
}

// offlineCoach is a deterministic fallback so the app stays functional without any key.
func offlineCoach(msgs []ChatMessage, lang string) string {
	last := ""
	if len(msgs) > 0 {
		last = msgs[len(msgs)-1].Content
	}
	lower := strings.ToLower(last)
	switch {
	case strings.Contains(lower, "plan") || strings.Contains(last, "خطة") || strings.Contains(last, "برنامج"):
		if lang == "ar" {
			return "خطة مقترحة من المدرب المحلي (بدون اتصال): 3 أيام قوة (ضغط، سكوات، تجديف، بلانك) + يومان فنون قتالية (ظل، كيس، سرعة ورده) + يومان راحة. اضبط الأيام من مولّد الخطط في التطبيق.\n\nملاحظة: لتفعيل المدرب الذكي الكامل، عيّن GEMINI_API_KEY في الخادم."
		}
		return "Offline coach plan: 3 strength days (push-ups, squats, rows, plank) + 2 combat days (shadow, bag, speed & reaction) + 2 rest days. Fine-tune in the in-app plan generator.\n\nNote: set GEMINI_API_KEY on the server to enable the full AI coach."
	default:
		if lang == "ar" {
			return "أنا المدرب المحلي بدون اتصال. أستطيع اقتراح خطة عامة وتذكيرك بالسلامة: إحماء قبل كل جلسة، وتوقف عند الألم، واستشر مختصاً لأي مشكلة صحية. لأسئلة تفصيلية، اضبط مفتاح المزود في الخادم."
		}
		return "I am the offline coach. I can suggest a general plan and safety reminders: warm up every session, stop on pain, and consult a professional for any health issue. For detailed answers, configure the provider key on the server."
	}
}

func handleCoach(w http.ResponseWriter, r *http.Request) {
	var req CoachRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	if len(req.Messages) == 0 || len(req.Messages) > 30 {
		http.Error(w, "messages must be 1..30", http.StatusBadRequest)
		return
	}
	lang := req.Lang
	if lang == "" {
		lang = "en"
	}
	key := os.Getenv("GEMINI_API_KEY")
	w.Header().Set("Content-Type", "application/json")
	if key == "" {
		json.NewEncoder(w).Encode(CoachResponse{
			Reply:  offlineCoach(req.Messages, lang),
			Source: "offline",
			Notice: "GEMINI_API_KEY not configured on the server; using the offline rule-based coach.",
		})
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 60*time.Second)
	defer cancel()
	reply, err := callGemini(ctx, key, req.Messages, lang)
	if err != nil {
		w.WriteHeader(http.StatusBadGateway)
		json.NewEncoder(w).Encode(CoachResponse{
			Reply:  offlineCoach(req.Messages, lang),
			Source: "offline",
			Notice: "AI provider failed, fell back to the offline coach: " + err.Error(),
		})
		return
	}
	json.NewEncoder(w).Encode(CoachResponse{Reply: reply, Source: "gemini"})
}

func handleHealth(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Write([]byte(`{"status":"ok"}`))
}
